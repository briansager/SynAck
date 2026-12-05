import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Focus, Maximize2 } from 'lucide-react';
import {
  PROTOCOL_ACCENTS,
  type PacketDefinition,
  type ProtocolDefinition,
  type TopologyNode,
} from '../data/protocols';
import type {
  DropPhase,
  FaultMode,
  FlatPacketEntry,
  PlaybackSpeed,
} from '../hooks/useSimulation';
import {
  IsometricHardwareGlyph,
  type IsometricDeviceKind,
} from './DeviceIcons';
import { telemetrySynth } from '../audio/telemetrySynth';

interface NetworkTopologyProps {
  protocol: ProtocolDefinition;
  packetLog: FlatPacketEntry[];
  activePacket: PacketDefinition | null;
  currentGlobalPacketIndex: number;
  hasStarted: boolean;
  speed: PlaybackSpeed;
  faultMode: FaultMode;
  dropPhase: DropPhase;
  onInspectActivePacket: () => void;
}

type CameraMode = 'cinematic' | 'full';

const VIEW_WIDTH = 1220;
const VIEW_HEIGHT = 440;
const ICON_SCALE = 2.08;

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

  if (protocolId === 'webrtc' && pair.includes('peerA') && pair.includes('peerB')) {
    return { style: 'p2p', label: 'P2P • ICE / SRTP' };
  }
  if (pair.includes('stun')) {
    return { style: 'udp', label: 'STUN • UDP/19302' };
  }
  if (pair.includes('signal')) {
    return { style: 'fiber', label: 'WSS • Signaling' };
  }
  if (icons.includes('dns') || pair.includes('resolver')) {
    if (pair.includes('client')) {
      return { style: 'udp', label: 'UDP/53 • Stub' };
    }
    return { style: 'udp', label: 'UDP/53 • Anycast' };
  }
  if (icons.includes('client') && icons.includes('router')) {
    if (protocolId === 'quic') {
      return { style: 'lan', label: 'Wi-Fi / 5G • UDP' };
    }
    return { style: 'lan', label: 'LAN • 1Gbps Cat6' };
  }
  if (icons.includes('router') && icons.includes('internet')) {
    return { style: 'fiber', label: 'WAN • Fiber' };
  }
  if (icons.includes('internet') && icons.includes('server')) {
    return { style: 'backbone', label: '10GbE • Fiber' };
  }
  if (icons.includes('router') && icons.includes('server')) {
    return { style: 'fiber', label: 'WAN • 10GbE Fiber' };
  }
  return { style: 'fiber', label: 'WAN • Routed' };
}

