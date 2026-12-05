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
import { useI18n } from '../i18n/I18nContext';

interface NetworkTopologyProps {
  protocol: ProtocolDefinition;
  packetLog: FlatPacketEntry[];
  activePacket: PacketDefinition | null;
  currentGlobalPacketIndex: number;
  hasStarted: boolean;
  speed: PlaybackSpeed;
  faultMode: FaultMode;
  dropPhase: DropPhase;
  extraDelayMs?: number;
  onInspectActivePacket: () => void;
}

type CameraMode = 'cinematic' | 'full';

const VIEW_WIDTH = 1220;
const VIEW_HEIGHT = 480;
const ICON_SCALE = 2.02;
const LANE_OFFSET = 8; // ±8px perpendicular separation between Outgoing & Incoming lanes

interface CableMeta {
  label: string;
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
    return { label: 'P2P • ICE / SRTP', bend: 64 };
  }
  if (pair.includes('stun')) {
    return { label: 'STUN • UDP/19302', bend: 0 };
  }
  if (pair.includes('signal')) {
    return { label: 'WSS • Signaling', bend: -14 };
  }
  if (icons.includes('dns') || pair.includes('resolver')) {
    if (pair.includes('client')) {
      return { label: 'UDP/53 • Stub', bend: 0 };
    }
    return { label: 'UDP/53 • Anycast', bend: 0 };
  }
  if (icons.includes('client') && icons.includes('router')) {
    if (protocolId === 'quic') {
      return { label: 'Wi-Fi / 5G • UDP', bend: -12 };
    }
    return { label: 'LAN • 1Gbps Cat6', bend: 0 };
  }
  if (icons.includes('router') && icons.includes('internet')) {
    return { label: 'WAN • Fiber', bend: -14 };
  }
  if (icons.includes('internet') && icons.includes('server')) {
    return { label: '10GbE • Fiber', bend: -16 };
  }
  if (icons.includes('router') && icons.includes('server')) {
    return { label: 'WAN • 10GbE Fiber', bend: -14 };
  }
  return { label: 'WAN • Routed', bend: 0 };
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function getCableCurve(p1: Pt, p2: Pt, bend: number) {
  const a = p1.x <= p2.x ? p1 : p2;
  const b = p1.x <= p2.x ? p2 : p1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;

  const upNx = dy / len;
  const upNy = -dx / len;

  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;

  const ctrl: Pt = {
    x: midX - upNx * bend,
    y: midY - upNy * bend,
  };

  return { a, b, ctrl, upNx, upNy, len };
}

/**
 * Exact De Casteljau subdivision of quadratic Bezier (p0, ctrl, p1) onto [t0, t1]
 * so both parallel lanes clip cleanly outside each hardware icon's perimeter.
 */
