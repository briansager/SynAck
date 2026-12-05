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
const VIEW_HEIGHT = 480;
const ICON_SCALE = 2.02;

type CableStyle = 'lan' | 'fiber' | 'backbone' | 'udp' | 'p2p';

interface CableMeta {
  style: CableStyle;
  label: string;
  /** Perpendicular curve bend in px (positive = downward arch, negative = upward arch, 0 = straight diagonal) */
  bend: number;
}

interface Pt {
  x: number;
  y: number;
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
    return { style: 'p2p', label: 'P2P • ICE / SRTP', bend: 64 };
  }
  if (pair.includes('stun')) {
    return { style: 'udp', label: 'STUN • UDP/19302', bend: 0 };
  }
  if (pair.includes('signal')) {
    return { style: 'fiber', label: 'WSS • Signaling', bend: -14 };
  }
  if (icons.includes('dns') || pair.includes('resolver')) {
    if (pair.includes('client')) {
      return { style: 'udp', label: 'UDP/53 • Stub', bend: 0 };
    }
    return { style: 'udp', label: 'UDP/53 • Anycast', bend: 0 };
  }
  if (icons.includes('client') && icons.includes('router')) {
    if (protocolId === 'quic') {
      return { style: 'lan', label: 'Wi-Fi / 5G • UDP', bend: -12 };
    }
    return { style: 'lan', label: 'LAN • 1Gbps Cat6', bend: 0 };
  }
  if (icons.includes('router') && icons.includes('internet')) {
    return { style: 'fiber', label: 'WAN • Fiber', bend: -14 };
  }
  if (icons.includes('internet') && icons.includes('server')) {
    return { style: 'backbone', label: '10GbE • Fiber', bend: -16 };
  }
  if (icons.includes('router') && icons.includes('server')) {
    return { style: 'fiber', label: 'WAN • 10GbE Fiber', bend: -14 };
  }
  return { style: 'fiber', label: 'WAN • Routed', bend: 0 };
}

/**
 * Compute consistent quadratic Bezier control point & "upward" unit normal
 * for a cable between p1 and p2 (ordered left-to-right for deterministic curve direction).
 */
function getCableCurve(p1: Pt, p2: Pt, bend: number) {
  const a = p1.x <= p2.x ? p1 : p2;
  const b = p1.x <= p2.x ? p2 : p1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;

  // Unit vector pointing "upward" (negative y) perpendicular to left-to-right chord
  const upNx = dy / len;
  const upNy = -dx / len;

  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;

  // Positive bend arches downward (-upN), negative bend arches upward (+upN)
  const ctrl: Pt = {
    x: midX - upNx * bend,
    y: midY - upNy * bend,
  };

  return { a, b, ctrl, upNx, upNy, len };
}

function evalQuad(p0: Pt, ctrl: Pt, p1: Pt, t: number): Pt {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * ctrl.x + t * t * p1.x,
    y: mt * mt * p0.y + 2 * mt * t * ctrl.y + t * t * p1.y,
  };
}

