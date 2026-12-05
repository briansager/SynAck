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

const VIEW_WIDTH = 980;
const VIEW_HEIGHT = 440;
const ICON_SCALE = 2.1; // ~68px isometric hardware footprint directly on the canvas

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
  // Map normalized node coordinates with generous right margin so side descriptions never clip
  const nodePositions = useMemo(() => {
    const map = new Map<string, { node: TopologyNode; cx: number; cy: number }>();
    protocol.nodes.forEach((node) => {
      const cx = Math.round(70 + node.x * 740);
      const cy = Math.round(32 + node.y * 372);
      map.set(node.id, { node, cx, cy });
    });
    return map;
  }, [protocol.nodes]);

  // Identify nodes that have a horizontal link going directly to their right
  const hasRightHorizontalLink = useMemo(() => {
    const set = new Set<string>();
    protocol.links.forEach((link) => {
      const a = nodePositions.get(link.from);
      const b = nodePositions.get(link.to);
      if (!a || !b) return;
      if (Math.abs(a.cy - b.cy) < 42) {
        if (b.cx > a.cx) set.add(link.from);
        if (a.cx > b.cx) set.add(link.to);
      }
    });
    return set;
  }, [protocol.links, nodePositions]);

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

  // Build traveling packet path: clamped 16%..84% outside icon edges & offset -26px above links
  const travelData = useMemo(() => {
    if (activeRoute.length < 2) return null;
    const rawPts = activeRoute
      .map((id) => nodePositions.get(id))
      .filter((p): p is { node: TopologyNode; cx: number; cy: number } => Boolean(p));

    if (rawPts.length < 2) return null;

    // Clamp start and end slightly outside the large hardware icon edges
    const pts = rawPts.map((p) => ({ cx: p.cx, cy: p.cy }));
    const first = pts[0];
    const second = pts[1];
    const startDx = second.cx - first.cx;
    const startDy = second.cy - first.cy;
    const startLen = Math.hypot(startDx, startDy);
    const startTrim = startLen > 0 ? Math.min(0.22, 42 / startLen) : 0.15;
    pts[0] = {
      cx: first.cx + startDx * startTrim,
      cy: first.cy + startDy * startTrim,
    };

    const lastIdx = pts.length - 1;
    const prev = pts[lastIdx - 1];
    const last = pts[lastIdx];
    const endDx = last.cx - prev.cx;
    const endDy = last.cy - prev.cy;
    const endLen = Math.hypot(endDx, endDy);
    const endTrim = endLen > 0 ? Math.min(0.22, 42 / endLen) : 0.15;
    pts[lastIdx] = {
      cx: last.cx - endDx * endTrim,
      cy: last.cy - endDy * endTrim,
    };

    // Elevate packet pills above links (-24px) so they never overlap icons or side labels
    const elevatedPts = pts.map((p) => ({
      cx: p.cx,
      cy: p.cy - 24,
    }));

    const dists: number[] = [0];
    let totalDist = 0;
    for (let i = 1; i < elevatedPts.length; i++) {
      totalDist += Math.hypot(
        elevatedPts[i].cx - elevatedPts[i - 1].cx,
        elevatedPts[i].cy - elevatedPts[i - 1].cy
      );
      dists.push(totalDist);
    }

    const halfDist = totalDist / 2;
    let midX = (elevatedPts[0].cx + elevatedPts[elevatedPts.length - 1].cx) / 2;
    let midY = (elevatedPts[0].cy + elevatedPts[elevatedPts.length - 1].cy) / 2;
    const halfPts: { cx: number; cy: number }[] = [elevatedPts[0]];

    for (let i = 1; i < elevatedPts.length; i++) {
      if (dists[i] >= halfDist) {
        const segLen = dists[i] - dists[i - 1];
        const t = segLen > 0 ? (halfDist - dists[i - 1]) / segLen : 0.5;
        midX = elevatedPts[i - 1].cx + (elevatedPts[i].cx - elevatedPts[i - 1].cx) * t;
        midY = elevatedPts[i - 1].cy + (elevatedPts[i].cy - elevatedPts[i - 1].cy) * t;
        halfPts.push({ cx: midX, cy: midY });
        break;
      } else {
        halfPts.push(elevatedPts[i]);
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
        x: elevatedPts.map((p) => p.cx),
        y: elevatedPts.map((p) => p.cy),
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
    <div className="flex-1 min-h-0 w-full flex items-center justify-center px-2 sm:px-3 pb-2">
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="w-full h-full max-w-[1100px] max-h-[480px]"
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
          <filter id="device-halo" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="device-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="6" stdDeviation="4" floodColor="#000000" floodOpacity="0.28" />
          </filter>
        </defs>

        {/* 1. Network Links (Anchored directly to hardware centers, behind devices) */}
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
                  strokeOpacity={isLinkActive ? 0.24 : 1}
                  strokeWidth={isLinkActive ? 5.5 : 2}
                  strokeLinecap="round"
                />
                <line
                  x1={p1.cx}
                  y1={p1.cy}
                  x2={p2.cx}
                  y2={p2.cy}
                  stroke={linkColor}
                  strokeWidth={isLinkActive ? 2.2 : 1.5}
                  strokeDasharray="7 6"
                  className={isLinkActive ? 'animate-dash-flow' : undefined}
                />
              </g>
            );
          })}
        </g>

        {/* High Latency Jitter Badge above Active Link */}
        {faultMode === 'latency' && travelData && (
          <g transform={`translate(${travelData.midX}, ${travelData.midY - 26})`}>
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

        {/* 2. Open-Canvas Isometric Hardware Devices + Clean Side Descriptions */}
        <g>
          {protocol.nodes.map((node) => {
            const pos = nodePositions.get(node.id);
            if (!pos) return null;

            const isSource = activePacket?.from === node.id;
            const isDest = activePacket?.to === node.id;
            const isTransit = activePacket?.via?.includes(node.id) ?? false;
            const isEndpoint = isSource || isDest;
            const isHighlighted = isEndpoint || isTransit;
            const deviceKind = resolveIsometricKind(protocol.id, node);

            // Place side description immediately to the right; tuck slightly below link line if a horizontal link exits right
            const exitsRight = hasRightHorizontalLink.has(node.id);
            const descX = 40;
            const descY = exitsRight ? 12 : -24;
            const ipPillW = Math.max(78, node.ip.length * 6.4 + 14);
            const labelBlockW = Math.max(114, node.label.length * 7.6 + (isEndpoint ? 38 : 12));

            return (
              <g key={node.id} transform={`translate(${pos.cx}, ${pos.cy})`}>
                {/* Isometric Ground Shadow */}
                <ellipse
                  cx="0"
                  cy="24"
                  rx="31"
                  ry="11"
                  fill="#000000"
                  fillOpacity="0.22"
                />

                {/* Active Glowing Floor Ring for SRC / DST */}
                {isEndpoint && (
                  <g>
                    <ellipse
                      cx="0"
                      cy="23"
                      rx="38"
                      ry="14"
                      fill={activeAccent.cssVar}
                      fillOpacity="0.16"
                      stroke={activeAccent.cssVar}
                      strokeWidth="1.6"
                      filter="url(#device-halo)"
                    />
                    <ellipse
                      cx="0"
                      cy="23"
                      rx="28"
                      ry="9.5"
                      fill="none"
                      stroke={activeAccent.cssVar}
                      strokeOpacity="0.65"
                      strokeWidth="1"
                      strokeDasharray="4 3"
                    />
                  </g>
                )}

                {/* Transit Node Subtle Ring */}
                {isTransit && !isEndpoint && (
                  <ellipse
                    cx="0"
                    cy="23"
                    rx="32"
                    ry="11.5"
                    fill={activeAccent.cssVar}
                    fillOpacity="0.09"
                    stroke={activeAccent.cssVar}
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                )}

                {/* Large Isometric Hardware Illustration (~68px footprint) */}
                <g transform={`scale(${ICON_SCALE})`} filter="url(#device-shadow)">
                  <IsometricHardwareGlyph
                    type={deviceKind}
                    color={isHighlighted ? activeAccent.cssVar : 'var(--svg-text-secondary)'}
                    active={isHighlighted}
                  />
                </g>

                {/* Clean Side Description Block */}
                <g transform={`translate(${descX}, ${descY})`}>
                  {/* Subtle translucent canvas backdrop so grid lines never interfere */}
                  <rect
                    x="-6"
                    y="-4"
                    width={Math.max(labelBlockW, ipPillW + 10)}
                    height="56"
                    rx="8"
                    fill="var(--bg-canvas)"
                    fillOpacity="0.82"
                  />

                  {/* Line 1: Bold Device Name + Active SRC/DST Pill */}
                  <text
                    x="0"
                    y="11"
                    fill="var(--svg-text-primary)"
                    fontSize="12.5"
                    fontWeight="700"
                    fontFamily="var(--font-sans)"
                  >
                    {node.label}
                  </text>

                  {(isSource || isDest) && (
                    <g transform={`translate(${node.label.length * 7.4 + 8}, 0)`}>
                      <rect
                        width="28"
                        height="14"
                        rx="4"
                        fill={activeAccent.color}
                        fillOpacity="0.18"
                        stroke={activeAccent.cssVar}
                        strokeOpacity="0.65"
                        strokeWidth="0.85"
                      />
                      <text
                        x="14"
                        y="10"
                        textAnchor="middle"
                        fill={activeAccent.cssVar}
                        fontSize="8"
                        fontFamily="var(--font-mono)"
                        fontWeight="700"
                      >
                        {isSource ? 'SRC' : 'DST'}
                      </text>
                    </g>
                  )}

                  {/* Line 2: Muted Role Subtitle */}
                  {node.sublabel && (
                    <text
                      x="0"
                      y="26"
                      fill="var(--svg-text-muted)"
                      fontSize="10"
                      fontFamily="var(--font-sans)"
                    >
                      {node.sublabel}
                    </text>
                  )}

                  {/* Line 3: Crisp Monospace IP / ASN Pill */}
                  <g transform="translate(0, 32)">
                    <rect
                      x="0"
                      y="0"
                      width={ipPillW}
                      height="16"
                      rx="4"
                      fill="var(--svg-bay-bg)"
                      stroke={isHighlighted ? activeAccent.cssVar : 'var(--border-subtle)'}
                      strokeOpacity={isHighlighted ? 0.55 : 1}
                      strokeWidth="0.9"
                    />
                    <text
                      x={ipPillW / 2}
                      y="11"
                      textAnchor="middle"
                      fill={isHighlighted ? activeAccent.cssVar : 'var(--svg-text-secondary)'}
                      fontSize="9.5"
                      fontFamily="var(--font-mono)"
                      fontWeight="500"
                    >
                      {node.ip}
                    </text>
                  </g>
                </g>
              </g>
            );
          })}
        </g>

        {/* 3. Animated Clickable Active Packet Pill (Elevated above links, clear of icons & labels) */}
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
