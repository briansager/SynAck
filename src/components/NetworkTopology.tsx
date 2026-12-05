import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  PROTOCOL_ACCENTS,
  type PacketDefinition,
  type ProtocolDefinition,
  type TopologyNode,
} from '../data/protocols';
import type {
  DropPhase,
  FaultMode,
  PlaybackSpeed,
} from '../hooks/useSimulation';
import {
  IsometricHardwareGlyph,
  type IsometricDeviceKind,
} from './DeviceIcons';

interface NetworkTopologyProps {
  protocol: ProtocolDefinition;
  activePacket: PacketDefinition | null;
  currentGlobalPacketIndex: number;
  speed: PlaybackSpeed;
  faultMode: FaultMode;
  dropPhase: DropPhase;
  onInspectActivePacket: () => void;
}

const VIEW_WIDTH = 920;
const VIEW_HEIGHT = 420;
const CARD_W = 144;
const CARD_H = 78;

function resolveIsometricKind(
  protocolId: string,
  node: TopologyNode
): IsometricDeviceKind {
  if (
    node.icon === 'client' &&
    (protocolId === 'quic' ||
      node.label.toLowerCase().includes('mobile') ||
      (protocolId === 'webrtc' && node.id === 'peerB'))
  ) {
    return 'mobile';
  }
  return node.icon;
}

