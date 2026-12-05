import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PROTOCOLS,
  type PacketDefinition,
  type ProtocolDefinition,
  type ProtocolStep,
} from '../data/protocols';

export type PlaybackSpeed = 0.5 | 1 | 2;

export interface FlatPacketEntry {
  index: number;
  stepIndex: number;
  packetIndexInStep: number;
  stepTitle: string;
  packet: PacketDefinition;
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
  packetLog: FlatPacketEntry[];
  totalSteps: number;
  totalPackets: number;
  currentGlobalPacketIndex: number;
  selectProtocol: (protocolId: string) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  setSpeed: (speed: PlaybackSpeed) => void;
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

  const protocol = useMemo(
    () => PROTOCOLS.find((p) => p.id === selectedProtocolId) ?? PROTOCOLS[0],
    [selectedProtocolId]
  );

  // Flatten all packets across steps for deterministic navigation & packet log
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
  const isComplete = currentGlobalPacketIndex >= totalPackets - 1;

  const activeStep = protocol.steps[currentStepIndex] ?? protocol.steps[0];
  const activePacket = activeStep?.packets[currentPacketIndex] ?? null;

  const packetLog = useMemo(
    () => flatPackets.slice(0, currentGlobalPacketIndex + 1),
    [flatPackets, currentGlobalPacketIndex]
  );

  const selectProtocol = useCallback((protocolId: string) => {
    setSelectedProtocolId(protocolId);
    setCurrentStepIndex(0);
    setCurrentPacketIndex(0);
    setIsPlaying(false);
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
    }
  }, [currentGlobalPacketIndex, totalPackets, flatPackets]);

  const stepBack = useCallback(() => {
    setIsPlaying(false);
    const prevGlobal = Math.max(0, currentGlobalPacketIndex - 1);
    const target = flatPackets[prevGlobal];
    if (target) {
      setCurrentStepIndex(target.stepIndex);
      setCurrentPacketIndex(target.packetIndexInStep);
    }
  }, [currentGlobalPacketIndex, flatPackets]);

  const reset = useCallback(() => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
    setCurrentPacketIndex(0);
  }, []);

  const jumpToStep = useCallback(
    (stepIndex: number) => {
      const clamped = Math.max(0, Math.min(stepIndex, protocol.steps.length - 1));
      setCurrentStepIndex(clamped);
      setCurrentPacketIndex(0);
    },
    [protocol.steps.length]
  );

  const jumpToPacket = useCallback(
    (globalPacketIndex: number) => {
      const clamped = Math.max(0, Math.min(globalPacketIndex, flatPackets.length - 1));
      const target = flatPackets[clamped];
      if (target) {
        setIsPlaying(false);
        setCurrentStepIndex(target.stepIndex);
        setCurrentPacketIndex(target.packetIndexInStep);
      }
    },
    [flatPackets]
  );

  const play = useCallback(() => {
    if (isComplete) {
      setCurrentStepIndex(0);
      setCurrentPacketIndex(0);
    }
    setIsPlaying(true);
  }, [isComplete]);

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

  // Deterministic playback timer
  useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = Math.round(BASE_INTERVAL_MS / speed);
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
      }
    }, intervalMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, speed, currentGlobalPacketIndex, totalPackets, flatPackets]);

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
    packetLog,
    totalSteps: protocol.steps.length,
    totalPackets,
    currentGlobalPacketIndex,
    selectProtocol,
    play,
    pause,
    togglePlay,
    setSpeed,
    stepForward,
    stepBack,
    reset,
    jumpToStep,
    jumpToPacket,
  };
}
