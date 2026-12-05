import type { PacketDefinition } from '../data/protocols';

export interface NetworkConditions {
  /** Base added round-trip latency in ms (0..500) */
  latencyMs: number;
  /** Per-packet timing variance in ms (0..150) */
  jitterMs: number;
  /** Probabilistic packet drop rate in % (0..40) */
  lossPct: number;
}

export interface NetworkPreset {
  id: 'ideal' | 'fiber' | '4g' | '3g' | 'satellite';
  label: string;
  conditions: NetworkConditions;
}

export const DEFAULT_NETWORK_CONDITIONS: NetworkConditions = {
  latencyMs: 0,
  jitterMs: 0,
  lossPct: 0,
};

export const NETWORK_PRESETS: NetworkPreset[] = [
  {
    id: 'ideal',
    label: 'Ideal',
    conditions: { latencyMs: 0, jitterMs: 0, lossPct: 0 },
  },
  {
    id: 'fiber',
    label: 'Fiber',
    conditions: { latencyMs: 12, jitterMs: 2, lossPct: 0 },
  },
  {
    id: '4g',
    label: '4G LTE',
    conditions: { latencyMs: 65, jitterMs: 18, lossPct: 1 },
  },
  {
    id: '3g',
    label: 'Flaky 3G',
    conditions: { latencyMs: 220, jitterMs: 65, lossPct: 10 },
  },
  {
    id: 'satellite',
    label: 'Satellite',
    conditions: { latencyMs: 450, jitterMs: 40, lossPct: 5 },
  },
];

export function clampNetworkConditions(
  patch: Partial<NetworkConditions>
): NetworkConditions {
  const latencyMs = Math.max(
    0,
    Math.min(500, Math.round(Number(patch.latencyMs ?? 0) || 0))
  );
  const jitterMs = Math.max(
    0,
    Math.min(150, Math.round(Number(patch.jitterMs ?? 0) || 0))
  );
  const lossPct = Math.max(
    0,
    Math.min(40, Math.round(Number(patch.lossPct ?? 0) || 0))
  );
  return { latencyMs, jitterMs, lossPct };
}

export function isIdealConditions(c: NetworkConditions): boolean {
  return c.latencyMs === 0 && c.jitterMs === 0 && c.lossPct === 0;
}

export function matchNetworkPreset(
  c: NetworkConditions
): NetworkPreset | null {
  return (
    NETWORK_PRESETS.find(
      (p) =>
        p.conditions.latencyMs === c.latencyMs &&
        p.conditions.jitterMs === c.jitterMs &&
        p.conditions.lossPct === c.lossPct
    ) ?? null
  );
}

/**
 * Reliable transports (TCP, TLS, HTTP/HTTPS, QUIC, WebSocket, SSH) perform
 * automatic retransmission on packet loss, whereas raw UDP/ICMP/ARP drop silently.
 */
export function isReliablePacket(packet: PacketDefinition): boolean {
  if (packet.headers.l4.protocol === 'TCP') return true;
  if (
    packet.protocol === 'QUIC' ||
    packet.protocol === 'TLS' ||
    packet.protocol === 'HTTP' ||
    packet.protocol === 'WS' ||
    packet.protocol === 'SSH' ||
    packet.protocol === 'RESPONSE'
  ) {
    return true;
  }
  return false;
}

/**
 * Computes a stable, deterministic per-packet jittered hop delay (ms)
 * so timestamps stay consistent across re-renders while showing realistic variance.
 */
export function computePacketJitterDelayMs(
  conditions: NetworkConditions,
  packetIndex: number
): number {
  if (conditions.latencyMs === 0 && conditions.jitterMs === 0) return 0;
  // Deterministic pseudo-random factor in [0, 1] per packet index
  const hash = Math.sin((packetIndex + 1) * 12.9898) * 43758.5453;
  const frac = hash - Math.floor(hash);
  const oneWayBase = Math.round(conditions.latencyMs * 0.5);
  const jitterDelta = Math.round((frac * 2 - 0.35) * conditions.jitterMs);
  return Math.max(0, oneWayBase + jitterDelta);
}
