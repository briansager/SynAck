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

const VIEW_WIDTH = 1220;
const VIEW_HEIGHT = 440;
const ICON_SCALE = 2.08; // ~68px prominent isometric hardware footprint

type CableStyle = 'lan' | 'fiber' | 'backbone' | 'udp' | 'p2p';

interface CableMeta {
  style: CableStyle;
  label: string;
}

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

function classifyCable(
  fromNode: TopologyNode,
  toNode: TopologyNode,
  protocolId: string
): CableMeta {
  const pair = [fromNode.id, toNode.id];
  const icons = [fromNode.icon, toNode.icon];

  // WebRTC direct P2P tunnel
  if (protocolId === 'webrtc' && pair.includes('peerA') && pair.includes('peerB')) {
    return { style: 'p2p', label: 'P2P • ICE / SRTP' };
  }
  if (pair.includes('stun')) {
    return { style: 'udp', label: 'STUN • UDP/19302' };
  }
  if (pair.includes('signal')) {
    return { style: 'fiber', label: 'WSS • Signaling' };
  }

  // DNS / Resolver links
  if (icons.includes('dns') || pair.includes('resolver')) {
    if (pair.includes('client')) {
      return { style: 'udp', label: 'UDP/53 • Stub' };
    }
    return { style: 'udp', label: 'UDP/53 • Anycast' };
  }

  // Client <-> Router LAN / Wi-Fi
  if (icons.includes('client') && icons.includes('router')) {
    if (protocolId === 'quic') {
      return { style: 'lan', label: 'Wi-Fi / 5G • UDP' };
    }
    return { style: 'lan', label: 'LAN • 1Gbps Cat6' };
  }

  // Router <-> Internet WAN Fiber
  if (icons.includes('router') && icons.includes('internet')) {
    return { style: 'fiber', label: 'WAN • Fiber' };
  }

  // Internet <-> Web/Origin Server Backbone
  if (icons.includes('internet') && icons.includes('server')) {
    return { style: 'backbone', label: '10GbE • Fiber' };
  }

  // Router <-> Server (TCP, SSH, WebSocket)
  if (icons.includes('router') && icons.includes('server')) {
    return { style: 'fiber', label: 'WAN • 10GbE Fiber' };
  }

  return { style: 'fiber', label: 'WAN • Routed' };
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
  // Dynamically spread each protocol's nodes across the full 1220px canvas width
  // leaving ~225px on the right for the rightmost device's side description block
  const nodePositions = useMemo(() => {
    const xs = protocol.nodes.map((n) => n.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const spanX = Math.max(0.01, maxX - minX);

    const leftPad = 82;
    const rightAnchor = 990;
    const usableW = rightAnchor - leftPad;

    const map = new Map<string, { node: TopologyNode; cx: number; cy: number }>();
    protocol.nodes.forEach((node) => {
      const normX = (node.x - minX) / spanX;
      const cx = Math.round(leftPad + normX * usableW);
      const cy = Math.round(28 + node.y * 378);
      map.set(node.id, { node, cx, cy });
    });
    return map;
  }, [protocol.nodes]);

  // Identify nodes with a horizontal link exiting directly to their right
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

  // Build traveling packet path: clamped outside icon edges & elevated -26px above cables
  const travelData = useMemo(() => {
    if (activeRoute.length < 2) return null;
    const rawPts = activeRoute
      .map((id) => nodePositions.get(id))
      .filter((p): p is { node: TopologyNode; cx: number; cy: number } => Boolean(p));

    if (rawPts.length < 2) return null;

    const pts = rawPts.map((p) => ({ cx: p.cx, cy: p.cy }));
    const first = pts[0];
    const second = pts[1];
    const startDx = second.cx - first.cx;
    const startDy = second.cy - first.cy;
    const startLen = Math.hypot(startDx, startDy);
    const startTrim = startLen > 0 ? Math.min(0.2, 46 / startLen) : 0.15;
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
    const endTrim = endLen > 0 ? Math.min(0.2, 46 / endLen) : 0.15;
    pts[lastIdx] = {
      cx: last.cx - endDx * endTrim,
      cy: last.cy - endDy * endTrim,
    };

    // Elevate packet pills cleanly above cables (-28px) so they never overlap cable labels or icons
    const elevatedPts = pts.map((p) => ({
      cx: p.cx,
      cy: p.cy - 28,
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

  const pillWidth = Math.max(108, displayLabel.length * 7.6 + 32);
  const latencyMultiplier = faultMode === 'latency' ? 2.25 : 1;
  const animDuration = isDropped
    ? Math.max(0.45, 0.72 / speed)
    : Math.max(0.55, (1.25 * latencyMultiplier) / speed);

  const activeKeyframes = isDropped ? travelData?.half : travelData?.full;

  return (
    <div className="flex-1 min-h-0 w-full flex items-center justify-center px-2 sm:px-3 pb-2">
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="w-full h-full max-h-[490px]"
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

        {/* 1. Detailed Cisco Packet Tracer–Style Cables + Port Status LEDs + Midpoint Labels */}
        <g>
          {protocol.links.map((link) => {
            const p1 = nodePositions.get(link.from);
            const p2 = nodePositions.get(link.to);
            if (!p1 || !p2) return null;

            const isLinkActive = activeEdgeSet.has(`${link.from}->${link.to}`);
            const cable = classifyCable(p1.node, p2.node, protocol.id);

            const dx = p2.cx - p1.cx;
            const dy = p2.cy - p1.cy;
            const len = Math.hypot(dx, dy) || 1;
            const ux = dx / len;
            const uy = dy / len;

            // Endpoint port LED positions right outside each device silhouette
            const portOffset = 43;
            const port1X = p1.cx + ux * portOffset;
            const port1Y = p1.cy + uy * portOffset;
            const port2X = p2.cx - ux * portOffset;
            const port2Y = p2.cy - uy * portOffset;

            const isVertical = Math.abs(dx) < 35;
            const midX = (p1.cx + p2.cx) / 2;
            const midY = (p1.cy + p2.cy) / 2;
            const labelX = isVertical ? midX - 58 : midX;
            const labelY = isVertical ? midY : midY + 16;
            const labelW = Math.max(76, cable.label.length * 6.2 + 16);

            const coreColor =
              isLinkActive && faultMode === 'latency'
                ? 'var(--accent-http)'
                : isLinkActive
                ? activeAccent.cssVar
                : 'var(--svg-dash-idle)';

            const ledColor = isLinkActive ? '#34D399' : 'var(--svg-dash-idle)';

            return (
              <g key={`${link.from}-${link.to}`}>
                {/* Outer Cable Sheath (for Fiber, Backbone, LAN) */}
                {(cable.style === 'fiber' ||
                  cable.style === 'backbone' ||
                  cable.style === 'lan') && (
                  <line
                    x1={p1.cx}
                    y1={p1.cy}
                    x2={p2.cx}
                    y2={p2.cy}
                    stroke={isLinkActive ? activeAccent.color : 'var(--svg-track-idle)'}
                    strokeOpacity={isLinkActive ? 0.25 : 0.95}
                    strokeWidth={cable.style === 'backbone' ? 7 : 5.5}
                    strokeLinecap="round"
                  />
                )}

                {/* Secondary Inner Rail for High-Speed Fiber / Backbone */}
                {(cable.style === 'fiber' || cable.style === 'backbone') && (
                  <line
                    x1={p1.cx}
                    y1={p1.cy}
                    x2={p2.cx}
                    y2={p2.cy}
                    stroke="var(--bg-canvas)"
                    strokeOpacity="0.65"
                    strokeWidth="2.4"
                  />
                )}

                {/* Primary Signal Core / Animated Flow */}
                <line
                  x1={p1.cx}
                  y1={p1.cy}
                  x2={p2.cx}
                  y2={p2.cy}
                  stroke={coreColor}
                  strokeWidth={isLinkActive ? 2.2 : 1.5}
                  strokeDasharray={
                    cable.style === 'p2p'
                      ? '10 5 3 5'
                      : cable.style === 'udp'
                      ? '5 5'
                      : cable.style === 'lan'
                      ? isLinkActive
                        ? '8 5'
                        : 'none'
                      : '7 6'
                  }
                  className={isLinkActive ? 'animate-dash-flow' : undefined}
                />

                {/* Packet Tracer Endpoint Port Status LEDs (Link Up / Active Indicators) */}
                <g>
                  <circle
                    cx={port1X}
                    cy={port1Y}
                    r={isLinkActive ? 4 : 3}
                    fill="var(--bg-canvas)"
                    stroke={ledColor}
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={port1X}
                    cy={port1Y}
                    r={isLinkActive ? 2.1 : 1.3}
                    fill={ledColor}
                    className={isLinkActive ? 'animate-led-pulse' : undefined}
                  />

                  <circle
                    cx={port2X}
                    cy={port2Y}
                    r={isLinkActive ? 4 : 3}
                    fill="var(--bg-canvas)"
                    stroke={ledColor}
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={port2X}
                    cy={port2Y}
                    r={isLinkActive ? 2.1 : 1.3}
                    fill={ledColor}
                    className={isLinkActive ? 'animate-led-pulse' : undefined}
                  />
                </g>

                {/* Subtle Cable Description Pill (Positioned Below Cable, Clear of Packet Pills) */}
                <g transform={`translate(${labelX}, ${labelY})`}>
                  <rect
                    x={-labelW / 2}
                    y="-8.5"
                    width={labelW}
                    height="17"
                    rx="4"
                    fill="var(--bg-canvas)"
                    fillOpacity="0.88"
                    stroke={isLinkActive ? coreColor : 'var(--border-subtle)'}
                    strokeOpacity={isLinkActive ? 0.55 : 0.75}
                    strokeWidth="0.75"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill={isLinkActive ? 'var(--svg-text-primary)' : 'var(--svg-text-muted)'}
                    fontSize="8.8"
                    fontFamily="var(--font-mono)"
                    fontWeight={isLinkActive ? '600' : '500'}
                  >
                    {cable.label}
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        {/* High Latency Jitter Badge above Active Link */}
        {faultMode === 'latency' && travelData && (
          <g transform={`translate(${travelData.midX}, ${travelData.midY - 28})`}>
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

            // Center description directly underneath icon for nodes with outgoing right horizontal links;
            // keep top-row (DNS Resolver) and rightmost (Web Server) nodes with clean right-side descriptions
            const centerUnder = hasRightHorizontalLink.has(node.id);
            const ipPillW = Math.max(82, node.ip.length * 6.4 + 14);
            const nameW = node.label.length * 7.4;
            const badgeW = isEndpoint ? 34 : 0;
            const labelBlockW = Math.max(122, nameW + badgeW + 18, ipPillW + 16);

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

                {/* Description Block: Centered Underneath Icon OR Right Side */}
                {centerUnder ? (
                  <g transform="translate(0, 46)">
                    <rect
                      x={-labelBlockW / 2}
                      y="-4"
                      width={labelBlockW}
                      height="56"
                      rx="8"
                      fill="var(--bg-canvas)"
                      fillOpacity="0.88"
                    />

                    {/* Line 1: Centered Device Name + Optional SRC/DST Pill */}
                    <text
                      x={isEndpoint ? -16 : 0}
                      y="11"
                      textAnchor="middle"
                      fill="var(--svg-text-primary)"
                      fontSize="12.5"
                      fontWeight="700"
                      fontFamily="var(--font-sans)"
                    >
                      {node.label}
                    </text>

                    {(isSource || isDest) && (
                      <g transform={`translate(${nameW / 2 - 10}, 0)`}>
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
                        textAnchor="middle"
                        fill="var(--svg-text-muted)"
                        fontSize="10"
                        fontFamily="var(--font-sans)"
                      >
                        {node.sublabel}
                      </text>
                    )}

                    {/* Line 3: Centered Monospace IP / ASN Pill */}
                    <g transform={`translate(${-ipPillW / 2}, 32)`}>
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
                ) : (
                  <g transform="translate(42, -24)">
                    <rect
                      x="-6"
                      y="-4"
                      width={labelBlockW}
                      height="56"
                      rx="8"
                      fill="var(--bg-canvas)"
                      fillOpacity="0.88"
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
                      <g transform={`translate(${nameW + 8}, 0)`}>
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
                )}
              </g>
            );
          })}
        </g>

        {/* 3. Animated Clickable Active Packet Pill (Elevated -26px Above Cables) */}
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
