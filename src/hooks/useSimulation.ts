import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PROTOCOLS,
  type PacketDefinition,
  type ProtocolDefinition,
  type ProtocolStep,
} from '../data/protocols';
import { telemetrySynth } from '../audio/telemetrySynth';
import {
  applyLabConfig,
  DEFAULT_LAB_CONFIG,
  type LabConfig,
} from '../utils/applyLabConfig';
import {
  clampNetworkConditions,
  computePacketJitterDelayMs,
  DEFAULT_NETWORK_CONDITIONS,
  isReliablePacket,
  type NetworkConditions,
} from '../utils/networkConditions';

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
  hasStarted: boolean;
  isComplete: boolean;
  speed: PlaybackSpeed;
  faultMode: FaultMode;
  dropPhase: DropPhase;
  audioEnabled: boolean;
  labConfig: LabConfig;
  networkConditions: NetworkConditions;
  activeHopDelayMs: number;
  packetLog: FlatPacketEntry[];
  totalSteps: number;
  totalPackets: number;
  currentGlobalPacketIndex: number;
  selectProtocol: (protocolId: string) => void;
  selectProtocolAndStep: (protocolId: string, stepIndex: number) => void;
  updateLabConfig: (patch: Partial<LabConfig>) => void;
  updateNetworkConditions: (patch: Partial<NetworkConditions>) => void;
  resetNetworkConditions: () => void;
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

export interface InitialSimulationOptions {
  protocolId?: string;
  faultMode?: FaultMode;
  labConfig?: LabConfig;
  networkConditions?: NetworkConditions;
}

