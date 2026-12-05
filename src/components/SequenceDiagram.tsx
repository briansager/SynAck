import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  PROTOCOL_ACCENTS,
  type ProtocolDefinition,
} from '../data/protocols';
import type { FlatPacketEntry } from '../hooks/useSimulation';
import { DeviceIconBadge } from './DeviceIcons';

interface SequenceDiagramProps {
  protocol: ProtocolDefinition;
  packetLog: FlatPacketEntry[];
  currentGlobalPacketIndex: number;
  onInspectPacket: (entry: FlatPacketEntry) => void;
}

const ROW_HEIGHT = 56;
const TOP_PAD = 18;

export function SequenceDiagram({
  protocol,
  packetLog,
  currentGlobalPacketIndex,
  onInspectPacket,
}: SequenceDiagramProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Order nodes left-to-right by their normalized x coordinate
  const orderedNodes = [...protocol.nodes].sort((a, b) => a.x - b.x);
  const nodeIndexMap = new Map(orderedNodes.map((n, idx) => [n.id, idx]));

  const colCount = orderedNodes.length;
  const colWidth = 100 / colCount;

  const getColCenterPct = (nodeId: string) => {
    const idx = nodeIndexMap.get(nodeId) ?? 0;
    return idx * colWidth + colWidth / 2;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [packetLog.length, protocol.id]);

  const totalHeight = Math.max(
    260,
    TOP_PAD * 2 + packetLog.length * ROW_HEIGHT + 24
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden select-none">
      {/* Sticky Lifeline Node Headers */}
      <div className="shrink-0 px-6 pt-2 pb-2.5 border-b border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/80 backdrop-blur-sm">
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
        >
          {orderedNodes.map((node) => {
            const deviceKind =
              node.icon === 'client' &&
              (protocol.id === 'quic' ||
                node.label.toLowerCase().includes('mobile') ||
                (protocol.id === 'webrtc' && node.id === 'peerB'))
                ? 'mobile'
                : node.icon;

            return (
              <div
                key={node.id}
                className="flex flex-col items-center text-center"
              >
                <div className="px-2 py-1.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] w-full max-w-[152px] flex items-center gap-2 text-left">
                  <div className="w-7 h-7 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                    <DeviceIconBadge
                      type={deviceKind}
                      color={PROTOCOL_ACCENTS[protocol.accent].cssVar}
                      active
                      className="w-5 h-5"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-slate-100 truncate">
                      {node.label}
                    </div>
                    <div className="text-[9px] font-mono text-slate-400 truncate">
                      {node.ip}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Scrollable Sequence Timeline */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-2">
        <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
          {/* Vertical Dashed Lifelines */}
          {orderedNodes.map((node) => {
            const leftPct = getColCenterPct(node.id);
            return (
              <div
                key={node.id}
                className="absolute top-0 bottom-0 border-l border-dashed border-[#232B3E]"
                style={{ left: `${leftPct}%` }}
              />
            );
          })}

          {/* Horizontal Packet Arrows */}
          {packetLog.map((entry, rowIdx) => {
            const { packet, isDropEvent, isRetransmit } = entry;
            const accent = PROTOCOL_ACCENTS[packet.protocol];
            const fromPct = getColCenterPct(packet.from);
            const toPct = getColCenterPct(packet.to);
            const isLeftToRight = toPct >= fromPct;
            const startPct = Math.min(fromPct, toPct);
            const fullSpanPct = Math.abs(toPct - fromPct);
            const spanPct = isDropEvent ? fullSpanPct * 0.52 : fullSpanPct;
            const arrowLeftPct = isDropEvent
              ? isLeftToRight
                ? fromPct
                : fromPct - spanPct
              : startPct;

            const isActive =
              entry.index === currentGlobalPacketIndex &&
              rowIdx === packetLog.length - 1;
            const topPx = TOP_PAD + rowIdx * ROW_HEIGHT;

            return (
              <motion.button
                key={entry.logId}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => onInspectPacket(entry)}
                title="Click to open Packet X-Ray Inspector"
                className={`group absolute left-0 right-0 h-[44px] flex items-center cursor-pointer rounded-md transition-colors ${
                  isActive
                    ? 'bg-[var(--bg-elevated)]/45'
                    : 'hover:bg-[var(--bg-elevated)]/30'
                }`}
                style={{ top: `${topPx}px` }}
              >
                {/* Timestamp Gutter */}
                <span className="absolute left-0 text-[10px] font-mono text-slate-500 group-hover:text-slate-300">
                  {(packet.timeOffsetMs / 1000).toFixed(3)}s
                </span>

                {/* Directional Line Container */}
                <div
                  className="absolute flex items-center"
                  style={{
                    left: `${arrowLeftPct}%`,
                    width: `${Math.max(spanPct, 4)}%`,
                    top: '50%',
                    transform: 'translateY(-50%)',
                  }}
                >
                  {/* Pill Label centered above the line */}
                  <div
                    className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border transition-transform group-hover:scale-105 flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--svg-pill-bg)',
                      borderColor: accent.cssVar,
                      color: isDropEvent ? 'var(--accent-error)' : 'var(--svg-text-primary)',
                      boxShadow: isActive ? accent.glow : 'none',
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: accent.color }}
                    />
                    {isRetransmit && (
                      <span className="text-[9px] text-amber-300 font-bold">
                        RETX
                      </span>
                    )}
                    <span>{packet.label}</span>
                  </div>

                  {/* Line Track */}
                  <div
                    className="w-full h-[2px] relative"
                    style={{
                      backgroundColor: accent.color,
                      opacity: isActive ? 1 : 0.72,
                    }}
                  >
                    {/* Start Node Dot */}
                    <span
                      className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full"
                      style={{
                        backgroundColor: accent.color,
                        left: isLeftToRight ? '-3px' : undefined,
                        right: !isLeftToRight ? '-3px' : undefined,
                      }}
                    />

                    {/* Arrowhead or Red Drop X */}
                    {isDropEvent ? (
                      <span
                        className="absolute top-1/2 -translate-y-1/2 text-[11px] font-mono font-bold text-red-400 bg-[#090B10] px-1 rounded border border-red-500/50"
                        style={{
                          right: isLeftToRight ? '-8px' : undefined,
                          left: !isLeftToRight ? '-8px' : undefined,
                        }}
                      >
                        ✕
                      </span>
                    ) : (
                      <span
                        className="absolute top-1/2 -translate-y-1/2 w-0 h-0"
                        style={
                          isLeftToRight
                            ? {
                                right: '-2px',
                                borderTop: '5px solid transparent',
                                borderBottom: '5px solid transparent',
                                borderLeft: `8px solid ${accent.color}`,
                              }
                            : {
                                left: '-2px',
                                borderTop: '5px solid transparent',
                                borderBottom: '5px solid transparent',
                                borderRight: `8px solid ${accent.color}`,
                              }
                        }
                      />
                    )}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