function trimQuadBezier(p0: Pt, ctrl: Pt, p1: Pt, t0: number, t1: number) {
  // First split at t0 to get [t0, 1]
  const q0 = lerpPt(p0, ctrl, t0);
  const q1 = lerpPt(ctrl, p1, t0);
  const start = lerpPt(q0, q1, t0);
  const rightCtrl = q1;

  // Then split [t0, 1] at u = (t1 - t0) / (1 - t0)
  const u = (t1 - t0) / Math.max(0.001, 1 - t0);
  const r0 = lerpPt(start, rightCtrl, u);
  const r1 = lerpPt(rightCtrl, p1, u);
  const end = lerpPt(r0, r1, u);

  return { start, ctrl: r0, end };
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
  extraDelayMs = 0,
  onInspectActivePacket,
}: NetworkTopologyProps) {
  const { t } = useI18n();
  const [cameraMode, setCameraMode] = useState<CameraMode>('cinematic');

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

  // Progressive Discovery: discovered nodes & links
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

  const useRightLabel = (node: TopologyNode) =>
    protocol.id === 'dns' && (node.id === 'root' || node.id === 'tld' || node.id === 'auth');

  // Cinematic Dynamic Camera with generous safe-zone padding & true centering
  const cameraTransform = useMemo(() => {
    if (
      cameraMode === 'full' ||
      discoveredNodeIds.size >= protocol.nodes.length
    ) {
      return { x: 0, y: 0, scale: 1 };
    }

    if (discoveredNodeIds.size === 1) {
      const onlyId = Array.from(discoveredNodeIds)[0];
      const pos = nodePositions.get(onlyId);
      if (!pos) return { x: 0, y: 0, scale: 1 };
      const rightSide = useRightLabel(pos.node);
      const scale = 1.52;
      // Visual center of icon + under-icon 3-line description block
      const visualCenterX = rightSide ? pos.cx + 56 : pos.cx;
      const visualCenterY = rightSide ? pos.cy + 4 : pos.cy + 18;
      const x = Math.round(VIEW_WIDTH / 2 - visualCenterX * scale);
      const y = Math.round(VIEW_HEIGHT / 2 - visualCenterY * scale);
      return { x, y, scale };
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    discoveredNodeIds.forEach((id) => {
      const pos = nodePositions.get(id);
      if (!pos) return;
      const rightSide = useRightLabel(pos.node);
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

    const rawScale = Math.min(VIEW_WIDTH / boxW, VIEW_HEIGHT / boxH);
    const scale = Math.max(1, Math.min(1.42, rawScale));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const x = Math.round(VIEW_WIDTH / 2 - centerX * scale);
    const y = Math.round(VIEW_HEIGHT / 2 - centerY * scale);

    return { x, y, scale };
  }, [cameraMode, discoveredNodeIds, protocol.nodes.length, nodePositions, protocol.id]);

  const activeRoute = useMemo(() => {
    if (!activePacket) return [];
    return [activePacket.from, ...(activePacket.via ?? []), activePacket.to];
  }, [activePacket]);

  // Directed active edges so only the active lane (Outgoing OR Incoming) lights up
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

  const activeStrokeColor =
    faultMode === 'latency' ? 'var(--accent-http)' : activeAccent.cssVar;

  // Ride the traveling packet pill cleanly along the active lane's offset curve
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
        label: '',
        bend: 0,
      };
      const { ctrl } = getCableCurve(pStart, pEnd, meta.bend);

      // Outgoing (left->right) rides above the upper lane (+28px);
      // Incoming (right->left) rides cleanly below the lower lane (-26px)
      const isLeftToRight = pStart.x <= pEnd.x;
      const pillPerpOffset = isLeftToRight ? LANE_OFFSET + 20 : -(LANE_OFFSET + 20);

      const tStart = s === 0 ? 0.17 : 0.0;
      const tEnd = s === segCount - 1 ? 0.83 : 1.0;
      const steps = meta.bend !== 0 ? 5 : 2;

      for (let i = 0; i <= steps; i++) {
        if (s > 0 && i === 0) continue;
        const t = tStart + ((tEnd - tStart) * i) / steps;
        const pt = evalQuad(pStart, ctrl, pEnd, t);
        const upN = evalQuadUpNormal(pStart, ctrl, pEnd, t);
        sampledPts.push({
          x: Math.round(pt.x + upN.x * pillPerpOffset),
          y: Math.round(pt.y + upN.y * pillPerpOffset),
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
  const conditionMultiplier = 1 + Math.min(1.8, extraDelayMs / 220);
  const animDuration = isDropped
    ? Math.max(0.45, (0.72 * conditionMultiplier) / speed)
    : Math.max(0.55, (1.25 * latencyMultiplier * conditionMultiplier) / speed);

  const activeKeyframes = isDropped ? travelData?.half : travelData?.full;
  const showActivePacket =
    Boolean(activePacket && activeKeyframes) &&
    (cameraMode === 'full' || hasStarted);

  return (
    <div
      dir="ltr"
      className="flex-1 min-h-0 w-full relative flex items-center justify-center px-2 sm:px-3 pb-2 overflow-hidden"
    >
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
          <span>{t('camCinematic')}</span>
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
          <span>{t('camFullMap')}</span>
        </button>
      </div>

      {/* Subtle standby hint when zoomed in on starting node */}
      {cameraMode === 'cinematic' && !hasStarted && (
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] text-[10.5px] font-mono text-slate-400 backdrop-blur-sm pointer-events-none select-none whitespace-nowrap">
          {t('discoverHint')}
        </div>
      )}

      <svg
        direction="ltr"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        className="w-full h-full"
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

          {/* Crisp Architectural Arrowhead Markers */}
          <marker
            id="lane-arrow-idle"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto"
          >
            <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="var(--svg-dash-idle)" fillOpacity="0.6" />
          </marker>
          <marker
            id="lane-arrow-established"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto"
          >
            <path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="#34D399" fillOpacity="0.65" />
          </marker>
          <marker
            id="lane-arrow-active"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="7.5"
            markerHeight="7.5"
            orient="auto"
          >
            <path d="M 0.8 1.2 L 9.2 5 L 0.8 8.8 z" fill={activeStrokeColor} />
          </marker>
        </defs>

        {/* Cinematic Auto-Camera World Group (view-box origin guarantees exact SVG coordinate centering) */}
        <motion.g
          style={{ transformOrigin: '0px 0px', transformBox: 'view-box' }}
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
          {/* 1. Dual Parallel Directional Dashed Lanes (Outgoing A->B + Incoming B->A) */}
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

              // Trim cleanly outside both device icons (~52px radius) so arrows never poke into hardware
              const trimT = Math.min(0.24, 52 / len);
              const trimmed = trimQuadBezier(a, ctrl, b, trimT, 1 - trimT);

              // Compute perpendicular normals for smooth parallel offset lanes (+8px / -8px)
              const nStart = evalQuadUpNormal(trimmed.start, trimmed.ctrl, trimmed.end, 0);
              const nMid = evalQuadUpNormal(trimmed.start, trimmed.ctrl, trimmed.end, 0.5);
              const nEnd = evalQuadUpNormal(trimmed.start, trimmed.ctrl, trimmed.end, 1);

              // Lane 1 (Outgoing: a -> b, offset +LANE_OFFSET)
              const outS: Pt = {
                x: trimmed.start.x + nStart.x * LANE_OFFSET,
                y: trimmed.start.y + nStart.y * LANE_OFFSET,
              };
              const outC: Pt = {
                x: trimmed.ctrl.x + nMid.x * LANE_OFFSET,
                y: trimmed.ctrl.y + nMid.y * LANE_OFFSET,
              };
              const outE: Pt = {
                x: trimmed.end.x + nEnd.x * LANE_OFFSET,
                y: trimmed.end.y + nEnd.y * LANE_OFFSET,
              };
              const outPathD = `M ${outS.x} ${outS.y} Q ${outC.x} ${outC.y} ${outE.x} ${outE.y}`;

              // Lane 2 (Incoming: b -> a, offset -LANE_OFFSET, drawn in reverse so markerEnd & dash-flow point b -> a)
              const inS: Pt = {
                x: trimmed.end.x - nEnd.x * LANE_OFFSET,
                y: trimmed.end.y - nEnd.y * LANE_OFFSET,
              };
              const inC: Pt = {
                x: trimmed.ctrl.x - nMid.x * LANE_OFFSET,
                y: trimmed.ctrl.y - nMid.y * LANE_OFFSET,
              };
              const inE: Pt = {
                x: trimmed.start.x - nStart.x * LANE_OFFSET,
                y: trimmed.start.y - nStart.y * LANE_OFFSET,
              };
              const inPathD = `M ${inS.x} ${inS.y} Q ${inC.x} ${inC.y} ${inE.x} ${inE.y}`;

              const isOutActive = Boolean(activeDir && activeDir.from === aNodeId);
              const isInActive = Boolean(activeDir && activeDir.from !== aNodeId);

              const idleColor = isEstablished ? '#34D399' : 'var(--svg-dash-idle)';
              const idleMarker = isEstablished
                ? 'url(#lane-arrow-established)'
                : 'url(#lane-arrow-idle)';

              return (
                <motion.g
                  key={`${protocol.id}-${link.from}-${link.to}`}
                  initial={cameraMode === 'cinematic' ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.36, ease: 'easeOut' }}
                >
                  <title>{cable.label}</title>

                  {/* Outgoing Lane (a -> b) */}
                  {isOutActive && (
                    <path
                      d={outPathD}
                      fill="none"
                      stroke={activeStrokeColor}
                      strokeOpacity="0.24"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      filter="url(#packet-glow)"
                    />
                  )}
                  <path
                    d={outPathD}
                    fill="none"
                    stroke={isOutActive ? activeStrokeColor : idleColor}
                    strokeOpacity={isOutActive ? 1 : isEstablished ? 0.42 : 0.38}
                    strokeWidth={isOutActive ? 2.2 : 1.4}
                    strokeDasharray="6 5"
                    markerEnd={isOutActive ? 'url(#lane-arrow-active)' : idleMarker}
                    className={
                      isOutActive
                        ? 'animate-dash-flow'
                        : isEstablished
                        ? 'animate-dash-ambient'
                        : undefined
                    }
                  />

                  {/* Incoming Lane (b -> a) */}
                  {isInActive && (
                    <path
                      d={inPathD}
                      fill="none"
                      stroke={activeStrokeColor}
                      strokeOpacity="0.24"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      filter="url(#packet-glow)"
                    />
                  )}
                  <path
                    d={inPathD}
                    fill="none"
                    stroke={isInActive ? activeStrokeColor : idleColor}
                    strokeOpacity={isInActive ? 1 : isEstablished ? 0.42 : 0.38}
                    strokeWidth={isInActive ? 2.2 : 1.4}
                    strokeDasharray="6 5"
                    markerEnd={isInActive ? 'url(#lane-arrow-active)' : idleMarker}
                    className={
                      isInActive
                        ? 'animate-dash-flow'
                        : isEstablished
                        ? 'animate-dash-ambient'
                        : undefined
                    }
                  />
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

                    {/* Description Block */}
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

          {/* 3. Animated Clickable Active Packet Pill (Rides along active lane) */}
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
