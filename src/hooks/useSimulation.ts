import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PROTOCOLS,
  type PacketDefinition,
  type ProtocolDefinition,
  type ProtocolStep,
} from '../data/protocols';
import { telemetrySynth } from '../audio/telemetrySynth';

export type PlaybackSpeed = 0.5 | 1 | 2;
export type FaultMode = 'none' | 'latency' | 'drop';
export type DropPhase = 'idle' | 'dropped' | 'retransmitting';

export interface FlatPacketEntry {
  index: number;
  stepIndex: number;
  packetIndexInStep: number;
  stepTitle: string;
  packet: PacketDefinition;
  isDropEvent?: boolean;
  isRetransmit?: boolean;
  logId: string;
}

export interface SimulationState {
  selectedProtocolId: string;
  protocol: ProtocolDefinition;
  currentStepIndex: number;
  currentPacketIndex: number;
  activeStep: ProtocolStep;
  activePacket: PacketDefinition | null;
  isPlaying: boolean;
  isComplete: boolean;
  speed: PlaybackSpeed;
  faultMode: FaultMode;
  dropPhase: DropPhase;
  audioEnabled: boolean;
  packetLog: FlatPacketEntry[];
  totalSteps: number;
  totalPackets: number;
  currentGlobalPacketIndex: number;
  selectProtocol: (protocolId: string) => void;
  selectProtocolAndStep: (protocolId: string, stepIndex: number) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  setSpeed: (speed: PlaybackSpeed) => void;
  setFaultMode: (mode: FaultMode) => void;
  toggleAudio: () => void;
  stepForward: () => void;
  stepBack: () => void;
  reset: () => void;
  jumpToStep: (stepIndex: number) => void;
  jumpToPacket: (globalPacketIndex: number) => void;
}

const BASE_INTERVAL_MS = 1650;