export function NetworkTopology({
  protocol,
  activePacket,
  currentGlobalPacketIndex,
  speed,
  faultMode,
  dropPhase,
  onInspectActivePacket,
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

  const isDropped = dropPhase === 'dropped';
  const isRetransmitting = dropPhase === 'retransmitting';

  const activeAccent = isDropped
    ? PROTOCOL_ACCENTS.ERROR
    : activePacket
    ? PROTOCOL_ACCENTS[activePacket.protocol]
    : PROTOCOL_ACCENTS[protocol.accent];

  const travelData = useMemo(() => {
    if (activeRoute.length < 2) return null;
    const pts = activeRoute
      .map((id) => nodePositions.get(id))
      .filter((p): p is { node: TopologyNode; cx: number; cy: number } => Boolean(p));

    if (pts.length < 2) return null;

    const dists: number[] = [0];
    let totalDist = 0;
    for (let i = 1; i < pts.length; i++) {
      totalDist += Math.hypot(pts[i].cx - pts[i - 1].cx, pts[i].cy - pts[i - 1].cy);
      dists.push(totalDist);
    }

    const halfDist = totalDist / 2;
    let midX = (pts[0].cx + pts[pts.length - 1].cx) / 2;
    let midY = (pts[0].cy + pts[pts.length - 1].cy) / 2;
    const halfPts: { cx: number; cy: number }[] = [pts[0]];

    for (let i = 1; i < pts.length; i++) {
      if (dists[i] >= halfDist) {
        const segLen = dists[i] - dists[i - 1];
        const t = segLen > 0 ? (halfDist - dists[i - 1]) / segLen : 0.5;
        midX = pts[i - 1].cx + (pts[i].cx - pts[i - 1].cx) * t;
        midY = pts[i - 1].cy + (pts[i].cy - pts[i - 1].cy) * t;
        halfPts.push({ cx: midX, cy: midY });
        break;
      } else {
        halfPts.push(pts[i]);
      }
    }

    const fullTimes = dists.map((d) => (totalDist > 0 ? d / totalDist : 0));

    const halfDists: number[] = [0];
    let halfTotal = 0;
    for (let i = 1; i < halfPts.length; i++) {
      halfTotal += Math.hypot(
        halfPts[i].cx - halfPts[i - 1].cx,
        halfPts[i].cy - halfPts[i - 1].cy
      );
      halfDists.push(halfTotal);
    }
    const halfTimes = halfDists.map((d) => (halfTotal > 0 ? d / halfTotal : 0));

    return {
      full: {
        x: pts.map((p) => p.cx),
        y: pts.map((p) => p.cy),
        times: fullTimes,
      },
      half: {
        x: halfPts.map((p) => p.cx),
        y: halfPts.map((p) => p.cy),
        times: halfTimes,
      },
      midX,
      midY,
    };
  }, [activeRoute, nodePositions]);

  const displayLabel = isDropped
    ? 'PACKET DROPPED'
    : isRetransmitting && activePacket
    ? `RETX: ${activePacket.label}`
    : activePacket?.label ?? '';

  const pillWidth = Math.max(106, displayLabel.length * 7.6 + 32);
  const latencyMultiplier = faultMode === 'latency' ? 2.25 : 1;
  const animDuration = isDropped
    ? Math.max(0.45, 0.72 / speed)
    : Math.max(0.55, (1.25 * latencyMultiplier) / speed);

  const activeKeyframes = isDropped ? travelData?.half : travelData?.full;

  return (
    <div className="flex-1 min-h-0 w-full flex items-center justify-center px-3 pb-3">
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="w-full h-full max-w-[1040px] max-h-[470px]"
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
            <feGaussianBlur stdDeviation="5" result="blur" />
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
            const linkColor =
              isLinkActive && faultMode === 'latency'
                ? 'var(--accent-http)'
                : isLinkActive
                ? activeAccent.cssVar
                : 'var(--svg-dash-idle)';

            return (
              <g key={`${link.from}-${link.to}`}>
                <line
                  x1={p1.cx}
                  y1={p1.cy}
                  x2={p2.cx}
                  y2={p2.cy}
                  stroke={isLinkActive ? activeAccent.color : 'var(--svg-track-idle)'}
                  strokeOpacity={isLinkActive ? 0.22 : 1}
                  strokeWidth={isLinkActive ? 5 : 2}
                  strokeLinecap="round"
                />
                <line
                  x1={p1.cx}
                  y1={p1.cy}
                  x2={p2.cx}
                  y2={p2.cy}
                  stroke={linkColor}
                  strokeWidth={isLinkActive ? 2 : 1.5}
                  strokeDasharray="6 6"
                  className={isLinkActive ? 'animate-dash-flow' : undefined}
                />
              </g>
            );
          })}
        </g>

        {/* High Latency Jitter Badge on Active Link */}
        {faultMode === 'latency' && travelData && (
          <g transform={`translate(${travelData.midX}, ${travelData.midY - 34})`}>
            <rect
              x="-58"
              y="-11"
              width="116"
              height="22"
              rx="6"
              fill="var(--svg-pill-bg)"
              stroke="var(--accent-http)"
              strokeWidth="1.3"
              filter="url(#packet-glow)"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill="var(--accent-http)"
              fontSize="9.5"
              fontFamily="var(--font-mono)"
              fontWeight="700"
            >
              +300ms JITTER
            </text>
          </g>
        )}

        {/* Isometric Hardware Nodes */}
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
            const deviceKind = resolveIsometricKind(protocol.id, node);

            return (
              <g key={node.id} transform={`translate(${x}, ${y})`}>
                {isEndpoint && (
                  <rect
                    x="-3"
                    y="-3"
                    width={CARD_W + 6}
                    height={CARD_H + 6}
                    rx="13"
                    fill="none"
                    stroke={activeAccent.cssVar}
                    strokeOpacity="0.35"
                    strokeWidth="2"
                    filter="url(#node-glow)"
                  />
                )}

                <rect
                  width={CARD_W}
                  height={CARD_H}
                  rx="10"
                  fill={isEndpoint ? 'var(--svg-card-active-bg)' : 'var(--svg-card-bg)'}
                  stroke={
                    isEndpoint
                      ? activeAccent.cssVar
                      : isTransit
                      ? activeAccent.cssVar
                      : 'var(--border-subtle)'
                  }
                  strokeOpacity={isTransit && !isEndpoint ? 0.55 : 1}
                  strokeWidth={isEndpoint ? 1.6 : 1}
                />

                {/* Status LED */}
                <circle
                  cx={CARD_W - 11}
                  cy="11"
                  r="3"
                  fill={
                    isEndpoint
                      ? activeAccent.cssVar
                      : isTransit
                      ? 'var(--accent-tcp)'
                      : 'var(--svg-dash-idle)'
                  }
                  className={isEndpoint ? 'animate-led-pulse' : undefined}
                />

                {(isSource || isDest) && (
                  <g transform={`translate(${CARD_W - 43}, 5)`}>
                    <rect
                      width="26"
                      height="13"
                      rx="3"
                      fill={activeAccent.color}
                      fillOpacity="0.16"
                      stroke={activeAccent.cssVar}
                      strokeOpacity="0.55"
                      strokeWidth="0.75"
                    />
                    <text
                      x="13"
                      y="9.5"
                      textAnchor="middle"
                      fill={activeAccent.cssVar}
                      fontSize="7.5"
                      fontFamily="var(--font-mono)"
                      fontWeight="700"
                    >
                      {isSource ? 'SRC' : 'DST'}
                    </text>
                  </g>
                )}

                {/* Isometric Hardware Icon Bay */}
                <g transform="translate(28, 32)">
                  <rect
                    x="-20"
                    y="-20"
                    width="40"
                    height="40"
                    rx="8"
                    fill="var(--svg-bay-bg)"
                    stroke={isEndpoint ? activeAccent.cssVar : 'var(--border-subtle)'}
                    strokeOpacity={isEndpoint ? 0.5 : 1}
                    strokeWidth="1"
                  />
                  <IsometricHardwareGlyph
                    type={deviceKind}
                    color={isHighlighted ? activeAccent.cssVar : 'var(--svg-text-secondary)'}
                    active={isHighlighted}
                  />
                </g>

                {/* Node Label */}
                <text
                  x="55"
                  y="28"
                  fill="var(--svg-text-primary)"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                >
                  {node.label}
                </text>

                {node.sublabel && (
                  <text
                    x="55"
                    y="42"
                    fill="var(--svg-text-muted)"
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
                  fill="var(--svg-bay-bg)"
                  stroke="var(--border-subtle)"
                  strokeWidth="0.75"
                />
                <text
                  x={CARD_W / 2}
                  y={CARD_H - 10.5}
                  textAnchor="middle"
                  fill={isHighlighted ? activeAccent.cssVar : 'var(--svg-text-secondary)'}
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

        {/* Animated Clickable Active Packet Pill */}
        {activePacket && activeKeyframes && (
          <motion.g
            key={`${protocol.id}-${activePacket.id}-${currentGlobalPacketIndex}-${dropPhase}`}
            onClick={onInspectActivePacket}
            style={{ cursor: 'pointer' }}
            initial={{
              x: activeKeyframes.x[0],
              y: activeKeyframes.y[0],
              opacity: 0,
              scale: 0.88,
            }}
            animate={{
              x: activeKeyframes.x,
              y: activeKeyframes.y,
              opacity: isDropped ? [1, 1, 0.35, 1, 0.25] : 1,
              scale: isDropped ? [1, 1.06, 0.96] : 1,
            }}
            transition={{
              duration: animDuration,
              times: activeKeyframes.times,
              ease: 'easeInOut',
              opacity: isDropped
                ? { duration: animDuration, ease: 'easeInOut' }
                : { duration: 0.16 },
              scale: { duration: 0.2 },
            }}
          >
            <title>Click to open Packet X-Ray Inspector</title>

            <rect
              x={-pillWidth / 2}
              y={-15}
              width={pillWidth}
              height={30}
              rx={15}
              fill={activeAccent.cssVar}
              fillOpacity={isDropped ? '0.3' : '0.18'}
              filter="url(#packet-glow)"
            />

            <rect
              x={-pillWidth / 2}
              y={-13}
              width={pillWidth}
              height={26}
              rx={13}
              fill={isDropped ? 'var(--svg-pill-drop-bg)' : 'var(--svg-pill-bg)'}
              stroke={activeAccent.cssVar}
              strokeWidth="1.6"
            />

            <circle
              cx={-pillWidth / 2 + 12}
              cy={0}
              r={3.2}
              fill={activeAccent.cssVar}
            />

            <text
              x={6}
              y={3.5}
              textAnchor="middle"
              fill={isDropped ? 'var(--accent-error)' : 'var(--svg-text-primary)'}
              fontSize="10.5"
              fontFamily="var(--font-mono)"
              fontWeight="600"
            >
              {displayLabel}
            </text>
          </motion.g>
        )}
      </svg>
    </div>
  );
}
