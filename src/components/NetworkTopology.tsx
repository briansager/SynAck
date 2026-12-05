import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  PROTOCOL_ACCENTS,
  type NodeIconType,
  type PacketDefinition,
  type ProtocolDefinition,
  type TopologyNode,
} from '../data/protocols';
import type { PlaybackSpeed } from '../hooks/useSimulation';

interface NetworkTopologyProps {
  protocol: ProtocolDefinition;
  activePacket: PacketDefinition | null;
  currentGlobalPacketIndex: number;
  isPlaying: boolean;
  isComplete: boolean;
  speed: PlaybackSpeed;
}

const VIEW_WIDTH = 920;
const VIEW_HEIGHT = 430;
const CARD_W = 136;
const CARD_H = 74;

function HardwareIcon({
  type,
  color,
}: {
  type: NodeIconType;
  color: string;
}) {
  switch (type) {
    case 'client':
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-11" y="-9" width="22" height="14" rx="2" />
          <path d="M-14 8 L14 8" />
          <path d="M-4 5 L4 5" />
          <path d="M-6 -4 L-3 -1 L-6 2" strokeWidth="1.3" />
          <line x1="-1" y1="2" x2="4" y2="2" strokeWidth="1.3" />
        </g>
      );
    case 'router':
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-12" y="-2" width="24" height="10" rx="2" />
          <line x1="-7" y1="-2" x2="-9" y2="-10" />
          <line x1="7" y1="-2" x2="9" y2="-10" />
          <circle cx="-7" cy="3" r="1" fill={color} />
          <circle cx="-3" cy="3" r="1" fill={color} />
          <line x1="3" y1="3" x2="8" y2="3" />
        </g>
      );
    case 'internet':
      return (
        <g stroke={color} strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="0" cy="0" r="10.5" />
          <ellipse cx="0" cy="0" rx="4.8" ry="10.5" />
          <line x1="-10.5" y1="0" x2="10.5" y2="0" />
          <path d="M-8.5 -5.5 Q0 -3.5 8.5 -5.5" />
          <path d="M-8.5 5.5 Q0 3.5 8.5 5.5" />
        </g>
      );
    case 'dns':
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="0" cy="-7" rx="10" ry="3.5" />
          <path d="M-10 -7 V0 C-10 2 -5.5 3.5 0 3.5 C5.5 3.5 10 2 10 0 V-7" />
          <path d="M-10 0 V7 C-10 9 -5.5 10.5 0 10.5 C5.5 10.5 10 9 10 7 V0" />
        </g>
      );
    case 'server':
      return (
        <g stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-11" y="-10" width="22" height="8.5" rx="1.5" />
          <rect x="-11" y="1.5" width="22" height="8.5" rx="1.5" />
          <circle cx="-7" cy="-5.7" r="1" fill={color} />
          <circle cx="-7" cy="5.7" r="1" fill={color} />
          <line x1="-2" y1="-5.7" x2="7" y2="-5.7" />
          <line x1="-2" y1="5.7" x2="7" y2="5.7" />
        </g>
      );
  }
}

