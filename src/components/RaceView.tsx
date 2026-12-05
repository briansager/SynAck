import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Flag,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  PROTOCOLS,
  PROTOCOL_ACCENTS,
  type PacketDefinition,
  type ProtocolDefinition,
} from '../data/protocols';
import type { FaultMode, PlaybackSpeed } from '../hooks/useSimulation';
import { telemetrySynth } from '../audio/telemetrySynth';

interface RaceViewProps {
  speed: PlaybackSpeed;
  faultMode: FaultMode;
  onInspectPacket: (packet: PacketDefinition) => void;
}

interface PresetMatchup {
  id: string;
  label: string;
  laneA: string;
  laneB: string;
  insight: string;
}

const PRESET_MATCHUPS: PresetMatchup[] = [
  {
    id: 'https-vs-quic',
    label: 'HTTPS vs QUIC',
    laneA: 'https',
    laneB: 'quic',
    insight: '1-RTT UDP+TLS handshake vs multi-RTT TCP+TLS',
  },
  {
    id: 'http-vs-https',
    label: 'HTTP vs HTTPS',
    laneA: 'http',
    laneB: 'https',
    insight: 'Cleartext HTTP/1.1 vs TLS 1.3 handshake overhead',
  },
  {
    id: 'ws-vs-http',
    label: 'WebSocket vs HTTP',
    laneA: 'websocket',
    laneB: 'http',
    insight: 'Persistent 101 full-duplex frames vs HTTP request lifecycle',
  },
];

interface RacePacket {
  index: number;
  stepTitle: string;
  packet: PacketDefinition;
  effectiveTimeMs: number;
  isOutbound: boolean;
}

function buildLaneSchedule(
  protocol: ProtocolDefinition,
  faultMode: FaultMode
): { packets: RacePacket[]; totalDurationMs: number; dropAtMs: number | null } {
  const originNodeId = protocol.nodes[0]?.id ?? 'client';
  const raw: { stepTitle: string; packet: PacketDefinition }[] = [];

  protocol.steps.forEach((step) => {
    step.packets.forEach((packet) => {
      raw.push({ stepTitle: step.title, packet });
    });
  });

  // Under LATENCY, add realistic jitter per hop; under DROP, inject a mid-race retransmit penalty
  const dropIdx = faultMode === 'drop' && raw.length >= 3 ? Math.floor(raw.length / 2) : -1;
  // QUIC recovers faster from single-packet loss than TCP-based protocols
  const dropPenaltyMs = protocol.id === 'quic' ? 28 : 52;
  let dropAtMs: number | null = null;

  const packets: RacePacket[] = raw.map((item, idx) => {
    let t = item.packet.timeOffsetMs;
    if (faultMode === 'latency') {
      t = Math.round(t * 1.45 + idx * 14);
    }
    if (dropIdx >= 0 && idx === dropIdx) {
      dropAtMs = t;
    }
    if (dropIdx >= 0 && idx >= dropIdx) {
      t += dropPenaltyMs;
    }
    return {
      index: idx,
      stepTitle: item.stepTitle,
      packet: item.packet,
      effectiveTimeMs: t,
      isOutbound: item.packet.from === originNodeId,
    };
  });

  const lastTime = packets[packets.length - 1]?.effectiveTimeMs ?? 100;
  return {
    packets,
    totalDurationMs: lastTime + 16,
    dropAtMs,
  };
}