export function NetworkTopology({
  protocol,
  packetLog,
  activePacket,
  currentGlobalPacketIndex,
  hasStarted,
  speed,
  faultMode,
  dropPhase,
  onInspectActivePacket,
}: NetworkTopologyProps) {
  const [cameraMode, setCameraMode] = useState<CameraMode>('cinematic');

  // Spread nodes across the full 1220px canvas width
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

  // Progressive Discovery: compute currently discovered nodes & links
  const { discoveredNodeIds, discoveredEdgeSet } = useMemo(() => {
    if (cameraMode === 'full') {
      const allNodes = new Set(protocol.nodes.map((n) => n.id));
      const allEdges = new Set<string>();
      protocol.links.forEach((l) => {
        allEdges.add(`${l.from}->${l.to}`);
        allEdges.add(`${l.to}->${l.from}`);
      });
      return { discoveredNodeIds: allNodes, discoveredEdgeSet: allEdges };
    }

    const nodes = new Set<string>();
    const edges = new Set<string>();

    const firstPkt = protocol.steps.flatMap((s) => s.packets)[0];
    const startNodeId = firstPkt?.from ?? protocol.nodes[0]?.id;
    if (startNodeId) {
      nodes.add(startNodeId);
    }

    // At initial / reset state before Play or Step, only the starting device is revealed
    if (!hasStarted) {
      return { discoveredNodeIds: nodes, discoveredEdgeSet: edges };
    }

    // Reveal all nodes & links traversed by packets up to the current point
    packetLog.forEach((entry) => {
      const route = [
        entry.packet.from,
        ...(entry.packet.via ?? []),
        entry.packet.to,
      ];
      route.forEach((id) => nodes.add(id));
      for (let i = 0; i < route.length - 1; i++) {
        edges.add(`${route[i]}->${route[i + 1]}`);
        edges.add(`${route[i + 1]}->${route[i]}`);
      }
    });

    return { discoveredNodeIds: nodes, discoveredEdgeSet: edges };
  }, [cameraMode, protocol.nodes, protocol.links, protocol.steps, hasStarted, packetLog]);

  // Cinematic Dynamic Camera: compute smooth pan & zoom transform for discovered bounding box
  const cameraTransform = useMemo(() => {
    if (
      cameraMode === 'full' ||
      discoveredNodeIds.size >= protocol.nodes.length
    ) {
      return { x: 0, y: 0, scale: 1 };
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    discoveredNodeIds.forEach((id) => {
      const pos = nodePositions.get(id);
      if (!pos) return;
      const centerUnder = hasRightHorizontalLink.has(id);
      minX = Math.min(minX, pos.cx - 82);
      maxX = Math.max(maxX, pos.cx + (centerUnder ? 86 : 196));
      minY = Math.min(minY, pos.cy - 74);
      maxY = Math.max(maxY, pos.cy + (centerUnder ? 114 : 56));
    });

    if (!Number.isFinite(minX)) {
      return { x: 0, y: 0, scale: 1 };
    }

    const padX = discoveredNodeIds.size === 1 ? 90 : 72;
    const padY = discoveredNodeIds.size === 1 ? 56 : 44;
    const boxW = maxX - minX + padX * 2;
    const boxH = maxY - minY + padY * 2;

    const maxZoom = discoveredNodeIds.size === 1 ? 1.72 : 1.55;
    const rawScale = Math.min(VIEW_WIDTH / boxW, VIEW_HEIGHT / boxH);
    const scale = Math.max(1, Math.min(maxZoom, rawScale));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const x = Math.round(VIEW_WIDTH / 2 - centerX * scale);
    const y = Math.round(VIEW_HEIGHT / 2 - centerY * scale);

    return { x, y, scale };
  }, [cameraMode, discoveredNodeIds, protocol.nodes.length, nodePositions, hasRightHorizontalLink]);

  const activeRoute = useMemo(() => {
    if (!activePacket) return [];
    return [activePacket.from, ...(activePacket.via ?? []), activePacket.to];
  }, [activePacket]);

  const activeEdgeSet = useMemo(() => {
    const set = new Set<string>();
    if (!hasStarted && cameraMode === 'cinematic') return set;
    for (let i = 0; i < activeRoute.length - 1; i++) {
      const a = activeRoute[i];
      const b = activeRoute[i + 1];
      set.add(`${a}->${b}`);
      set.add(`${b}->${a}`);
    }
    return set;
  }, [activeRoute, hasStarted, cameraMode]);

  const isDropped = dropPhase === 'dropped';
  const isRetransmitting = dropPhase === 'retransmitting';

  const activeAccent = isDropped
    ? PROTOCOL_ACCENTS.ERROR
    : activePacket
    ? PROTOCOL_ACCENTS[activePacket.protocol]
    : PROTOCOL_ACCENTS[protocol.accent];

  // Build traveling packet path: clamped outside icon edges & elevated -28px above cables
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
  const showActivePacket =
    Boolean(activePacket && activeKeyframes) &&
    (cameraMode === 'full' || hasStarted);

  return (
    <div className="flex-1 min-h-0 w-full relative flex items-center justify-center px-2 sm:px-3 pb-2 overflow-hidden">
      {/* Compact Camera Mode Toggle (Top-Right of Canvas) */}
      <div className="absolute top-1.5 right-3 z-20 flex items-center bg-[var(--bg-panel)]/92 border border-[var(--border-subtle)] rounded-md p-0.5 backdrop-blur-sm select-none">
        <button
          type="button"
          onClick={() => {
            setCameraMode('cinematic');
            telemetrySynth.playUiClick();
          }}
          title="Progressive reveal with dynamic auto-zoom camera"
          className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-1 transition-colors cursor-pointer border ${
            cameraMode === 'cinematic'
              ? 'bg-[var(--bg-elevated)] text-sky-400 border-[var(--border-strong)]'
              : 'text-slate-500 hover:text-slate-300 border-transparent'
          }`}
        >
          <Focus className="w-3 h-3" />
          <span>CINEMATIC</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setCameraMode('full');
            telemetrySynth.playUiClick();
          }}
          title="Show full topology overview immediately"
          className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-1 transition-colors cursor-pointer border ${
            cameraMode === 'full'
              ? 'bg-[var(--bg-elevated)] text-sky-400 border-[var(--border-strong)]'
              : 'text-slate-500 hover:text-slate-300 border-transparent'
          }`}
        >
          <Maximize2 className="w-3 h-3" />
          <span>FULL MAP</span>
        </button>
      </div>

      {/* Subtle standby hint when zoomed in on starting node */}
      {cameraMode === 'cinematic' && !hasStarted && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] text-[10.5px] font-mono text-slate-400 backdrop-blur-sm pointer-events-none select-none">
          Press <span className="text-sky-400 font-semibold">Play</span> or{' '}
          <span className="text-sky-400 font-semibold">Step</span> to discover the network path
        </div>
      )}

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

        {/* Cinematic Auto-Camera World Group */}
        <motion.g
          style={{ transformOrigin: '0px 0px' }}
          initial={false}
          animate={{
            x: cameraTransform.x,
            y: cameraTransform.y,
            scale: cameraTransform.scale,
          }}
          transition={{
            duration: 0.65,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {/* 1. Progressive Cisco Packet Tracer–Style Cables + Port LEDs + Midpoint Labels */}
          <g>
            {protocol.links.map((link) => {
              const p1 = nodePositions.get(link.from);
              const p2 = nodePositions.get(link.to);
              if (!p1 || !p2) return null;

              const isDiscovered = discoveredEdgeSet.has(`${link.from}->${link.to}`);
              if (!isDiscovered) return null;

              const isLinkActive = activeEdgeSet.has(`${link.from}->${link.to}`);
              const cable = classifyCable(p1.node, p2.node, protocol.id);

              const dx = p2.cx - p1.cx;
              const dy = p2.cy - p1.cy;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;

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
                <motion.g
                  key={`${protocol.id}-${link.from}-${link.to}`}
                  initial={cameraMode === 'cinematic' ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.38, ease: 'easeOut' }}
                >
                  {/* Outer Cable Sheath */}
                  {(cable.style === 'fiber' ||
                    cable.style === 'backbone' ||
                    cable.style === 'lan') && (
                    <motion.line
                      x1={p1.cx}
                      y1={p1.cy}
                      x2={p2.cx}
                      y2={p2.cy}
                      initial={cameraMode === 'cinematic' ? { pathLength: 0 } : false}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      stroke={isLinkActive ? activeAccent.color : 'var(--svg-track-idle)'}
                      strokeOpacity={isLinkActive ? 0.25 : 0.95}
                      strokeWidth={cable.style === 'backbone' ? 7 : 5.5}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Secondary Inner Rail */}
                  {(cable.style === 'fiber' || cable.style === 'backbone') && (
                    <motion.line
                      x1={p1.cx}
                      y1={p1.cy}
                      x2={p2.cx}
                      y2={p2.cy}
                      initial={cameraMode === 'cinematic' ? { pathLength: 0 } : false}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      stroke="var(--bg-canvas)"
                      strokeOpacity="0.65"
                      strokeWidth="2.4"
                    />
                  )}

                  {/* Primary Signal Core */}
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

                  {/* Endpoint Port Status LEDs */}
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

                  {/* Cable Description Pill */}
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
                </motion.g>
              );
            })}
          </g>

          {/* High Latency Jitter Badge above Active Link */}
          {faultMode === 'latency' && showActivePacket && travelData && (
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

          {/* 2. Progressive Open-Canvas Isometric Hardware Devices */}
          <g>
            {protocol.nodes.map((node) => {
              const pos = nodePositions.get(node.id);
              if (!pos) return null;

              const isDiscovered = discoveredNodeIds.has(node.id);
              if (!isDiscovered) return null;

              const isSource =
                (hasStarted || cameraMode === 'full') && activePacket?.from === node.id;
              const isDest =
                (hasStarted || cameraMode === 'full') && activePacket?.to === node.id;
              const isTransit =
                (hasStarted || cameraMode === 'full') &&
                (activePacket?.via?.includes(node.id) ?? false);
              const isEndpoint = isSource || isDest;
              const isHighlighted =
                isEndpoint || isTransit || (!hasStarted && cameraMode === 'cinematic');
              const deviceKind = resolveIsometricKind(protocol.id, node);

              const centerUnder = hasRightHorizontalLink.has(node.id);
              const ipPillW = Math.max(82, node.ip.length * 6.4 + 14);
              const nameW = node.label.length * 7.4;
              const badgeW = isEndpoint ? 34 : 0;
              const labelBlockW = Math.max(122, nameW + badgeW + 18, ipPillW + 16);

              return (
                <g key={`${protocol.id}-${node.id}`} transform={`translate(${pos.cx}, ${pos.cy})`}>
                  <motion.g
                    initial={
                      cameraMode === 'cinematic'
                        ? { opacity: 0, scale: 0.72 }
                        : false
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      type: 'spring',
                      stiffness: 290,
                      damping: 22,
                    }}
                  >
                    {/* Isometric Ground Shadow */}
                    <ellipse
                      cx="0"
                      cy="24"
                      rx="31"
                      ry="11"
                      fill="#000000"
                      fillOpacity="0.22"
                    />

                    {/* Active Glowing Floor Ring for SRC / DST or Hero Standby */}
                    {(isEndpoint || (!hasStarted && cameraMode === 'cinematic')) && (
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

                    {/* Large Isometric Hardware Illustration */}
                    <g transform={`scale(${ICON_SCALE})`} filter="url(#device-shadow)">
                      <IsometricHardwareGlyph
                        type={deviceKind}
                        color={isHighlighted ? activeAccent.cssVar : 'var(--svg-text-secondary)'}
                        active={isHighlighted}
                      />
                    </g>

                    {/* Description Block: Centered Under Icon OR Right Side */}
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
                  </motion.g>
                </g>
              );
            })}
          </g>

          {/* 3. Animated Clickable Active Packet Pill */}
          {showActivePacket && activePacket && activeKeyframes && (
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
        </motion.g>
      </svg>
    </div>
  );
}