export function useSimulation(initialProtocolId = PROTOCOLS[0].id): SimulationState {
  const [selectedProtocolId, setSelectedProtocolId] = useState<string>(initialProtocolId);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [currentPacketIndex, setCurrentPacketIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [faultMode, setFaultModeState] = useState<FaultMode>('none');
  const [dropPhase, setDropPhase] = useState<DropPhase>('idle');
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [droppedPacketIndices, setDroppedPacketIndices] = useState<number[]>([]);

  const retransmitTimerRef = useRef<number | null>(null);

  const clearRetransmitTimer = useCallback(() => {
    if (retransmitTimerRef.current !== null) {
      window.clearTimeout(retransmitTimerRef.current);
      retransmitTimerRef.current = null;
    }
  }, []);

  const protocol = useMemo(
    () => PROTOCOLS.find((p) => p.id === selectedProtocolId) ?? PROTOCOLS[0],
    [selectedProtocolId]
  );

  // Flatten all packets across steps for deterministic navigation
  const flatPackets = useMemo<FlatPacketEntry[]>(() => {
    const list: FlatPacketEntry[] = [];
    let globalIdx = 0;
    protocol.steps.forEach((step, sIdx) => {
      step.packets.forEach((packet, pIdx) => {
        list.push({
          index: globalIdx++,
          stepIndex: sIdx,
          packetIndexInStep: pIdx,
          stepTitle: step.title,
          packet,
          logId: packet.id,
        });
      });
    });
    return list;
  }, [protocol]);

  const currentGlobalPacketIndex = useMemo(() => {
    const idx = flatPackets.findIndex(
      (entry) =>
        entry.stepIndex === currentStepIndex &&
        entry.packetIndexInStep === currentPacketIndex
    );
    return idx >= 0 ? idx : 0;
  }, [flatPackets, currentStepIndex, currentPacketIndex]);

  const totalPackets = flatPackets.length;
  const isComplete =
    currentGlobalPacketIndex >= totalPackets - 1 && dropPhase !== 'dropped';

  const activeStep = protocol.steps[currentStepIndex] ?? protocol.steps[0];
  const activePacket = activeStep?.packets[currentPacketIndex] ?? null;

  // Build accumulated packetLog including any injected DROP error rows
  const packetLog = useMemo<FlatPacketEntry[]>(() => {
    const base = flatPackets.slice(0, currentGlobalPacketIndex + 1);
    const result: FlatPacketEntry[] = [];

    for (const entry of base) {
      const hadDrop = droppedPacketIndices.includes(entry.index);
      const isCurrentlyDropped =
        entry.index === currentGlobalPacketIndex && dropPhase === 'dropped';

      if (hadDrop || isCurrentlyDropped) {
        result.push({
          ...entry,
          isDropEvent: true,
          logId: `${entry.packet.id}-drop`,
          packet: {
            ...entry.packet,
            protocol: 'ERROR',
            label: `DROP: ${entry.packet.label}`,
            info: `[PACKET DROPPED] Link fault on transit — scheduling retransmit for ${entry.packet.label}`,
          },
        });
      }

      if (!isCurrentlyDropped) {
        result.push({
          ...entry,
          isRetransmit: hadDrop,
          logId: hadDrop ? `${entry.packet.id}-retx` : entry.packet.id,
          packet: hadDrop
            ? {
                ...entry.packet,
                info: `[RETRANSMIT] ${entry.packet.info}`,
              }
            : entry.packet,
        });
      }
    }

    return result;
  }, [flatPackets, currentGlobalPacketIndex, droppedPacketIndices, dropPhase]);

  // Trigger audio blip & optional drop/retransmit cycle when moving to a packet
  const triggerPacketArrival = useCallback(
    (globalIdx: number, modeOverride?: FaultMode) => {
      clearRetransmitTimer();
      const target = flatPackets[globalIdx];
      if (!target) return;

      const activeMode = modeOverride ?? faultMode;

      if (activeMode === 'drop') {
        setDropPhase('dropped');
        setDroppedPacketIndices((prev) =>
          prev.includes(globalIdx) ? prev : [...prev, globalIdx]
        );
        telemetrySynth.playTone('ERROR');

        const retryDelay = Math.round(1150 / speed);
        retransmitTimerRef.current = window.setTimeout(() => {
          setDropPhase('retransmitting');
          telemetrySynth.playTone(target.packet.protocol);
          retransmitTimerRef.current = null;
        }, retryDelay);
      } else {
        setDropPhase('idle');
        telemetrySynth.playTone(target.packet.protocol);
      }
    },
    [clearRetransmitTimer, flatPackets, faultMode, speed]
  );

  const selectProtocol = useCallback(
    (protocolId: string) => {
      clearRetransmitTimer();
      setSelectedProtocolId(protocolId);
      setCurrentStepIndex(0);
      setCurrentPacketIndex(0);
      setIsPlaying(false);
      setDropPhase('idle');
      setDroppedPacketIndices([]);
    },
    [clearRetransmitTimer]
  );

  const selectProtocolAndStep = useCallback(
    (protocolId: string, stepIndex: number) => {
      clearRetransmitTimer();
      const targetProto = PROTOCOLS.find((p) => p.id === protocolId) ?? PROTOCOLS[0];
      const clampedStep = Math.max(0, Math.min(stepIndex, targetProto.steps.length - 1));
      setSelectedProtocolId(targetProto.id);
      setCurrentStepIndex(clampedStep);
      setCurrentPacketIndex(0);
      setIsPlaying(false);
      setDropPhase('idle');
      setDroppedPacketIndices([]);
      const firstPkt = targetProto.steps[clampedStep]?.packets[0];
      if (firstPkt) {
        telemetrySynth.playTone(firstPkt.protocol);
      }
    },
    [clearRetransmitTimer]
  );

  const setFaultMode = useCallback(
    (mode: FaultMode) => {
      clearRetransmitTimer();
      setFaultModeState(mode);
      setDropPhase('idle');
    },
    [clearRetransmitTimer]
  );

  const toggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      telemetrySynth.setEnabled(next);
      return next;
    });
  }, []);

  const stepForward = useCallback(() => {
    const nextGlobal = currentGlobalPacketIndex + 1;
    if (nextGlobal >= totalPackets) {
      setIsPlaying(false);
      return;
    }
    const target = flatPackets[nextGlobal];
    if (target) {
      setCurrentStepIndex(target.stepIndex);
      setCurrentPacketIndex(target.packetIndexInStep);
      triggerPacketArrival(nextGlobal);
    }
  }, [currentGlobalPacketIndex, totalPackets, flatPackets, triggerPacketArrival]);

  const stepBack = useCallback(() => {
    clearRetransmitTimer();
    setIsPlaying(false);
    setDropPhase('idle');
    const prevGlobal = Math.max(0, currentGlobalPacketIndex - 1);
    const target = flatPackets[prevGlobal];
    if (target) {
      setCurrentStepIndex(target.stepIndex);
      setCurrentPacketIndex(target.packetIndexInStep);
      telemetrySynth.playTone(target.packet.protocol);
    }
  }, [clearRetransmitTimer, currentGlobalPacketIndex, flatPackets]);

  const reset = useCallback(() => {
    clearRetransmitTimer();
    setIsPlaying(false);
    setCurrentStepIndex(0);
    setCurrentPacketIndex(0);
    setDropPhase('idle');
    setDroppedPacketIndices([]);
  }, [clearRetransmitTimer]);

  const jumpToStep = useCallback(
    (stepIndex: number) => {
      clearRetransmitTimer();
      const clamped = Math.max(0, Math.min(stepIndex, protocol.steps.length - 1));
      setCurrentStepIndex(clamped);
      setCurrentPacketIndex(0);
      setDropPhase('idle');
      const entry = flatPackets.find(
        (e) => e.stepIndex === clamped && e.packetIndexInStep === 0
      );
      if (entry) {
        telemetrySynth.playTone(entry.packet.protocol);
      }
    },
    [clearRetransmitTimer, protocol.steps.length, flatPackets]
  );

  const jumpToPacket = useCallback(
    (globalPacketIndex: number) => {
      clearRetransmitTimer();
      const clamped = Math.max(0, Math.min(globalPacketIndex, flatPackets.length - 1));
      const target = flatPackets[clamped];
      if (target) {
        setIsPlaying(false);
        setDropPhase('idle');
        setCurrentStepIndex(target.stepIndex);
        setCurrentPacketIndex(target.packetIndexInStep);
        telemetrySynth.playTone(target.packet.protocol);
      }
    },
    [clearRetransmitTimer, flatPackets]
  );

  const play = useCallback(() => {
    if (isComplete) {
      clearRetransmitTimer();
      setCurrentStepIndex(0);
      setCurrentPacketIndex(0);
      setDropPhase('idle');
      setDroppedPacketIndices([]);
    }
    setIsPlaying(true);
  }, [isComplete, clearRetransmitTimer]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => clearRetransmitTimer();
  }, [clearRetransmitTimer]);

  // Deterministic playback timer (accounts for high latency and drop/retransmit cycle)
  useEffect(() => {
    if (!isPlaying) return;
    // Wait while packet is currently in the dropped phase before advancing
    if (dropPhase === 'dropped') return;

    const latencyMultiplier = faultMode === 'latency' ? 2.15 : 1;
    const intervalMs = Math.round((BASE_INTERVAL_MS * latencyMultiplier) / speed);

    const timer = window.setTimeout(() => {
      const nextGlobal = currentGlobalPacketIndex + 1;
      if (nextGlobal >= totalPackets) {
        setIsPlaying(false);
        return;
      }
      const target = flatPackets[nextGlobal];
      if (target) {
        setCurrentStepIndex(target.stepIndex);
        setCurrentPacketIndex(target.packetIndexInStep);
        triggerPacketArrival(nextGlobal);
      }
    }, intervalMs);

    return () => window.clearTimeout(timer);
  }, [
    isPlaying,
    speed,
    faultMode,
    dropPhase,
    currentGlobalPacketIndex,
    totalPackets,
    flatPackets,
    triggerPacketArrival,
  ]);

  return {
    selectedProtocolId,
    protocol,
    currentStepIndex,
    currentPacketIndex,
    activeStep,
    activePacket,
    isPlaying,
    isComplete,
    speed,
    faultMode,
    dropPhase,
    audioEnabled,
    packetLog,
    totalSteps: protocol.steps.length,
    totalPackets,
    currentGlobalPacketIndex,
    selectProtocol,
    selectProtocolAndStep,
    play,
    pause,
    togglePlay,
    setSpeed,
    setFaultMode,
    toggleAudio,
    stepForward,
    stepBack,
    reset,
    jumpToStep,
    jumpToPacket,
  };
}