export function RaceView({
  speed,
  faultMode,
  onInspectPacket,
}: RaceViewProps) {
  const [laneAId, setLaneAId] = useState<string>('https');
  const [laneBId, setLaneBId] = useState<string>('quic');
  const [isRacing, setIsRacing] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const lastFrameRef = useRef<number | null>(null);
  const firedARef = useRef<number>(-1);
  const firedBRef = useRef<number>(-1);
  const winnerChimedRef = useRef<boolean>(false);
  const dropChimedARef = useRef<boolean>(false);
  const dropChimedBRef = useRef<boolean>(false);

  const protoA = useMemo(
    () => PROTOCOLS.find((p) => p.id === laneAId) ?? PROTOCOLS[1],
    [laneAId]
  );
  const protoB = useMemo(
    () => PROTOCOLS.find((p) => p.id === laneBId) ?? PROTOCOLS[5],
    [laneBId]
  );

  const schedA = useMemo(
    () => buildLaneSchedule(protoA, faultMode),
    [protoA, faultMode]
  );
  const schedB = useMemo(
    () => buildLaneSchedule(protoB, faultMode),
    [protoB, faultMode]
  );

  const maxDurationMs = Math.max(schedA.totalDurationMs, schedB.totalDurationMs);

  const resetRace = useCallback(() => {
    setIsRacing(false);
    setElapsedMs(0);
    lastFrameRef.current = null;
    firedARef.current = -1;
    firedBRef.current = -1;
    winnerChimedRef.current = false;
    dropChimedARef.current = false;
    dropChimedBRef.current = false;
  }, []);

  // Reset when matchup or fault mode changes
  useEffect(() => {
    resetRace();
  }, [laneAId, laneBId, faultMode, resetRace]);

  const toggleRace = useCallback(() => {
    if (elapsedMs >= maxDurationMs) {
      resetRace();
      window.setTimeout(() => setIsRacing(true), 20);
      return;
    }
    setIsRacing((prev) => !prev);
  }, [elapsedMs, maxDurationMs, resetRace]);

  // Shared animation clock
  useEffect(() => {
    if (!isRacing) {
      lastFrameRef.current = null;
      return;
    }

    let rafId = 0;
    // Simulated clock: 1 real second = ~28 simulated ms at 1x speed (so a 120ms trace takes ~4.3s)
    const simMsPerRealSec = (faultMode === 'latency' ? 19 : 28) * speed;

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dtSec = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      setElapsedMs((prev) => {
        const next = Math.min(maxDurationMs, prev + dtSec * simMsPerRealSec);
        if (next >= maxDurationMs) {
          setIsRacing(false);
        }
        return next;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isRacing, speed, faultMode, maxDurationMs]);

  // Compute live lane states
  const getLaneState = (
    sched: ReturnType<typeof buildLaneSchedule>,
    elapsed: number
  ) => {
    const arrived = sched.packets.filter((p) => elapsed >= p.effectiveTimeMs);
    const active = arrived[arrived.length - 1] ?? null;
    const isFinished = elapsed >= sched.totalDurationMs;
    const displayMs = Math.min(Math.round(elapsed), sched.totalDurationMs);
    const progressPct = Math.min(100, (elapsed / sched.totalDurationMs) * 100);
    const isDroppingNow =
      sched.dropAtMs !== null &&
      elapsed >= sched.dropAtMs &&
      elapsed < sched.dropAtMs + 22;

    return {
      arrived,
      active,
      isFinished,
      displayMs,
      progressPct,
      isDroppingNow,
    };
  };

  const stateA = getLaneState(schedA, elapsedMs);
  const stateB = getLaneState(schedB, elapsedMs);

  // Trigger audio tones on packet arrivals, drop faults, and winner finish
  useEffect(() => {
    if (!isRacing && elapsedMs === 0) return;

    const lastIdxA = stateA.arrived.length - 1;
    if (lastIdxA > firedARef.current && stateA.active) {
      firedARef.current = lastIdxA;
      telemetrySynth.playTone(stateA.active.packet.protocol, 0.05, -0.38);
    }

    const lastIdxB = stateB.arrived.length - 1;
    if (lastIdxB > firedBRef.current && stateB.active) {
      firedBRef.current = lastIdxB;
      telemetrySynth.playTone(stateB.active.packet.protocol, 0.05, 0.38);
    }

    if (stateA.isDroppingNow && !dropChimedARef.current) {
      dropChimedARef.current = true;
      telemetrySynth.playTone('ERROR', 0.055, -0.38);
    }
    if (stateB.isDroppingNow && !dropChimedBRef.current) {
      dropChimedBRef.current = true;
      telemetrySynth.playTone('ERROR', 0.055, 0.38);
    }

    if ((stateA.isFinished || stateB.isFinished) && !winnerChimedRef.current) {
      winnerChimedRef.current = true;
      telemetrySynth.playWinnerChime();
    }
  }, [
    isRacing,
    elapsedMs,
    stateA.arrived.length,
    stateB.arrived.length,
    stateA.active,
    stateB.active,
    stateA.isDroppingNow,
    stateB.isDroppingNow,
    stateA.isFinished,
    stateB.isFinished,
  ]);

  // Determine winner once either lane finishes
  const winnerInfo = useMemo(() => {
    if (!stateA.isFinished && !stateB.isFinished) return null;
    const diffMs = Math.abs(schedA.totalDurationMs - schedB.totalDurationMs);
    const activePreset = PRESET_MATCHUPS.find(
      (m) =>
        (m.laneA === laneAId && m.laneB === laneBId) ||
        (m.laneA === laneBId && m.laneB === laneAId)
    );

    if (diffMs === 0) {
      return {
        winner: 'tie' as const,
        winnerName: 'Photo Finish Tie',
        deltaMs: 0,
        detail: `${protoA.name} and ${protoB.name} completed in ${schedA.totalDurationMs}ms`,
      };
    }

    const aWon = schedA.totalDurationMs < schedB.totalDurationMs;
    const winnerProto = aWon ? protoA : protoB;
    const loserProto = aWon ? protoB : protoA;
    const pktDiff = Math.abs(schedA.packets.length - schedB.packets.length);

    return {
      winner: aWon ? ('A' as const) : ('B' as const),
      winnerName: winnerProto.name,
      deltaMs: diffMs,
      detail: activePreset
        ? `${winnerProto.name} finished ${diffMs}ms faster — ${activePreset.insight}`
        : `${winnerProto.name} beat ${loserProto.name} by ${diffMs}ms (${pktDiff} fewer/different frames)`,
    };
  }, [
    stateA.isFinished,
    stateB.isFinished,
    schedA.totalDurationMs,
    schedB.totalDurationMs,
    schedA.packets.length,
    schedB.packets.length,
    laneAId,
    laneBId,
    protoA,
    protoB,
  ]);

  const renderLaneCard = (
    laneTag: 'A' | 'B',
    proto: ProtocolDefinition,
    sched: ReturnType<typeof buildLaneSchedule>,
    state: ReturnType<typeof getLaneState>,
    onSelectProto: (id: string) => void
  ) => {
    const accent = PROTOCOL_ACCENTS[proto.accent];
    const isWinner = winnerInfo?.winner === laneTag;
    const pktAccent = state.isDroppingNow
      ? PROTOCOL_ACCENTS.ERROR
      : state.active
      ? PROTOCOL_ACCENTS[state.active.packet.protocol]
      : accent;

    const firstNode = proto.nodes[0]?.label ?? 'Client';
    const lastNode = proto.nodes[proto.nodes.length - 1]?.label ?? 'Server';

    return (
      <div
        className={`rounded-xl bg-[var(--bg-panel)]/90 border p-3.5 flex flex-col gap-3 min-w-0 transition-all ${
          isWinner
            ? 'border-emerald-400/60 shadow-[0_0_24px_rgba(52,211,153,0.14)]'
            : 'border-[var(--border-subtle)]'
        }`}
      >
        {/* Lane Header + Protocol Picker */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-slate-400 shrink-0">
              LANE {laneTag}
            </span>
            <select
              value={proto.id}
              onChange={(e) => onSelectProto(e.target.value)}
              aria-label={`Select protocol for Lane ${laneTag}`}
              className="bg-[var(--bg-elevated)] border border-[var(--border-strong)] rounded-md px-2 py-1 text-xs font-semibold text-slate-100 outline-none cursor-pointer truncate max-w-[165px]"
            >
              {PROTOCOLS.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#11151E]">
                  {p.name} (L{p.osiLayer})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isWinner ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-400/50 text-emerald-300 text-[10px] font-mono font-bold">
                <Trophy className="w-3 h-3" />
                WINNER
              </span>
            ) : state.isFinished ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-400/15 border border-sky-400/40 text-sky-300 text-[10px] font-mono font-semibold">
                <Flag className="w-3 h-3" />
                DONE
              </span>
            ) : (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${accent.bgClass} ${accent.textClass} ${accent.borderClass}`}
              >
                L{proto.osiLayer}
              </span>
            )}
          </div>
        </div>

        {/* Animated Horizontal Packet-Hop Track */}
        <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-3.5 relative overflow-hidden">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-3">
            <span className="truncate max-w-[42%] text-slate-200">{firstNode}</span>
            {faultMode === 'latency' && isRacing && !state.isFinished && (
              <span className="text-[9px] text-amber-300 bg-amber-400/15 border border-amber-400/40 px-1.5 py-0.5 rounded">
                +300ms JITTER
              </span>
            )}
            <span className="truncate max-w-[42%] text-right text-slate-200">
              {lastNode}
            </span>
          </div>

          {/* Track Rail */}
          <div className="relative h-7 flex items-center">
            <div className="w-full h-[2px] border-t border-dashed border-[#2E3952]" />
            <span className="absolute left-0 w-2.5 h-2.5 rounded-full bg-[var(--bg-elevated)] border border-slate-500" />
            <span className="absolute right-0 w-2.5 h-2.5 rounded-full bg-[var(--bg-elevated)] border border-slate-500" />

            {/* Moving Packet Pill */}
            {state.active && !state.isFinished && (
              <motion.button
                key={`${proto.id}-${state.active.index}-${state.isDroppingNow ? 'drop' : 'ok'}`}
                type="button"
                onClick={() => onInspectPacket(state.active!.packet)}
                title="Click to inspect packet in X-Ray"
                initial={{
                  left: state.active.isOutbound ? '6%' : '94%',
                  opacity: 0.4,
                }}
                animate={{
                  left: state.isDroppingNow
                    ? '50%'
                    : state.active.isOutbound
                    ? '88%'
                    : '12%',
                  opacity: state.isDroppingNow ? [1, 0.25, 1] : 1,
                }}
                transition={{
                  duration: Math.max(0.28, 0.55 / speed),
                  ease: 'easeInOut',
                }}
                style={{
                  borderColor: pktAccent.color,
                  boxShadow: pktAccent.glow,
                }}
                className="absolute -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#0D121C] border text-[10px] font-mono font-semibold text-slate-100 whitespace-nowrap cursor-pointer flex items-center gap-1"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: pktAccent.color }}
                />
                <span>
                  {state.isDroppingNow ? 'DROP → RETX' : state.active.packet.label}
                </span>
              </motion.button>
            )}

            {state.isFinished && (
              <div className="absolute left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-semibold">
                COMPLETE ({sched.totalDurationMs}ms)
              </div>
            )}
          </div>
        </div>

        {/* Live Metrics Row */}
        <div className="grid grid-cols-3 gap-2 text-center font-mono">
          <div className="rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] py-1.5 px-2">
            <div className="text-[9px] text-slate-500 uppercase">Elapsed</div>
            <div className="text-xs font-semibold text-slate-100 mt-0.5">
              {state.displayMs} ms
            </div>
          </div>
          <div className="rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] py-1.5 px-2">
            <div className="text-[9px] text-slate-500 uppercase">Frames</div>
            <div className="text-xs font-semibold text-slate-100 mt-0.5">
              {state.arrived.length}/{sched.packets.length}
            </div>
          </div>
          <div className="rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] py-1.5 px-2">
            <div className="text-[9px] text-slate-500 uppercase">Progress</div>
            <div
              className="text-xs font-semibold mt-0.5"
              style={{ color: accent.color }}
            >
              {Math.round(state.progressPct)}%
            </div>
          </div>
        </div>

        {/* Progress Bar + Current Step */}
        <div className="space-y-1">
          <div className="h-1.5 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden border border-[var(--border-subtle)]">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${state.progressPct}%`,
                backgroundColor: isWinner ? '#34D399' : accent.color,
              }}
            />
          </div>
          <div className="text-[10.5px] font-mono text-slate-400 truncate">
            {state.active ? state.active.stepTitle : 'Ready at starting line'}
          </div>
        </div>

        {/* Recent Lane Frames (Clickable for X-Ray) */}
        <div className="space-y-1 max-h-[84px] overflow-y-auto pr-0.5">
          {state.arrived.slice(-3).map((item) => {
            const pAcc = PROTOCOL_ACCENTS[item.packet.protocol];
            return (
              <button
                key={item.packet.id}
                type="button"
                onClick={() => onInspectPacket(item.packet)}
                className="w-full px-2 py-1 rounded bg-[var(--bg-canvas)]/80 border border-[var(--border-subtle)] hover:border-[var(--border-strong)] flex items-center justify-between gap-2 text-[10px] font-mono text-slate-300 cursor-pointer group"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: pAcc.color }}
                  />
                  <span className="truncate">{item.packet.label}</span>
                </span>
                <span className="flex items-center gap-1.5 text-slate-500 shrink-0">
                  <span>{item.effectiveTimeMs}ms</span>
                  <ScanSearch className="w-3 h-3 opacity-60 group-hover:opacity-100 group-hover:text-sky-400" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto px-3 sm:px-4 pb-3 gap-3 select-none">
      {/* Preset Matchups + Race Controls Bar */}
      <div className="rounded-lg bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-400" />
            PRESETS
          </span>
          {PRESET_MATCHUPS.map((preset) => {
            const isActive =
              laneAId === preset.laneA && laneBId === preset.laneB;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setLaneAId(preset.laneA);
                  setLaneBId(preset.laneB);
                }}
                className={`px-2 py-1 rounded text-[10.5px] font-mono transition-colors cursor-pointer border ${
                  isActive
                    ? 'bg-[var(--bg-elevated)] text-sky-400 border-[var(--border-strong)] font-semibold'
                    : 'bg-[var(--bg-canvas)] text-slate-400 hover:text-slate-200 border-[var(--border-subtle)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Race Start / Pause / Reset */}
        <div className="flex items-center gap-2">
          {faultMode !== 'none' && (
            <span
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border ${
                faultMode === 'drop'
                  ? 'bg-red-500/15 border-red-400/40 text-red-300'
                  : 'bg-amber-400/15 border-amber-400/40 text-amber-300'
              }`}
            >
              <AlertTriangle className="w-3 h-3" />
              {faultMode.toUpperCase()}
            </span>
          )}

          <button
            type="button"
            onClick={toggleRace}
            className={`h-7 px-3 rounded-md border text-[11px] font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isRacing
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/30'
            }`}
          >
            {isRacing ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause Race</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>{elapsedMs > 0 && elapsedMs < maxDurationMs ? 'Resume' : 'Start Race'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={resetRace}
            title="Reset race"
            className="h-7 px-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200 flex items-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Finish-Line Telemetry Winner Banner */}
      {winnerInfo && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg bg-emerald-500/12 border border-emerald-400/45 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2.5">
            <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="text-xs font-mono font-bold text-emerald-300 mr-2">
                {winnerInfo.winner === 'tie' ? 'TIE' : `${winnerInfo.winnerName} WINS`}
              </span>
              <span className="text-xs text-slate-200">{winnerInfo.detail}</span>
            </div>
          </div>
          {winnerInfo.deltaMs > 0 && (
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-400/20 text-emerald-200 border border-emerald-400/40">
              -{winnerInfo.deltaMs}ms DELTA
            </span>
          )}
        </motion.div>
      )}

      {/* Side-by-Side Split-Screen Lanes (Stacks Vertically on Mobile) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-0">
        {renderLaneCard('A', protoA, schedA, stateA, setLaneAId)}
        {renderLaneCard('B', protoB, schedB, stateB, setLaneBId)}
      </div>
    </div>
  );
}
