export type ProtocolCategory = 'CORE' | 'APPLICATION' | 'SECURITY';

export type PacketProtocol =
  | 'DNS'
  | 'TCP'
  | 'TLS'
  | 'HTTP'
  | 'RESPONSE'
  | 'WS'
  | 'QUIC'
  | 'WEBRTC'
  | 'SSH'
  | 'ERROR';

export type NodeIconType =
  | 'client'
  | 'router'
  | 'internet'
  | 'dns'
  | 'server';

export interface TopologyNode {
  id: string;
  label: string;
  sublabel?: string;
  ip: string;
  mac?: string;
  icon: NodeIconType;
  /** Normalized horizontal coordinate (0..1) */
  x: number;
  /** Normalized vertical coordinate (0..1) */
  y: number;
}

export interface TopologyLink {
  from: string;
  to: string;
}

export interface PacketHeaders {
  l2: {
    srcMac: string;
    dstMac: string;
    etherType: string;
  };
  l3: {
    version: 'IPv4' | 'IPv6' | 'L2';
    srcIp: string;
    dstIp: string;
    ttl: number;
    protocol: string;
  };
  l4: {
    protocol: 'TCP' | 'UDP' | 'ICMP' | 'ICMPv6' | 'IGMP' | 'ARP' | 'PPPoE';
    srcPort: number;
    dstPort: number;
    flags?: string;
    seq?: number;
    ack?: number;
    window?: number;
    length?: number;
  };
  l7: {
    protocol: string;
    summary: string;
    fields: Record<string, string>;
  };
}

export interface PacketDefinition {
  id: string;
  from: string;
  to: string;
  /** Optional intermediate hops so the packet follows the exact topology links */
  via?: string[];
  protocol: PacketProtocol;
  label: string;
  info: string;
  sizeBytes: number;
  timeOffsetMs: number;
  headers: PacketHeaders;
  payload: string;
}

export interface StepBadge {
  text: string;
  tone: 'emerald' | 'violet' | 'amber' | 'red';
}

export interface ProtocolStep {
  id: string;
  title: string;
  description: string;
  metadata: Record<string, string>;
  badge?: StepBadge;
  packets: PacketDefinition[];
}

export interface ProtocolDefinition {
  id: string;
  name: string;
  shortName: string;
  category: ProtocolCategory;
  osiLayer: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  summary: string;
  accent: PacketProtocol;
  nodes: TopologyNode[];
  links: TopologyLink[];
  steps: ProtocolStep[];
}

export const PROTOCOL_ACCENTS: Record<
  PacketProtocol,
  {
    color: string;
    cssVar: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    glow: string;
  }
> = {
  DNS: {
    color: '#38BDF8',
    cssVar: 'var(--accent-dns)',
    bgClass: 'bg-sky-400/15',
    textClass: 'text-sky-400',
    borderClass: 'border-sky-400/40',
    glow: '0 0 18px rgba(56, 189, 248, 0.45)',
  },
  TCP: {
    color: '#34D399',
    cssVar: 'var(--accent-tcp)',
    bgClass: 'bg-emerald-400/15',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-400/40',
    glow: '0 0 18px rgba(52, 211, 153, 0.45)',
  },
  TLS: {
    color: '#A78BFA',
    cssVar: 'var(--accent-tls)',
    bgClass: 'bg-violet-400/15',
    textClass: 'text-violet-400',
    borderClass: 'border-violet-400/40',
    glow: '0 0 18px rgba(167, 139, 250, 0.45)',
  },
  HTTP: {
    color: '#FBBF24',
    cssVar: 'var(--accent-http)',
    bgClass: 'bg-amber-400/15',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-400/40',
    glow: '0 0 18px rgba(251, 191, 36, 0.45)',
  },
  RESPONSE: {
    color: '#F472B6',
    cssVar: 'var(--accent-response)',
    bgClass: 'bg-pink-400/15',
    textClass: 'text-pink-400',
    borderClass: 'border-pink-400/40',
    glow: '0 0 18px rgba(244, 114, 182, 0.45)',
  },
  WS: {
    color: '#2DD4BF',
    cssVar: 'var(--accent-ws)',
    bgClass: 'bg-teal-400/15',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-400/40',
    glow: '0 0 18px rgba(45, 212, 191, 0.45)',
  },
  QUIC: {
    color: '#FB923C',
    cssVar: 'var(--accent-quic)',
    bgClass: 'bg-orange-400/15',
    textClass: 'text-orange-400',
    borderClass: 'border-orange-400/40',
    glow: '0 0 18px rgba(251, 146, 60, 0.45)',
  },
  WEBRTC: {
    color: '#818CF8',
    cssVar: 'var(--accent-webrtc)',
    bgClass: 'bg-indigo-400/15',
    textClass: 'text-indigo-300',
    borderClass: 'border-indigo-400/40',
    glow: '0 0 18px rgba(129, 140, 248, 0.45)',
  },
  SSH: {
    color: '#A3E635',
    cssVar: 'var(--accent-ssh)',
    bgClass: 'bg-lime-400/15',
    textClass: 'text-lime-300',
    borderClass: 'border-lime-400/40',
    glow: '0 0 18px rgba(163, 230, 53, 0.45)',
  },
  ERROR: {
    color: '#F87171',
    cssVar: 'var(--accent-error)',
    bgClass: 'bg-red-500/15',
    textClass: 'text-red-400',
    borderClass: 'border-red-400/50',
    glow: '0 0 18px rgba(248, 113, 113, 0.5)',
  },
};

export const OSI_LAYERS = [
  { layer: 1, name: 'Physical', short: 'L1' },
  { layer: 2, name: 'Data Link', short: 'L2' },
  { layer: 3, name: 'Network', short: 'L3' },
  { layer: 4, name: 'Transport', short: 'L4' },
  { layer: 5, name: 'Session', short: 'L5' },
  { layer: 6, name: 'Presentation', short: 'L6' },
  { layer: 7, name: 'Application', short: 'L7' },
] as const;

export const MAC = {
  client: 'a4:83:e7:2c:91:0b',
  router: '00:1b:44:11:3a:b7',
  internet: '6c:99:89:40:1f:e2',
  dns: '08:00:27:88:88:01',
  server: '52:54:00:9b:4e:c1',
  root: '00:50:56:a1:00:04',
  tld: '00:50:56:b2:06:30',
  auth: '00:50:56:c3:87:53',
  switchL2: '00:1e:49:77:aa:01',
  isp: '74:8e:f8:21:c0:09',
  broadcast: 'ff:ff:ff:ff:ff:ff',
  multicast: '01:00:5e:7f:01:01',
} as const;