function evalQuadUpNormal(p0: Pt, ctrl: Pt, p1: Pt, t: number): Pt {
  const mt = 1 - t;
  let tx = 2 * mt * (ctrl.x - p0.x) + 2 * t * (p1.x - ctrl.x);
  let ty = 2 * mt * (ctrl.y - p0.y) + 2 * t * (p1.y - ctrl.y);
  // Orient tangent left-to-right so normal always points consistently "above" the cable
  if (tx < 0) {
    tx = -tx;
    ty = -ty;
  }
  const len = Math.hypot(tx, ty) || 1;
  return { x: ty / len, y: -tx / len };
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

  // Spread nodes organically across 2D canvas with generous top/bottom/side safe zones
  const nodePositions = useMemo(() => {
    const xs = protocol.nodes.map((n) => n.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const spanX = Math.max(0.01, maxX - minX);

    const leftPad = 104;
    const rightAnchor = protocol.id === 'dns' ? 980 : 1080;
    const usableW = rightAnchor - leftPad;

    const map = new Map<string, { node: TopologyNode; cx: number; cy: number }>();
    protocol.nodes.forEach((node) => {
      const normX = (node.x - minX) / spanX;
      const cx = Math.round(leftPad + normX * usableW);
      const cy = Math.round(64 + node.y * 320);
      map.set(node.id, { node, cx, cy });
    });
    return map;
  }, [protocol.nodes, protocol.id]);

  // Lookup cable metadata for any undirected pair
  const cableLookup = useMemo(() => {
    const map = new Map<string, CableMeta>();
    protocol.links.forEach((link) => {
      const a = nodePositions.get(link.from);
      const b = nodePositions.get(link.to);
      if (!a || !b) return;
      const meta = classifyCable(a.node, b.node, protocol.id);
      map.set(`${link.from}->${link.to}`, meta);
      map.set(`${link.to}->${link.from}`, meta);
    });
    return map;
  }, [protocol.links, protocol.id, nodePositions]);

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

    if (!hasStarted) {
      return { discoveredNodeIds: nodes, discoveredEdgeSet: edges };
    }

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

  // Helper: DNS right-column stacked servers use right-side labels; all other nodes center underneath
  const useRightLabel = (node: TopologyNode) =>
    protocol.id === 'dns' && (node.id === 'root' || node.id === 'tld' || node.id === 'auth');

  // Cinematic Dynamic Camera with generous safe-zone padding & true vertical/horizontal centering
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
      const rightSide = useRightLabel(pos.node);
      // Generous safe-zone padding: Top 110px, Bottom 115px, Left/Right 140px
      minX = Math.min(minX, pos.cx - 140);
      maxX = Math.max(maxX, pos.cx + (rightSide ? 210 : 140));
      minY = Math.min(minY, pos.cy - 110);
      maxY = Math.max(maxY, pos.cy + 115);
    });

    if (!Number.isFinite(minX)) {
      return { x: 0, y: 0, scale: 1 };
    }

    const boxW = Math.max(240, maxX - minX);
    const boxH = Math.max(220, maxY - minY);

    const maxZoom = discoveredNodeIds.size === 1 ? 1.55 : 1.42;
    const rawScale = Math.min(VIEW_WIDTH / boxW, VIEW_HEIGHT / boxH);
    const scale = Math.max(1, Math.min(maxZoom, rawScale));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    // True vertical & horizontal centering inside the SVG viewport
    const x = Math.round(VIEW_WIDTH / 2 - centerX * scale);
    const y = Math.round(VIEW_HEIGHT / 2 - centerY * scale);

    return { x, y, scale };
  }, [cameraMode, discoveredNodeIds, protocol.nodes.length, nodePositions, protocol.id]);

  const activeRoute = useMemo(() => {
    if (!activePacket) return [];
    return [activePacket.from, ...(activePacket.via ?? []), activePacket.to];
  }, [activePacket]);

  // Directed active edges so we know exact TX -> RX travel direction on every hop
  const activeDirectedEdges = useMemo(() => {
    const map = new Map<string, { from: string; to: string }>();
    if (!hasStarted && cameraMode === 'cinematic') return map;
    for (let i = 0; i < activeRoute.length - 1; i++) {
      const from = activeRoute[i];
      const to = activeRoute[i + 1];
      const key = from < to ? `${from}|${to}` : `${to}|${from}`;
      map.set(key, { from, to });
    }
    return map;
  }, [activeRoute, hasStarted, cameraMode]);

  // Established / ongoing links that have carried traffic during the current run
  const establishedEdgeSet = useMemo(() => {
    const set = new Set<string>();
    if (!hasStarted) return set;
    packetLog.forEach((entry) => {
      const route = [
        entry.packet.from,
        ...(entry.packet.via ?? []),
        entry.packet.to,
      ];
      for (let i = 0; i < route.length - 1; i++) {
        const a = route[i];
        const b = route[i + 1];
        set.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      }
    });
    return set;
  }, [hasStarted, packetLog]);

  const isDropped = dropPhase === 'dropped';
  const isRetransmitting = dropPhase === 'retransmitting';

  const activeAccent = isDropped
    ? PROTOCOL_ACCENTS.ERROR
    : activePacket
    ? PROTOCOL_ACCENTS[activePacket.protocol]
    : PROTOCOL_ACCENTS[protocol.accent];

  // Sample traveling packet positions cleanly along angled & curved Bezier cables
  // with perpendicular upward offset (+26px) so packets never overlap cables or cable labels
  const travelData = useMemo(() => {
    if (activeRoute.length < 2) return null;

    const sampledPts: Pt[] = [];
    const segCount = activeRoute.length - 1;

    for (let s = 0; s < segCount; s++) {
      const fromPos = nodePositions.get(activeRoute[s]);
      const toPos = nodePositions.get(activeRoute[s + 1]);
      if (!fromPos || !toPos) continue;

      const pStart: Pt = { x: fromPos.cx, y: fromPos.cy };
      const pEnd: Pt = { x: toPos.cx, y: toPos.cy };
      const meta = cableLookup.get(`${activeRoute[s]}->${activeRoute[s + 1]}`) ?? {
        style: 'fiber',
        label: '',
        bend: 0,
      };
      const { ctrl } = getCableCurve(pStart, pEnd, meta.bend);

      const tStart = s === 0 ? 0.16 : 0.0;
      const tEnd = s === segCount - 1 ? 0.84 : 1.0;
      const steps = meta.bend !== 0 ? 5 : 2;

      for (let i = 0; i <= steps; i++) {
        // Avoid duplicating junction vertex between segments
        if (s > 0 && i === 0) continue;
        const t = tStart + ((tEnd - tStart) * i) / steps;
        const pt = evalQuad(pStart, ctrl, pEnd, t);
        const upN = evalQuadUpNormal(pStart, ctrl, pEnd, t);
        sampledPts.push({
          x: Math.round(pt.x + upN.x * 26),
          y: Math.round(pt.y + upN.y * 26),
        });
      }
    }

    if (sampledPts.length < 2) return null;

    const dists: number[] = [0];
    let totalDist = 0;
    for (let i = 1; i < sampledPts.length; i++) {
      totalDist += Math.hypot(
        sampledPts[i].x - sampledPts[i - 1].x,
        sampledPts[i].y - sampledPts[i - 1].y
      );
      dists.push(totalDist);
    }

    const halfDist = totalDist / 2;
    let midX = (sampledPts[0].x + sampledPts[sampledPts.length - 1].x) / 2;
    let midY = (sampledPts[0].y + sampledPts[sampledPts.length - 1].y) / 2;
    const halfPts: Pt[] = [sampledPts[0]];

    for (let i = 1; i < sampledPts.length; i++) {
      if (dists[i] >= halfDist) {
        const segLen = dists[i] - dists[i - 1];
        const t = segLen > 0 ? (halfDist - dists[i - 1]) / segLen : 0.5;
        midX = sampledPts[i - 1].x + (sampledPts[i].x - sampledPts[i - 1].x) * t;
        midY = sampledPts[i - 1].y + (sampledPts[i].y - sampledPts[i - 1].y) * t;
        halfPts.push({ x: midX, y: midY });
        break;
      } else {
        halfPts.push(sampledPts[i]);
      }
    }

    const fullTimes = dists.map((d) => (totalDist > 0 ? d / totalDist : 0));

    const halfDists: number[] = [0];
    let halfTotal = 0;
    for (let i = 1; i < halfPts.length; i++) {
      halfTotal += Math.hypot(
        halfPts[i].x - halfPts[i - 1].x,
        halfPts[i].y - halfPts[i - 1].y
      );
      halfDists.push(halfTotal);
    }
    const halfTimes = halfDists.map((d) => (halfTotal > 0 ? d / halfTotal : 0));

    return {
      full: {
        x: sampledPts.map((p) => p.x),
        y: sampledPts.map((p) => p.y),
        times: fullTimes,
      },
      half: {
        x: halfPts.map((p) => p.x),
        y: halfPts.map((p) => p.y),
        times: halfTimes,
      },
      midX,
      midY,
    };
  }, [activeRoute, nodePositions, cableLookup]);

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
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] text-[10.5px] font-mono text-slate-400 backdrop-blur-sm pointer-events-none select-none">
          Press <span className="text-sky-400 font-semibold">Play</span> or{' '}
          <span className="text-sky-400 font-semibold">Step</span> to discover the network path
        </div>
      )}

      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="w-full h-full max-h-[500px]"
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
          {/* 1. Directional TX/RX Packet Tracer Cables + Gliding Flow Chevrons + Port Badges */}
          <g>
            {protocol.links.map((link) => {
              const p1Node = nodePositions.get(link.from);
              const p2Node = nodePositions.get(link.to);
              if (!p1Node || !p2Node) return null;

              const isDiscovered = discoveredEdgeSet.has(`${link.from}->${link.to}`);
              if (!isDiscovered) return null;

              const edgeKey =
                link.from < link.to
                  ? `${link.from}|${link.to}`
                  : `${link.to}|${link.from}`;
              const activeDir = activeDirectedEdges.get(edgeKey);
              const isLinkActive = Boolean(activeDir);
              const isEstablished = !isLinkActive && establishedEdgeSet.has(edgeKey);

              const cable = classifyCable(p1Node.node, p2Node.node, protocol.id);

              const p1: Pt = { x: p1Node.cx, y: p1Node.cy };
              const p2: Pt = { x: p2Node.cx, y: p2Node.cy };
              const aNodeId = p1.x <= p2.x ? link.from : link.to;
              const { a, b, ctrl, len } = getCableCurve(p1, p2, cable.bend);

              // Curve always drawn a -> b (left-to-right); detect if active flow is forward (a->b) or reverse (b->a)
              const isForward = activeDir ? activeDir.from === aNodeId : true;
              const pathD = `M ${a.x} ${a.y} Q ${ctrl.x} ${ctrl.y} ${b.x} ${b.y}`;
              const directedPathD = isForward
                ? pathD
                : `M ${b.x} ${b.y} Q ${ctrl.x} ${ctrl.y} ${a.x} ${a.y}`;

              // Endpoint port LEDs along the exact curve outside each device icon
              const portT = Math.min(0.2, 44 / len);
              const portA = evalQuad(a, ctrl, b, portT);
              const portB = evalQuad(a, ctrl, b, 1 - portT);
              const upNA = evalQuadUpNormal(a, ctrl, b, portT);
              const upNB = evalQuadUpNormal(a, ctrl, b, 1 - portT);

              // Cable label on the opposite (downward) perpendicular side of the curve midpoint
              const midPt = evalQuad(a, ctrl, b, 0.5);
              const upN = evalQuadUpNormal(a, ctrl, b, 0.5);
              const labelX = midPt.x - upN.x * 19;
              const labelY = midPt.y - upN.y * 19;

              const statusSuffix = isLinkActive
                ? isForward
                  ? ' • OUT →'
                  : ' • ← IN'
                : isEstablished
                ? ' • LIVE'
                : '';
              const fullLabel = `${cable.label}${statusSuffix}`;
              const labelW = Math.max(82, fullLabel.length * 6.0 + (isEstablished ? 22 : 16));

              const coreColor =
                isLinkActive && faultMode === 'latency'
                  ? 'var(--accent-http)'
                  : isLinkActive
                  ? activeAccent.cssVar
                  : isEstablished
                  ? '#34D399'
                  : 'var(--svg-dash-idle)';

              const dashClass = isLinkActive
                ? isForward
                  ? 'animate-dash-flow'
                  : 'animate-dash-flow-reverse'
                : isEstablished
                ? 'animate-dash-ambient'
                : undefined;

              const portARole = isLinkActive ? (isForward ? 'TX' : 'RX') : null;
              const portBRole = isLinkActive ? (isForward ? 'RX' : 'TX') : null;

              const chevronDur = `${Math.max(0.55, 1.15 / speed).toFixed(2)}s`;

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
                    <motion.path
                      d={pathD}
                      fill="none"
                      initial={cameraMode === 'cinematic' ? { pathLength: 0 } : false}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.48, ease: 'easeOut' }}
                      stroke={
                        isLinkActive
                          ? activeAccent.color
                          : isEstablished
                          ? '#34D399'
                          : 'var(--svg-track-idle)'
                      }
                      strokeOpacity={isLinkActive ? 0.28 : isEstablished ? 0.14 : 0.95}
                      strokeWidth={cable.style === 'backbone' ? 7 : 5.5}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Secondary Inner Fiber Rail */}
                  {(cable.style === 'fiber' || cable.style === 'backbone') && (
                    <motion.path
                      d={pathD}
                      fill="none"
                      initial={cameraMode === 'cinematic' ? { pathLength: 0 } : false}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.48, ease: 'easeOut' }}
                      stroke="var(--bg-canvas)"
                      strokeOpacity="0.65"
                      strokeWidth="2.4"
                    />
                  )}

                  {/* Primary Signal Core (Direction-Aware Animated Flow or Ongoing Ambient Pulse) */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={coreColor}
                    strokeOpacity={isLinkActive ? 1 : isEstablished ? 0.52 : 0.85}
                    strokeWidth={isLinkActive ? 2.3 : isEstablished ? 1.7 : 1.5}
                    strokeDasharray={
                      cable.style === 'p2p'
                        ? '10 5 3 5'
                        : cable.style === 'udp'
                        ? '5 5'
                        : cable.style === 'lan'
                        ? isLinkActive || isEstablished
                          ? '8 5'
                          : 'none'
                        : '7 6'
                    }
                    className={dashClass}
                  />

                  {/* Gliding Directional Chevrons along Active Cable (TX -> RX) */}
                  {isLinkActive && !isDropped && (
                    <g>
                      {[0, 0.33, 0.66].map((phase, idx) => (
                        <path
                          key={idx}
                          d="M -4.5 -3.4 L 3 0 L -4.5 3.4"
                          fill="none"
                          stroke={coreColor}
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          filter="url(#packet-glow)"
                          opacity="0.95"
                        >
                          <animateMotion
                            dur={chevronDur}
                            begin={`${(phase * Math.max(0.55, 1.15 / speed)).toFixed(2)}s`}
                            repeatCount="indefinite"
                            rotate="auto"
                            path={directedPathD}
                          />
                        </path>
                      ))}
                    </g>
                  )}

                  {/* Port A & Port B Status LEDs + TX / RX Micro-Badges */}
                  {[
                    { pt: portA, up: upNA, role: portARole, key: 'A' },
                    { pt: portB, up: upNB, role: portBRole, key: 'B' },
                  ].map(({ pt, up, role, key }) => {
                    const isTx = role === 'TX';
                    const isRx = role === 'RX';
                    const portColor = isTx
                      ? activeAccent.cssVar
                      : isRx
                      ? '#34D399'
                      : isEstablished
                      ? '#34D399'
                      : 'var(--svg-dash-idle)';

                    return (
                      <g key={key}>
                        {/* Pulsing RX/TX outer ring */}
                        {(isTx || isRx) && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="7.5"
                            fill={portColor}
                            fillOpacity="0.2"
                            stroke={portColor}
                            strokeWidth="1"
                            className="animate-led-pulse"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isTx || isRx ? 4.2 : isEstablished ? 3.4 : 3}
                          fill="var(--bg-canvas)"
                          stroke={portColor}
                          strokeWidth="1.3"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isTx || isRx ? 2.2 : isEstablished ? 1.8 : 1.2}
                          fill={portColor}
                          className={isTx || isRx ? 'animate-led-pulse' : undefined}
                        />

                        {/* Crisp TX / RX Micro-Badge */}
                        {role && (
                          <g
                            transform={`translate(${pt.x + up.x * 13}, ${pt.y + up.y * 13})`}
                          >
                            <rect
                              x="-10"
                              y="-5.5"
                              width="20"
                              height="11"
                              rx="3"
                              fill="var(--svg-pill-bg)"
                              stroke={portColor}
                              strokeWidth="0.9"
                            />
                            <text
                              x="0"
                              y="2.7"
                              textAnchor="middle"
                              fill={portColor}
                              fontSize="7"
                              fontFamily="var(--font-mono)"
                              fontWeight="700"
                            >
                              {role}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Cable Description Pill with Live Directional / Ongoing Status */}
                  <g transform={`translate(${labelX}, ${labelY})`}>
                    <rect
                      x={-labelW / 2}
                      y="-9"
                      width={labelW}
                      height="18"
                      rx="4.5"
                      fill="var(--bg-canvas)"
                      fillOpacity="0.9"
                      stroke={
                        isLinkActive
                          ? coreColor
                          : isEstablished
                          ? '#34D399'
                          : 'var(--border-subtle)'
                      }
                      strokeOpacity={isLinkActive ? 0.7 : isEstablished ? 0.45 : 0.75}
                      strokeWidth={isLinkActive ? 1 : 0.75}
                    />
                    {isEstablished && (
                      <circle
                        cx={-labelW / 2 + 8}
                        cy="0"
                        r="2.4"
                        fill="#34D399"
                      />
                    )}
                    <text
                      x={isEstablished ? 4 : 0}
                      y="3"
                      textAnchor="middle"
                      fill={
                        isLinkActive
                          ? 'var(--svg-text-primary)'
                          : isEstablished
                          ? 'var(--svg-text-secondary)'
                          : 'var(--svg-text-muted)'
                      }
                      fontSize="8.8"
                      fontFamily="var(--font-mono)"
                      fontWeight={isLinkActive ? '700' : '500'}
                    >
                      {cable.label}
                      {isLinkActive && (
                        <tspan fill={coreColor}>
                          {isForward ? ' • OUT →' : ' • ← IN'}
                        </tspan>
                      )}
                      {isEstablished && (
                        <tspan fill="#34D399">{' • LIVE'}</tspan>
                      )}
                    </text>
                  </g>
                </motion.g>
              );
            })}
          </g>

          {/* High Latency Jitter Badge above Active Link */}
          {faultMode === 'latency' && showActivePacket && travelData && (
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

              const rightSide = useRightLabel(node);
              const ipPillW = Math.max(82, node.ip.length * 6.4 + 14);
              const nameW = node.label.length * 7.4;
              const badgeW = isEndpoint ? 34 : 0;
              const labelBlockW = Math.max(124, nameW + badgeW + 18, ipPillW + 16);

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

                    {/* Description Block: Right Side for DNS Stacked Column, Centered Under Icon Everywhere Else */}
                    {!rightSide ? (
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