export function useSimulation(
  initialOptions: InitialSimulationOptions = {},
  protocolOverride: ProtocolDefinition | null = null
): SimulationState {
  const [selectedProtocolId, setSelectedProtocolId] = useState<string>(
    initialOptions.protocolId ?? PROTOCOLS[0].id
  );
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(() => {
    const base =
      PROTOCOLS.find((p) => p.id === (initialOptions.protocolId ?? PROTOCOLS[0].id)) ??
      PROTOCOLS[0];
    const configured = applyLabConfig(
      base,
      initialOptions.labConfig ?? DEFAULT_LAB_CONFIG
    );
    const firstActive = configured.steps.findIndex((s) => s.packets.length > 0);
    return firstActive >= 0 ? firstActive : 0;
  });
  const [currentPacketIndex, setCurrentPacketIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [faultMode, setFaultModeState] = useState<FaultMode>(
    initialOptions.faultMode ?? 'none'
  );
  const [dropPhase, setDropPhase] = useState<DropPhase>('idle');
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() =>
    telemetrySynth.isEnabled()
  );
  const [droppedPacketIndices, setDroppedPacketIndices] = useState<number[]>([]);
  const [silentDropIndices, setSilentDropIndices] = useState<number[]>([]);
  const [labConfig, setLabConfig] = useState<LabConfig>(
    initialOptions.labConfig ?? DEFAULT_LAB_CONFIG
  );
  const [networkConditions, setNetworkConditions] = useState<NetworkConditions>(
    initialOptions.networkConditions ?? DEFAULT_NETWORK_CONDITIONS
  );

  const retransmitTimerRef = useRef<number | null>(null);

  const clearRetransmitTimer = useCallback(() => {
    if (retransmitTimerRef.current !== null) {
      window.clearTimeout(retransmitTimerRef.current);
      retransmitTimerRef.current = null;
    }
  }, []);

  const baseProtocol = useMemo(
    () => PROTOCOLS.find((p) => p.id === selectedProtocolId) ?? PROTOCOLS[0],
    [selectedProtocolId]
  );

  // Dynamically apply DNS Cache, TLS 0-RTT, and URL/Method/Status composer
  // (or run an active Outage Challenge capture directly when protocolOverride is supplied)
  const protocol = useMemo(
    () => protocolOverride ?? applyLabConfig(baseProtocol, labConfig),
    [protocolOverride, baseProtocol, labConfig]
  );

  // Reset playback cleanly whenever switching into/out of a DEBUG outage capture
  const overrideId = protocolOverride?.id ?? null;
  const prevOverrideIdRef = useRef<string | null>(overrideId);
  useEffect(() => {
    if (prevOverrideIdRef.current !== overrideId) {
      prevOverrideIdRef.current = overrideId;
      clearRetransmitTimer();
      setIsPlaying(false);
      setHasStarted(false);
      setCurrentStepIndex(0);
      setCurrentPacketIndex(0);
      setDropPhase('idle');
      setDroppedPacketIndices([]);
      setSilentDropIndices([]);
    }
  }, [overrideId, clearRetransmitTimer]);

  // Flatten all packets across steps for deterministic navigation,
  // applying cumulative latency + jitter timing offsets to timestamps
  const flatPackets = useMemo<FlatPacketEntry[]>(() => {
    const list: FlatPacketEntry[] = [];
    let globalIdx = 0;
    let cumulativeExtraMs = 0;
    protocol.steps.forEach((step, sIdx) => {
      step.packets.forEach((packet, pIdx) => {
        const hopExtra = computePacketJitterDelayMs(networkConditions, globalIdx);
        cumulativeExtraMs += hopExtra;
        const timedPacket: PacketDefinition =
          cumulativeExtraMs > 0
            ? { ...packet, timeOffsetMs: packet.timeOffsetMs + cumulativeExtraMs }
            : packet;
        list.push({
          index: globalIdx++,
          stepIndex: sIdx,
          packetIndexInStep: pIdx,
          stepTitle: step.title,
          packet: timedPacket,
          logId: packet.id,
        });
      });
    });
    return list;
  }, [protocol, networkConditions]);

  // Keep current step/packet valid if packets were compressed/skipped
  const currentGlobalPacketIndex = useMemo(() => {
    if (flatPackets.length === 0) return 0;
    const exact = flatPackets.findIndex(
      (entry) =>
        entry.stepIndex === currentStepIndex &&
        entry.packetIndexInStep === currentPacketIndex
    );
    if (exact >= 0) return exact;

    // If currentStepIndex is a skipped/cached step (0 packets), anchor to the nearest preceding packet or 0
    let fallback = 0;
    for (let i = 0; i < flatPackets.length; i++) {
      if (flatPackets[i].stepIndex <= currentStepIndex) {
        fallback = i;
      }
    }
    return fallback;
  }, [flatPackets, currentStepIndex, currentPacketIndex]);

  const totalPackets = flatPackets.length;
  const isComplete =
    totalPackets === 0 ||
    (currentGlobalPacketIndex >= totalPackets - 1 && dropPhase !== 'dropped');

  const activeStep = protocol.steps[currentStepIndex] ?? protocol.steps[0];
  const activePacket =
    flatPackets[currentGlobalPacketIndex]?.packet ??
    activeStep?.packets[currentPacketIndex] ??
    null;

  const activeHopDelayMs = useMemo(
    () => computePacketJitterDelayMs(networkConditions, currentGlobalPacketIndex),
    [networkConditions, currentGlobalPacketIndex]
  );

  // Build accumulated packetLog including any injected DROP error rows
  const packetLog = useMemo<FlatPacketEntry[]>(() => {
    if (flatPackets.length === 0) return [];
    const base = flatPackets.slice(0, currentGlobalPacketIndex + 1);
    const result: FlatPacketEntry[] = [];

    for (const entry of base) {
      const hadDrop = droppedPacketIndices.includes(entry.index);
      const hadSilentDrop = silentDropIndices.includes(entry.index);
      const isCurrentlyDropped =
        entry.index === currentGlobalPacketIndex && dropPhase === 'dropped';

      if (hadSilentDrop) {
        result.push({
          ...entry,
          isDropEvent: true,
          logId: `${entry.packet.id}-udp-drop`,
          packet: {
            ...entry.packet,
            protocol: 'ERROR',
            label: `DROP: ${entry.packet.label}`,
            info: `[UDP DROP] Packet lost in transit (${networkConditions.lossPct}% loss) — no retransmit on unreliable transport`,
          },
        });
        continue;
      }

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
        const retxDelay = hadDrop ? Math.max(200, networkConditions.latencyMs || 200) : 0;
        result.push({
          ...entry,
          isRetransmit: hadDrop,
          logId: hadDrop ? `${entry.packet.id}-retx` : entry.packet.id,
          packet: hadDrop
            ? {
                ...entry.packet,
                timeOffsetMs: entry.packet.timeOffsetMs + retxDelay,
                info: `[RETRANSMIT] ${entry.packet.info}`,
              }
            : entry.packet,
        });
      }
    }

    return result;
  }, [
    flatPackets,
    currentGlobalPacketIndex,
    droppedPacketIndices,
    silentDropIndices,
    dropPhase,
    networkConditions.lossPct,
    networkConditions.latencyMs,
  ]);

  const getPacketPan = useCallback(
    (fromNodeId: string): number => {
      const firstId = protocol.nodes[0]?.id;
      const lastId = protocol.nodes[protocol.nodes.length - 1]?.id;
      if (fromNodeId === firstId) return -0.35;
      if (fromNodeId === lastId) return 0.35;
      return 0;
    },
    [protocol.nodes]
  );

  const triggerPacketArrival = useCallback(
    (globalIdx: number, modeOverride?: FaultMode) => {
      clearRetransmitTimer();
      const target = flatPackets[globalIdx];
      if (!target) return;

      const activeMode = modeOverride ?? faultMode;
      const pan = getPacketPan(target.packet.from);
      const probabilisticDrop =
        activeMode !== 'drop' &&
        networkConditions.lossPct > 0 &&
        Math.random() * 100 < networkConditions.lossPct;

      if (activeMode === 'drop' || probabilisticDrop) {
        const reliable = activeMode === 'drop' || isReliablePacket(target.packet);
        setDropPhase('dropped');
        telemetrySynth.playTone('ERROR', 0.065, 0);

        if (reliable) {
          setDroppedPacketIndices((prev) =>
            prev.includes(globalIdx) ? prev : [...prev, globalIdx]
          );
          const retryDelay = Math.round(
            (1150 + networkConditions.latencyMs * 0.9) / speed
          );
          retransmitTimerRef.current = window.setTimeout(() => {
            setDropPhase('retransmitting');
            telemetrySynth.playTone(target.packet.protocol, 0.065, pan);
            retransmitTimerRef.current = null;
          }, retryDelay);
        } else {
          // Unreliable transport (UDP/ICMP/ARP): silent drop without retransmission
          setSilentDropIndices((prev) =>
            prev.includes(globalIdx) ? prev : [...prev, globalIdx]
          );
          const clearDelay = Math.round((850 + networkConditions.latencyMs * 0.5) / speed);
          retransmitTimerRef.current = window.setTimeout(() => {
            setDropPhase('idle');
            retransmitTimerRef.current = null;
          }, clearDelay);
        }
      } else {
        setDropPhase('idle');
        telemetrySynth.playTone(target.packet.protocol, 0.065, pan);
      }
    },
    [
      clearRetransmitTimer,
      flatPackets,
      faultMode,
      networkConditions.lossPct,
      networkConditions.latencyMs,
      speed,
      getPacketPan,
    ]
  );

  const getFirstActivePosition = useCallback((proto: ProtocolDefinition) => {
    for (let s = 0; s < proto.steps.length; s++) {
      if (proto.steps[s].packets.length > 0) {
        return { stepIndex: s, packetIndex: 0 };
      }
    }
    return { stepIndex: 0, packetIndex: 0 };
  }, []);

  const updateLabConfig = useCallback(
    (patch: Partial<LabConfig>) => {
      const nextConfig = { ...labConfig, ...patch };
      setLabConfig(nextConfig);

      // Structural toggles (DNS Cache or TLS 0-RTT) cleanly reset to first active frame
      if (patch.dnsCache !== undefined || patch.tlsResumption !== undefined) {
        clearRetransmitTimer();
        setIsPlaying(false);
        setHasStarted(false);
        setDropPhase('idle');
        setDroppedPacketIndices([]);
        setSilentDropIndices([]);
        const recomputed = applyLabConfig(baseProtocol, nextConfig);
        const firstPos = getFirstActivePosition(recomputed);
        setCurrentStepIndex(firstPos.stepIndex);
        setCurrentPacketIndex(firstPos.packetIndex);
      }
    },
    [labConfig, clearRetransmitTimer, baseProtocol, getFirstActivePosition]
  );

  const updateNetworkConditions = useCallback(
    (patch: Partial<NetworkConditions>) => {
      setNetworkConditions((prev) =>
        clampNetworkConditions({ ...prev, ...patch })
      );
    },
    []
  );

  const resetNetworkConditions = useCallback(() => {
    setNetworkConditions(DEFAULT_NETWORK_CONDITIONS);
    telemetrySynth.playUiClick();
  }, []);

  const selectProtocol = useCallback(
    (protocolId: string) => {
      clearRetransmitTimer();
      const nextBase = PROTOCOLS.find((p) => p.id === protocolId) ?? PROTOCOLS[0];
      const recomputed = applyLabConfig(nextBase, labConfig);
      const firstPos = getFirstActivePosition(recomputed);
      setSelectedProtocolId(nextBase.id);
      setCurrentStepIndex(firstPos.stepIndex);
      setCurrentPacketIndex(firstPos.packetIndex);
      setIsPlaying(false);
      setHasStarted(false);
      setDropPhase('idle');
      setDroppedPacketIndices([]);
      setSilentDropIndices([]);
    },
    [clearRetransmitTimer, labConfig, getFirstActivePosition]
  );

  const selectProtocolAndStep = useCallback(
    (protocolId: string, stepIndex: number) => {
      clearRetransmitTimer();
      const nextBase = PROTOCOLS.find((p) => p.id === protocolId) ?? PROTOCOLS[0];
      const recomputed = applyLabConfig(nextBase, labConfig);
      const clampedStep = Math.max(0, Math.min(stepIndex, recomputed.steps.length - 1));
      setSelectedProtocolId(recomputed.id);
      setCurrentStepIndex(clampedStep);
      setCurrentPacketIndex(0);
      setIsPlaying(false);
      setHasStarted(clampedStep > 0);
      setDropPhase('idle');
      setDroppedPacketIndices([]);
      setSilentDropIndices([]);
      const firstPkt = recomputed.steps[clampedStep]?.packets[0];
      if (firstPkt) {
        telemetrySynth.playTone(firstPkt.protocol);
      }
    },
    [clearRetransmitTimer, labConfig]
  );

  const setFaultMode = useCallback(
    (mode: FaultMode) => {
      clearRetransmitTimer();
      setFaultModeState(mode);
      setDropPhase('idle');
      telemetrySynth.playUiClick();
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
    if (!hasStarted) {
      setHasStarted(true);
      triggerPacketArrival(currentGlobalPacketIndex);
      return;
    }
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
  }, [hasStarted, currentGlobalPacketIndex, totalPackets, flatPackets, triggerPacketArrival]);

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
    setHasStarted(false);
    const firstPos = getFirstActivePosition(protocol);
    setCurrentStepIndex(firstPos.stepIndex);
    setCurrentPacketIndex(firstPos.packetIndex);
    setDropPhase('idle');
    setDroppedPacketIndices([]);
    setSilentDropIndices([]);
    telemetrySynth.playUiClick();
  }, [clearRetransmitTimer, getFirstActivePosition, protocol]);

  const jumpToStep = useCallback(
    (stepIndex: number) => {
      clearRetransmitTimer();
      const clamped = Math.max(0, Math.min(stepIndex, protocol.steps.length - 1));
      setCurrentStepIndex(clamped);
      setCurrentPacketIndex(0);
      setHasStarted(true);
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
        setHasStarted(true);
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
      const firstPos = getFirstActivePosition(protocol);
      setCurrentStepIndex(firstPos.stepIndex);
      setCurrentPacketIndex(firstPos.packetIndex);
      setDropPhase('idle');
      setDroppedPacketIndices([]);
      setSilentDropIndices([]);
      setHasStarted(true);
      setIsPlaying(true);
      return;
    }
    if (!hasStarted) {
      setHasStarted(true);
      triggerPacketArrival(currentGlobalPacketIndex);
    }
    setIsPlaying(true);
  }, [
    isComplete,
    hasStarted,
    clearRetransmitTimer,
    getFirstActivePosition,
    protocol,
    triggerPacketArrival,
    currentGlobalPacketIndex,
  ]);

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

  useEffect(() => {
    return () => clearRetransmitTimer();
  }, [clearRetransmitTimer]);

  useEffect(() => {
    if (!isPlaying) return;
    if (dropPhase === 'dropped') return;

    const latencyMultiplier = faultMode === 'latency' ? 2.15 : 1;
    const conditionDelayMs = activeHopDelayMs * 2.4;
    const intervalMs = Math.round(
      ((BASE_INTERVAL_MS + conditionDelayMs) * latencyMultiplier) / speed
    );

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
    activeHopDelayMs,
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
    hasStarted,
    isComplete,
    speed,
    faultMode,
    dropPhase,
    audioEnabled,
    labConfig,
    networkConditions,
    activeHopDelayMs,
    packetLog,
    totalSteps: protocol.steps.length,
    totalPackets,
    currentGlobalPacketIndex,
    selectProtocol,
    selectProtocolAndStep,
    updateLabConfig,
    updateNetworkConditions,
    resetNetworkConditions,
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