export function NetworkTopology({
  protocol,
  activePacket,
  currentGlobalPacketIndex,
  isPlaying,
  isComplete,
  speed,
}: NetworkTopologyProps) {
  const nodePositions = useMemo(() => {
    const map = new Map<string, { node: TopologyNode; cx: number; cy: number }>();
    protocol.nodes.forEach((node) => {
      map.set(node.id, {
        node,
        cx: Math.round(node.x * VIEW_WIDTH),
        cy: Math.round(node.y * VIEW_HEIGHT),
      });
    });
    return map;
  }, [protocol.nodes]);

  // Compute exact waypoint list for active packet: [from, ...via, to]
  const activeRoute = useMemo(() => {
    if (!activePacket) return [];
    return [activePacket.from, ...(activePacket.via ?? []), activePacket.to];
  }, [activePacket]);

  const activeEdgeSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < activeRoute.length - 1; i++) {
      const a = activeRoute[i];
      const b = activeRoute[i + 1];
      set.add(`${a}->${b}`);
      set.add(`${b}->${a}`);
    }
    return set;
  }, [activeRoute]);

  const activeAccent = activePacket
    ? PROTOCOL_ACCENTS[activePacket.protocol]
    : PROTOCOL_ACCENTS[protocol.accent];

  // Keyframes for traveling packet pill
  const travelKeyframes = useMemo(() => {
    if (activeRoute.length < 2) return null;
    const pts = activeRoute
      .map((id) => nodePositions.get(id))
      .filter((p): p is { node: TopologyNode; cx: number; cy: number } => Boolean(p));

    if (pts.length < 2) return null;

    // Calculate cumulative distances for smooth constant-velocity travel
    const dists: number[] = [0];
    let totalDist = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].cx - pts[i - 1].cx;
      const dy = pts[i].cy - pts[i - 1].cy;
      totalDist += Math.hypot(dx, dy);
      dists.push(totalDist);
    }

    const times = dists.map((d) => (totalDist > 0 ? d / totalDist : 0));

    return {
      x: pts.map((p) => p.cx),
      y: pts.map((p) => p.cy),
      times,
    };
  }, [activeRoute, nodePositions]);

  const pillWidth = activePacket
    ? Math.max(92, activePacket.label.length * 7.6 + 28)
    : 100;

  const animDuration = Math.max(0.55, 1.25 / speed);

  const fromLabel = activePacket
    ? nodePositions.get(activePacket.from)?.node.label ?? activePacket.from
    : '';
  const toLabel = activePacket
    ? nodePositions.get(activePacket.to)?.node.label ?? activePacket.to
    : '';

  return (
    <section className="flex-1 min-h-0 relative telemetry-grid flex flex-col overflow-hidden select-none">
      {/* Top Stage HUD */}
      <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-3 z-10 pointer-events-none">
        <div className="flex items-center gap-2.5">
          <div className="px-2.5 py-1 rounded-md bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] backdrop-blur-sm flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                isPlaying
                  ? 'bg-emerald-400 animate-pulse'
                  : isComplete
                  ? 'bg-sky-400'
                  : 'bg-amber-400'
              }`}
            />
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-300">
              {isPlaying ? 'LIVE TRACE' : isComplete ? 'TRACE COMPLETE' : 'STANDBY'}
            </span>
          </div>

          {activePacket && (
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-panel)]/85 border border-[var(--border-subtle)] text-[11px] font-mono text-slate-400">
              <span className="text-slate-200">{fromLabel}</span>
              <span style={{ color: activeAccent.color }}>→</span>
              <span className="text-slate-200">{toLabel}</span>
            </div>
          )}
        </div>

        {/* Protocol Color Legend */}
        <div className="hidden sm:flex items-center gap-2.5 px-2.5 py-1 rounded-md bg-[var(--bg-panel)]/85 border border-[var(--border-subtle)] text-[10px] font-mono text-slate-400">
          {(['DNS', 'TCP', 'TLS', 'HTTP', 'RESPONSE'] as const).map((proto) => (
            <div key={proto} className="flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: PROTOCOL_ACCENTS[proto].color }}
              />
              <span>{proto === 'RESPONSE' ? 'RESP' : proto}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main SVG Topology Stage */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center px-3 pb-3">
        <svg
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          className="w-full h-full max-w-[1040px] max-h-[480px]"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${protocol.name} network topology diagram`}
        >
          <defs>
            <filter id="packet-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="node-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Network Links */}
          <g>
            {protocol.links.map((link) => {
              const p1 = nodePositions.get(link.from);
              const p2 = nodePositions.get(link.to);
              if (!p1 || !p2) return null;

              const isLinkActive = activeEdgeSet.has(`${link.from}->${link.to}`);

              return (
                <g key={`${link.from}-${link.to}`}>
                  {/* Subtle solid under-track */}
                  <line
                    x1={p1.cx}
                    y1={p1.cy}
                    x2={p2.cx}
                    y2={p2.cy}
                    stroke={isLinkActive ? `${activeAccent.color}33` : '#1A2233'}
                    strokeWidth={isLinkActive ? 5 : 2}
                    strokeLinecap="round"
                  />
                  {/* Animated dashed telemetry line */}
                  <line
                    x1={p1.cx}
                    y1={p1.cy}
                    x2={p2.cx}
                    y2={p2.cy}
                    stroke={isLinkActive ? activeAccent.color : '#2B364E'}
                    strokeWidth={isLinkActive ? 2 : 1.5}
                    strokeDasharray="6 6"
                    className={isLinkActive ? 'animate-dash-flow' : undefined}
                  />
                </g>
              );
            })}
          </g>

          {/* Hardware Nodes */}
          <g>
            {protocol.nodes.map((node) => {
              const pos = nodePositions.get(node.id);
              if (!pos) return null;

              const isSource = activePacket?.from === node.id;
              const isDest = activePacket?.to === node.id;
              const isTransit = activePacket?.via?.includes(node.id) ?? false;
              const isEndpoint = isSource || isDest;
              const isHighlighted = isEndpoint || isTransit;

              const x = pos.cx - CARD_W / 2;
              const y = pos.cy - CARD_H / 2;

              return (
                <g key={node.id} transform={`translate(${x}, ${y})`}>
                  {/* Active Halo */}
                  {isEndpoint && (
                    <rect
                      x="-3"
                      y="-3"
                      width={CARD_W + 6}
                      height={CARD_H + 6}
                      rx="13"
                      fill="none"
                      stroke={activeAccent.color}
                      strokeOpacity="0.35"
                      strokeWidth="2"
                      filter="url(#node-glow)"
                    />
                  )}

                  {/* Hardware Card Chassis */}
                  <rect
                    width={CARD_W}
                    height={CARD_H}
                    rx="10"
                    fill={isEndpoint ? '#161D2C' : '#11151E'}
                    stroke={
                      isEndpoint
                        ? activeAccent.color
                        : isTransit
                        ? `${activeAccent.color}77`
                        : '#232B3E'
                    }
                    strokeWidth={isEndpoint ? 1.5 : 1}
                  />

                  {/* Top subtle highlight line */}
                  <line
                    x1="10"
                    y1="1"
                    x2={CARD_W - 10}
                    y2="1"
                    stroke={isHighlighted ? `${activeAccent.color}55` : '#2B354B'}
                    strokeWidth="1"
                  />

                  {/* Status LED */}
                  <circle
                    cx={CARD_W - 12}
                    cy="12"
                    r="3"
                    fill={
                      isEndpoint
                        ? activeAccent.color
                        : isTransit
                        ? '#34D399'
                        : '#334155'
                    }
                  />

                  {/* Role Badge (SRC / DST) */}
                  {(isSource || isDest) && (
                    <g transform={`translate(${CARD_W - 44}, 6)`}>
                      <rect
                        width="26"
                        height="13"
                        rx="3"
                        fill={`${activeAccent.color}22`}
                        stroke={`${activeAccent.color}66`}
                        strokeWidth="0.75"
                      />
                      <text
                        x="13"
                        y="9.5"
                        textAnchor="middle"
                        fill={activeAccent.color}
                        fontSize="7.5"
                        fontFamily="var(--font-mono)"
                        fontWeight="600"
                      >
                        {isSource ? 'SRC' : 'DST'}
                      </text>
                    </g>
                  )}

                  {/* Icon Bay */}
                  <g transform="translate(26, 31)">
                    <rect
                      x="-17"
                      y="-17"
                      width="34"
                      height="34"
                      rx="7"
                      fill="#090B10"
                      stroke={isEndpoint ? `${activeAccent.color}55` : '#232B3E'}
                      strokeWidth="1"
                    />
                    <HardwareIcon
                      type={node.icon}
                      color={isHighlighted ? activeAccent.color : '#94A3B8'}
                    />
                  </g>

                  {/* Node Label */}
                  <text
                    x="51"
                    y="27"
                    fill="#F1F5F9"
                    fontSize="11.5"
                    fontWeight="600"
                    fontFamily="var(--font-sans)"
                  >
                    {node.label}
                  </text>

                  {/* Sublabel */}
                  {node.sublabel && (
                    <text
                      x="51"
                      y="41"
                      fill="#64748B"
                      fontSize="9"
                      fontFamily="var(--font-sans)"
                    >
                      {node.sublabel}
                    </text>
                  )}

                  {/* IP Readout Bar */}
                  <rect
                    x="8"
                    y={CARD_H - 21}
                    width={CARD_W - 16}
                    height="15"
                    rx="4"
                    fill="#090B10"
                    stroke="#1D2536"
                    strokeWidth="0.75"
                  />
                  <text
                    x={CARD_W / 2}
                    y={CARD_H - 10.5}
                    textAnchor="middle"
                    fill={isHighlighted ? activeAccent.color : '#94A3B8'}
                    fontSize="9.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="500"
                  >
                    {node.ip}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Animated Active Packet Pill */}
          {activePacket && travelKeyframes && (
            <motion.g
              key={`${protocol.id}-${activePacket.id}-${currentGlobalPacketIndex}`}
              initial={{
                x: travelKeyframes.x[0],
                y: travelKeyframes.y[0],
                opacity: 0,
                scale: 0.88,
              }}
              animate={{
                x: travelKeyframes.x,
                y: travelKeyframes.y,
                opacity: 1,
                scale: 1,
              }}
              transition={{
                duration: animDuration,
                times: travelKeyframes.times,
                ease: 'easeInOut',
                opacity: { duration: 0.16 },
                scale: { duration: 0.18 },
              }}
            >
              {/* Soft Glow Backdrop */}
              <rect
                x={-pillWidth / 2}
                y={-15}
                width={pillWidth}
                height={30}
                rx={15}
                fill={activeAccent.color}
                fillOpacity="0.22"
                filter="url(#packet-glow)"
              />

              {/* Crisp Telemetry Pill */}
              <rect
                x={-pillWidth / 2}
                y={-13}
                width={pillWidth}
                height={26}
                rx={13}
                fill="#0D121C"
                stroke={activeAccent.color}
                strokeWidth="1.5"
              />

              {/* Leading Pulse Dot */}
              <circle
                cx={-pillWidth / 2 + 12}
                cy={0}
                r={3.2}
                fill={activeAccent.color}
              />

              {/* Monospace Packet Label */}
              <text
                x={6}
                y={3.5}
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="10.5"
                fontFamily="var(--font-mono)"
                fontWeight="600"
              >
                {activePacket.label}
              </text>
            </motion.g>
          )}
        </svg>
      </div>
    </section>
  );
}
