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
    version: 'IPv4';
    srcIp: string;
    dstIp: string;
    ttl: number;
    protocol: string;
  };
  l4: {
    protocol: 'TCP' | 'UDP';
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

const MAC = {
  client: 'a4:83:e7:2c:91:0b',
  router: '00:1b:44:11:3a:b7',
  internet: '6c:99:89:40:1f:e2',
  dns: '08:00:27:88:88:01',
  server: '52:54:00:9b:4e:c1',
  root: '00:50:56:a1:00:04',
  tld: '00:50:56:b2:06:30',
  auth: '00:50:56:c3:87:53',
} as const;

export const PROTOCOLS: ProtocolDefinition[] = [
  // 1. HTTP
  {
    id: 'http',
    name: 'HTTP',
    shortName: 'HTTP/1.1',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'HTTP',
    summary:
      'Plaintext request-response lifecycle from URL entry through DNS lookup, TCP 3-way handshake, and HTML delivery.',
    nodes: [
      {
        id: 'client',
        label: 'Client',
        sublabel: 'Browser',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.12,
        y: 0.72,
      },
      {
        id: 'router',
        label: 'Router',
        sublabel: 'NAT Gateway',
        ip: '192.168.1.1',
        mac: MAC.router,
        icon: 'router',
        x: 0.34,
        y: 0.56,
      },
      {
        id: 'internet',
        label: 'Internet',
        sublabel: 'ISP Backbone',
        ip: 'AS13335',
        mac: MAC.internet,
        icon: 'internet',
        x: 0.56,
        y: 0.44,
      },
      {
        id: 'dns',
        label: 'DNS Resolver',
        sublabel: 'Recursive',
        ip: '8.8.8.8',
        mac: MAC.dns,
        icon: 'dns',
        x: 0.72,
        y: 0.2,
      },
      {
        id: 'server',
        label: 'Web Server',
        sublabel: 'example.com',
        ip: '93.184.216.34',
        mac: MAC.server,
        icon: 'server',
        x: 0.84,
        y: 0.68,
      },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'internet' },
      { from: 'internet', to: 'dns' },
      { from: 'internet', to: 'server' },
    ],
    steps: [
      {
        id: 'http-client-request',
        title: 'Client Request Initiated',
        description:
          'You enter http://example.com/ in the browser. Before sending an HTTP request, the browser parses the URL, checks its local host cache for the IP address, and prepares an outbound lookup through the local gateway.',
        metadata: {
          URL: 'http://example.com/',
          SCHEME: 'HTTP (cleartext)',
          TARGET_PORT: 'TCP / 80',
          CACHE_STATUS: 'MISS (local resolver)',
        },
        packets: [
          {
            id: 'http-p1',
            from: 'client',
            to: 'router',
            protocol: 'DNS',
            label: 'LOOKUP example.com',
            info: 'Local stub resolver dispatches query for example.com to gateway',
            sizeBytes: 64,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '192.168.1.1', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 54912, dstPort: 53, length: 36 },
              l7: {
                protocol: 'DNS Query',
                summary: 'Standard query A example.com',
                fields: { TX_ID: '0x4a2f', FLAGS: '0x0100 (RD=1)', QUESTION: 'example.com IN A' },
              },
            },
            payload: 'DNS-QUERY tx=0x4a2f qname=example.com qtype=A qclass=IN rd=1',
          },
        ],
      },
      {
        id: 'http-dns-resolution',
        title: 'DNS Resolution',
        description:
          'The router forwards the UDP DNS query over the ISP backbone to the recursive DNS resolver (8.8.8.8). The resolver returns the IPv4 A record (93.184.216.34) so the client knows where to open a socket.',
        metadata: {
          TRANSPORT: 'UDP, port 53',
          RECORD_TYPE: 'A (IPv4 Address)',
          RESOLVER: '8.8.8.8',
          RESOLVED_IP: '93.184.216.34',
        },
        packets: [
          {
            id: 'http-p2',
            from: 'router',
            to: 'dns',
            via: ['internet'],
            protocol: 'DNS',
            label: 'DNS A? example.com',
            info: 'Standard query 0x4a2f A example.com',
            sizeBytes: 72,
            timeOffsetMs: 6,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.14', dstIp: '8.8.8.8', ttl: 63, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 54912, dstPort: 53, length: 44 },
              l7: {
                protocol: 'DNS Query',
                summary: 'Recursive lookup for example.com',
                fields: { TX_ID: '0x4a2f', QNAME: 'example.com', QTYPE: 'A (1)' },
              },
            },
            payload: 'DNS-QUERY id=0x4a2f flags=0x0100 qdcount=1 qname=example.com.',
          },
          {
            id: 'http-p3',
            from: 'dns',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'DNS',
            label: 'A 93.184.216.34',
            info: 'Standard query response 0x4a2f A 93.184.216.34 TTL=3600',
            sizeBytes: 88,
            timeOffsetMs: 24,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '8.8.8.8', dstIp: '192.168.1.42', ttl: 57, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 53, dstPort: 54912, length: 60 },
              l7: {
                protocol: 'DNS Response',
                summary: 'A 93.184.216.34 (TTL 3600s)',
                fields: { TX_ID: '0x4a2f', RCODE: 'NOERROR (0)', ANSWER: '93.184.216.34', TTL: '3600s' },
              },
            },
            payload: 'DNS-RESP id=0x4a2f rcode=NOERROR ans=example.com. 3600 IN A 93.184.216.34',
          },
        ],
      },
      {
        id: 'http-tcp-handshake',
        title: 'TCP 3-Way Handshake',
        description:
          'With the server IP in hand, the client establishes a reliable TCP connection on port 80. SYN, SYN-ACK, and ACK synchronize sequence numbers and negotiate window sizes before any application bytes move.',
        metadata: {
          TRANSPORT: 'TCP, port 80',
          HANDSHAKE: 'SYN → SYN-ACK → ACK',
          MSS: '1460 bytes',
          RTT: '32 ms',
        },
        packets: [
          {
            id: 'http-p4',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'TCP',
            label: 'SYN seq=0',
            info: '51422 → 80 [SYN] Seq=0 Win=65535 Len=0 MSS=1460',
            sizeBytes: 74,
            timeOffsetMs: 28,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.34', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 51422, dstPort: 80, flags: 'SYN', seq: 0, window: 65535 },
              l7: {
                protocol: 'TCP Control',
                summary: 'Connection initiation (no L7 payload)',
                fields: { MSS: '1460', SACK_PERM: 'true', WSCALE: '6 (x64)' },
              },
            },
            payload: '[TCP SYN] sport=51422 dport=80 seq=0 mss=1460 sackOK wscale=6',
          },
          {
            id: 'http-p5',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'TCP',
            label: 'SYN-ACK seq=0 ack=1',
            info: '80 → 51422 [SYN, ACK] Seq=0 Ack=1 Win=65160 Len=0',
            sizeBytes: 74,
            timeOffsetMs: 60,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '93.184.216.34', dstIp: '192.168.1.42', ttl: 54, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 80, dstPort: 51422, flags: 'SYN, ACK', seq: 0, ack: 1, window: 65160 },
              l7: {
                protocol: 'TCP Control',
                summary: 'Server acknowledges SYN and sends ISN',
                fields: { MSS: '1460', SACK_PERM: 'true', WSCALE: '7 (x128)' },
              },
            },
            payload: '[TCP SYN,ACK] sport=80 dport=51422 seq=0 ack=1 mss=1460 win=65160',
          },
          {
            id: 'http-p6',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'TCP',
            label: 'ACK ack=1',
            info: '51422 → 80 [ACK] Seq=1 Ack=1 Win=65535 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 63,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.34', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 51422, dstPort: 80, flags: 'ACK', seq: 1, ack: 1, window: 65535 },
              l7: {
                protocol: 'TCP Control',
                summary: '3-way handshake complete — ESTABLISHED',
                fields: { STATE: 'ESTABLISHED', PAYLOAD_LEN: '0 bytes' },
              },
            },
            payload: '[TCP ACK] sport=51422 dport=80 seq=1 ack=1 state=ESTABLISHED',
          },
        ],
      },
      {
        id: 'http-exchange',
        title: 'HTTP GET / 200 OK Exchange',
        description:
          'The browser sends a plaintext HTTP/1.1 GET request over the established TCP stream. The web server locates the document and replies with status 200 OK, response headers, and the HTML payload.',
        metadata: {
          METHOD: 'GET / HTTP/1.1',
          HOST: 'example.com',
          STATUS: '200 OK',
          CONTENT_TYPE: 'text/html; charset=UTF-8',
        },
        packets: [
          {
            id: 'http-p7',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'HTTP',
            label: 'GET / HTTP/1.1',
            info: 'GET / HTTP/1.1 (Host: example.com, User-Agent: SynAck)',
            sizeBytes: 412,
            timeOffsetMs: 66,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.34', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 51422, dstPort: 80, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: {
                protocol: 'HTTP/1.1 Request',
                summary: 'GET / HTTP/1.1',
                fields: {
                  Host: 'example.com',
                  Accept: 'text/html,application/xhtml+xml',
                  Connection: 'keep-alive',
                },
              },
            },
            payload: 'GET / HTTP/1.1\r\nHost: example.com\r\nUser-Agent: SynAck/1.0\r\nAccept: text/html\r\nConnection: keep-alive\r\n\r\n',
          },
          {
            id: 'http-p8',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'RESPONSE',
            label: '200 OK (HTML)',
            info: 'HTTP/1.1 200 OK (text/html, 1256 bytes)',
            sizeBytes: 1384,
            timeOffsetMs: 102,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '93.184.216.34', dstIp: '192.168.1.42', ttl: 54, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 80, dstPort: 51422, flags: 'PSH, ACK', seq: 1, ack: 413, window: 65160 },
              l7: {
                protocol: 'HTTP/1.1 Response',
                summary: '200 OK — text/html',
                fields: {
                  Status: '200 OK',
                  'Content-Type': 'text/html; charset=UTF-8',
                  'Content-Length': '1256',
                },
              },
            },
            payload: 'HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: 1256\r\n\r\n<!doctype html><html><title>Example Domain</title><body><h1>Example</h1></body></html>',
          },
        ],
      },
      {
        id: 'http-page-rendering',
        title: 'Page Rendering & TCP ACK',
        description:
          'The client acknowledges receipt of the HTML payload and streams it into the browser parser to construct the DOM, layout tree, and painted pixels on screen.',
        metadata: {
          DOM_STATE: 'DOMContentLoaded',
          CONNECTION: 'keep-alive',
          TOTAL_TIME: '112 ms',
          ENCRYPTION: 'None (plaintext)',
        },
        packets: [
          {
            id: 'http-p9',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'TCP',
            label: 'ACK ack=1385',
            info: '51422 → 80 [ACK] Seq=413 Ack=1385 Win=65535 (Transfer complete)',
            sizeBytes: 66,
            timeOffsetMs: 112,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.34', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 51422, dstPort: 80, flags: 'ACK', seq: 413, ack: 1385, window: 65535 },
              l7: {
                protocol: 'TCP Control',
                summary: 'Payload acknowledged — DOM render triggered',
                fields: { BYTES_ACKED: '1384', SOCKET: 'keep-alive' },
              },
            },
            payload: '[TCP ACK] sport=51422 dport=80 seq=413 ack=1385 (DOMContentLoaded)',
          },
        ],
      },
    ],
  },

  // 2. HTTPS (TLS 1.3)
  {
    id: 'https',
    name: 'HTTPS (TLS 1.3)',
    shortName: 'HTTPS / TLS 1.3',
    category: 'SECURITY',
    osiLayer: 6,
    accent: 'TLS',
    summary:
      'Encrypted web transport adding a 1-RTT TLS 1.3 handshake with ephemeral ECDHE key exchange before HTTP traffic.',
    nodes: [
      {
        id: 'client',
        label: 'Client',
        sublabel: 'Browser',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.12,
        y: 0.72,
      },
      {
        id: 'router',
        label: 'Router',
        sublabel: 'NAT Gateway',
        ip: '192.168.1.1',
        mac: MAC.router,
        icon: 'router',
        x: 0.34,
        y: 0.56,
      },
      {
        id: 'internet',
        label: 'Internet',
        sublabel: 'ISP Backbone',
        ip: 'AS13335',
        mac: MAC.internet,
        icon: 'internet',
        x: 0.56,
        y: 0.44,
      },
      {
        id: 'dns',
        label: 'DNS Resolver',
        sublabel: 'DoH / Recursive',
        ip: '1.1.1.1',
        mac: MAC.dns,
        icon: 'dns',
        x: 0.72,
        y: 0.2,
      },
      {
        id: 'server',
        label: 'Web Server',
        sublabel: 'secure.example.com',
        ip: '104.21.48.19',
        mac: MAC.server,
        icon: 'server',
        x: 0.84,
        y: 0.68,
      },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'internet' },
      { from: 'internet', to: 'dns' },
      { from: 'internet', to: 'server' },
    ],
    steps: [
      {
        id: 'https-dns',
        title: 'DNS Resolution',
        description:
          'The browser resolves secure.example.com via the recursive resolver (1.1.1.1) to obtain the destination edge server IP address before initiating a secure socket on port 443.',
        metadata: {
          TRANSPORT: 'UDP, port 53',
          RESOLVER: '1.1.1.1',
          QUERY: 'A secure.example.com',
          RESOLVED_IP: '104.21.48.19',
        },
        packets: [
          {
            id: 'https-p1',
            from: 'client',
            to: 'dns',
            via: ['router', 'internet'],
            protocol: 'DNS',
            label: 'DNS A? secure',
            info: 'Standard query 0x9c11 A secure.example.com',
            sizeBytes: 79,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '1.1.1.1', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 56102, dstPort: 53, length: 51 },
              l7: {
                protocol: 'DNS Query',
                summary: 'A secure.example.com',
                fields: { TX_ID: '0x9c11', QNAME: 'secure.example.com', QTYPE: 'A' },
              },
            },
            payload: 'DNS-QUERY id=0x9c11 qname=secure.example.com. qtype=A rd=1',
          },
          {
            id: 'https-p2',
            from: 'dns',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'DNS',
            label: 'A 104.21.48.19',
            info: 'Standard query response 0x9c11 A 104.21.48.19 TTL=300',
            sizeBytes: 95,
            timeOffsetMs: 18,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '1.1.1.1', dstIp: '192.168.1.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 53, dstPort: 56102, length: 67 },
              l7: {
                protocol: 'DNS Response',
                summary: 'A 104.21.48.19',
                fields: { TX_ID: '0x9c11', ANSWER: '104.21.48.19', TTL: '300s' },
              },
            },
            payload: 'DNS-RESP id=0x9c11 ans=secure.example.com. 300 IN A 104.21.48.19',
          },
        ],
      },
      {
        id: 'https-tcp',
        title: 'TCP 3-Way Handshake',
        description:
          'Before TLS can negotiate encryption keys, the client and server complete a standard TCP 3-way handshake on port 443 to create a reliable bidirectional byte stream.',
        metadata: {
          TRANSPORT: 'TCP, port 443',
          HANDSHAKE: 'SYN → SYN-ACK → ACK',
          RTT: '26 ms',
          STATE: 'ESTABLISHED',
        },
        packets: [
          {
            id: 'https-p3',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'TCP',
            label: 'SYN seq=0',
            info: '58210 → 443 [SYN] Seq=0 Win=65535 Len=0 MSS=1460',
            sizeBytes: 74,
            timeOffsetMs: 22,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.21.48.19', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 58210, dstPort: 443, flags: 'SYN', seq: 0, window: 65535 },
              l7: { protocol: 'TCP Control', summary: 'Open TLS transport socket on :443', fields: { MSS: '1460' } },
            },
            payload: '[TCP SYN] sport=58210 dport=443 seq=0 mss=1460',
          },
          {
            id: 'https-p4',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'TCP',
            label: 'SYN-ACK seq=0 ack=1',
            info: '443 → 58210 [SYN, ACK] Seq=0 Ack=1 Win=65160 Len=0',
            sizeBytes: 74,
            timeOffsetMs: 48,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.21.48.19', dstIp: '192.168.1.42', ttl: 56, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 58210, flags: 'SYN, ACK', seq: 0, ack: 1, window: 65160 },
              l7: { protocol: 'TCP Control', summary: 'Server accepts TCP connection', fields: { MSS: '1460' } },
            },
            payload: '[TCP SYN,ACK] sport=443 dport=58210 seq=0 ack=1',
          },
          {
            id: 'https-p5',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'TCP',
            label: 'ACK ack=1',
            info: '58210 → 443 [ACK] Seq=1 Ack=1 Win=65535 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 50,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.21.48.19', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 58210, dstPort: 443, flags: 'ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'TCP Control', summary: 'TCP Established — Ready for TLS 1.3', fields: { STATE: 'ESTABLISHED' } },
            },
            payload: '[TCP ACK] sport=58210 dport=443 seq=1 ack=1',
          },
        ],
      },
      {
        id: 'https-tls-handshake',
        title: 'TLS 1.3 Key Exchange & Auth',
        description:
          'In just 1 RTT, the client sends ClientHello with an X25519 key share and supported cipher suites. The server replies with ServerHello, its X.509 certificate, CertificateVerify signature, and Finished MAC. Both sides derive identical session keys.',
        metadata: {
          PROTOCOL: 'TLS 1.3 (RFC 8446)',
          CIPHER_SUITE: 'TLS_AES_256_GCM_SHA384',
          KEY_EXCHANGE: 'X25519 (ECDHE)',
          ALPN: 'h2, http/1.1',
        },
        packets: [
          {
            id: 'https-p6',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'TLS',
            label: 'ClientHello (X25519)',
            info: 'TLSv1.3 ClientHello (SNI=secure.example.com, KeyShare=x25519)',
            sizeBytes: 517,
            timeOffsetMs: 54,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.21.48.19', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 58210, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: {
                protocol: 'TLSv1.3 Handshake',
                summary: 'ClientHello + X25519 Ephemeral Key Share',
                fields: {
                  SNI: 'secure.example.com',
                  KEY_SHARE: 'x25519 (32 bytes)',
                  CIPHERS: 'TLS_AES_256_GCM_SHA384',
                  ALPN: 'h2, http/1.1',
                },
              },
            },
            payload: 'TLS1.3 ClientHello sni=secure.example.com group=x25519 pub=9f4a81c2e3b0... alpn=h2',
          },
          {
            id: 'https-p7',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'TLS',
            label: 'ServerHello + Cert',
            info: 'TLSv1.3 ServerHello, EncryptedExtensions, Certificate, Finished',
            sizeBytes: 2840,
            timeOffsetMs: 84,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.21.48.19', dstIp: '192.168.1.42', ttl: 56, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 58210, flags: 'PSH, ACK', seq: 1, ack: 518, window: 65160 },
              l7: {
                protocol: 'TLSv1.3 Handshake',
                summary: 'ServerHello + X.509 Cert + Finished',
                fields: {
                  SELECTED_CIPHER: 'TLS_AES_256_GCM_SHA384',
                  CERT_ISSUER: 'Let\'s Encrypt E5',
                  VERIFY_SIG: 'ECDSA-P256-SHA256',
                },
              },
            },
            payload: 'TLS1.3 ServerHello key_share=x25519 [Encrypted: Ext, X.509 Cert, CertVerify, Finished]',
          },
          {
            id: 'https-p8',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'TLS',
            label: 'TLS Finished',
            info: 'TLSv1.3 ChangeCipherSpec, Finished (Session keys verified)',
            sizeBytes: 98,
            timeOffsetMs: 89,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.21.48.19', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 58210, dstPort: 443, flags: 'PSH, ACK', seq: 518, ack: 2841, window: 65535 },
              l7: {
                protocol: 'TLSv1.3 Handshake',
                summary: 'Client Finished MAC — Channel Encrypted',
                fields: { HMAC: 'SHA-384 (48 bytes)', SESSION_STATE: 'AEAD_ACTIVE' },
              },
            },
            payload: 'TLS1.3 Finished verify_data=4f8e1a90c7b2d10a... [AEAD Authenticated]',
          },
        ],
      },
      {
        id: 'https-encrypted-exchange',
        title: 'Encrypted HTTP Exchange',
        description:
          'All HTTP headers, cookies, and HTML payloads are now wrapped inside AEAD-encrypted TLS Application Data records. Routers and ISPs along the path see only authenticated ciphertext.',
        metadata: {
          RECORD_TYPE: 'Application Data (0x17)',
          INTEGRITY: 'AEAD GCM Auth Tag',
          FORWARD_SECRECY: 'Enabled (Ephemeral)',
          STATUS: '200 OK (Encrypted)',
        },
        packets: [
          {
            id: 'https-p9',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'HTTP',
            label: 'TLS AppData (GET /)',
            info: 'TLSv1.3 Application Data [Encrypted HTTP GET /]',
            sizeBytes: 468,
            timeOffsetMs: 92,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.21.48.19', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 58210, dstPort: 443, flags: 'PSH, ACK', seq: 616, ack: 2841, window: 65535 },
              l7: {
                protocol: 'TLS AppData (HTTP/2)',
                summary: 'Encrypted GET /secure.example.com',
                fields: { RECORD_TYPE: '0x17 (AppData)', CIPHER: 'AES-256-GCM', TAG_LEN: '16 bytes' },
              },
            },
            payload: '17 03 03 01 b8 [AEAD CIPHERTEXT: GET / HTTP/2 Host: secure.example.com]',
          },
          {
            id: 'https-p10',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'RESPONSE',
            label: 'TLS AppData (200 OK)',
            info: 'TLSv1.3 Application Data [Encrypted HTTP 200 OK, 1.4 KB]',
            sizeBytes: 1492,
            timeOffsetMs: 122,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.21.48.19', dstIp: '192.168.1.42', ttl: 56, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 58210, flags: 'PSH, ACK', seq: 2841, ack: 1084, window: 65160 },
              l7: {
                protocol: 'TLS AppData (HTTP/2)',
                summary: 'Encrypted 200 OK HTML Document',
                fields: { RECORD_TYPE: '0x17 (AppData)', STATUS: '200 OK (decrypted)', BYTES: '1492 B' },
              },
            },
            payload: '17 03 03 05 c4 [AEAD CIPHERTEXT: HTTP/2 200 OK Content-Type: text/html]',
          },
        ],
      },
    ],
  },

  // 3. DNS
  {
    id: 'dns',
    name: 'DNS',
    shortName: 'DNS Lookup',
    category: 'CORE',
    osiLayer: 7,
    accent: 'DNS',
    summary:
      'Hierarchical domain name resolution from local browser cache through recursive resolver, Root, TLD, and Authoritative nameservers.',
    nodes: [
      {
        id: 'client',
        label: 'Client',
        sublabel: 'Stub Resolver',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.12,
        y: 0.54,
      },
      {
        id: 'resolver',
        label: 'DNS Resolver',
        sublabel: 'Recursive ISP',
        ip: '8.8.8.8',
        mac: MAC.dns,
        icon: 'dns',
        x: 0.42,
        y: 0.54,
      },
      {
        id: 'root',
        label: 'Root Server',
        sublabel: 'a.root-servers.net',
        ip: '198.41.0.4',
        mac: MAC.root,
        icon: 'internet',
        x: 0.82,
        y: 0.2,
      },
      {
        id: 'tld',
        label: 'TLD Server',
        sublabel: '.com Registry',
        ip: '192.5.6.30',
        mac: MAC.tld,
        icon: 'router',
        x: 0.82,
        y: 0.54,
      },
      {
        id: 'auth',
        label: 'Auth Server',
        sublabel: 'ns1.example.com',
        ip: '199.43.135.53',
        mac: MAC.auth,
        icon: 'server',
        x: 0.82,
        y: 0.86,
      },
    ],
    links: [
      { from: 'client', to: 'resolver' },
      { from: 'resolver', to: 'root' },
      { from: 'resolver', to: 'tld' },
      { from: 'resolver', to: 'auth' },
    ],
    steps: [
      {
        id: 'dns-cache-check',
        title: 'Browser & OS Cache Check',
        description:
          'When resolving api.example.com, the browser first checks its internal DNS cache and the OS hosts table. Because no unexpired entry exists, the stub resolver prepares a recursive UDP query.',
        metadata: {
          DOMAIN: 'api.example.com',
          BROWSER_CACHE: 'MISS',
          OS_CACHE: 'MISS',
          TRANSPORT: 'UDP, port 53',
        },
        packets: [
          {
            id: 'dns-p1',
            from: 'client',
            to: 'resolver',
            protocol: 'DNS',
            label: 'QUERY A api.example.com',
            info: 'Standard query 0x7b04 A api.example.com (RD=1 Recursion Desired)',
            sizeBytes: 75,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '8.8.8.8', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 53118, dstPort: 53, length: 47 },
              l7: {
                protocol: 'DNS Query',
                summary: 'Recursive query for api.example.com',
                fields: { TX_ID: '0x7b04', RD: '1 (Desired)', QNAME: 'api.example.com' },
              },
            },
            payload: 'DNS-QUERY tx=0x7b04 rd=1 qname=api.example.com. qtype=A',
          },
        ],
      },
      {
        id: 'dns-root-lookup',
        title: 'Root Nameserver Referral',
        description:
          'The recursive resolver has a cache miss and asks one of the 13 Root nameserver clusters where to find .com. The Root server does not know the final IP, so it responds with a referral to the .com TLD nameservers.',
        metadata: {
          AUTHORITY: 'Root Zone (.)',
          TARGET: '198.41.0.4 (a.root-servers.net)',
          RESPONSE_TYPE: 'NS Referral (.com)',
          FLAGS: 'RD=0 (Iterative)',
        },
        packets: [
          {
            id: 'dns-p2',
            from: 'resolver',
            to: 'root',
            protocol: 'DNS',
            label: 'A? api.example.com',
            info: 'Iterative query to Root server for api.example.com',
            sizeBytes: 75,
            timeOffsetMs: 14,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.root, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '8.8.8.8', dstIp: '198.41.0.4', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 41209, dstPort: 53, length: 47 },
              l7: {
                protocol: 'DNS Iterative Query',
                summary: 'Ask Root zone for .com authority',
                fields: { RD: '0 (Iterative)', ZONE: 'Root (.)', QNAME: 'api.example.com' },
              },
            },
            payload: 'DNS-ITER tx=0x10a2 rd=0 target=a.root-servers.net qname=api.example.com.',
          },
          {
            id: 'dns-p3',
            from: 'root',
            to: 'resolver',
            protocol: 'RESPONSE',
            label: 'REFERRAL .com TLD',
            info: 'Referral NS a.gtld-servers.net (192.5.6.30)',
            sizeBytes: 148,
            timeOffsetMs: 36,
            headers: {
              l2: { srcMac: MAC.root, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.41.0.4', dstIp: '8.8.8.8', ttl: 55, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 53, dstPort: 41209, length: 120 },
              l7: {
                protocol: 'DNS Referral',
                summary: 'NS a.gtld-servers.net (Glue: 192.5.6.30)',
                fields: { AUTHORITY: 'com. IN NS a.gtld-servers.net', GLUE_A: '192.5.6.30' },
              },
            },
            payload: 'DNS-REFERRAL ns=a.gtld-servers.net. glue=192.5.6.30 ttl=172800',
          },
        ],
      },
      {
        id: 'dns-tld-auth',
        title: 'TLD & Authoritative Lookup',
        description:
          'The resolver queries the .com TLD server, which points it to ns1.example.com. Finally, the authoritative nameserver for example.com returns the definitive IPv4 A record for api.example.com.',
        metadata: {
          TLD_SERVER: '192.5.6.30 (.com)',
          AUTH_SERVER: '199.43.135.53 (ns1)',
          RECORD: 'A 93.184.216.34',
          TTL: '300 seconds',
        },
        packets: [
          {
            id: 'dns-p4',
            from: 'resolver',
            to: 'tld',
            protocol: 'DNS',
            label: 'A? api.example.com',
            info: 'Iterative query to .com TLD server for api.example.com',
            sizeBytes: 75,
            timeOffsetMs: 40,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.tld, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '8.8.8.8', dstIp: '192.5.6.30', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 41210, dstPort: 53, length: 47 },
              l7: {
                protocol: 'DNS Iterative Query',
                summary: 'Ask .com TLD for example.com NS',
                fields: { TLD: '.com', QNAME: 'api.example.com' },
              },
            },
            payload: 'DNS-ITER tx=0x10a3 target=a.gtld-servers.net qname=api.example.com.',
          },
          {
            id: 'dns-p5',
            from: 'tld',
            to: 'resolver',
            protocol: 'RESPONSE',
            label: 'REFERRAL ns1.example',
            info: 'Referral NS ns1.example.com (199.43.135.53)',
            sizeBytes: 132,
            timeOffsetMs: 62,
            headers: {
              l2: { srcMac: MAC.tld, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.5.6.30', dstIp: '8.8.8.8', ttl: 54, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 53, dstPort: 41210, length: 104 },
              l7: {
                protocol: 'DNS Referral',
                summary: 'NS ns1.example.com (199.43.135.53)',
                fields: { AUTHORITY: 'example.com. IN NS ns1.example.com', GLUE_A: '199.43.135.53' },
              },
            },
            payload: 'DNS-REFERRAL ns=ns1.example.com. glue=199.43.135.53',
          },
          {
            id: 'dns-p6',
            from: 'resolver',
            to: 'auth',
            protocol: 'DNS',
            label: 'A? api.example.com',
            info: 'Iterative query to Authoritative NS for api.example.com',
            sizeBytes: 75,
            timeOffsetMs: 66,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.auth, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '8.8.8.8', dstIp: '199.43.135.53', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 41211, dstPort: 53, length: 47 },
              l7: {
                protocol: 'DNS Iterative Query',
                summary: 'Query authoritative zone example.com',
                fields: { AUTH_NS: 'ns1.example.com', QNAME: 'api.example.com' },
              },
            },
            payload: 'DNS-ITER tx=0x10a4 target=ns1.example.com qname=api.example.com.',
          },
          {
            id: 'dns-p7',
            from: 'auth',
            to: 'resolver',
            protocol: 'RESPONSE',
            label: 'AA: 93.184.216.34',
            info: 'Authoritative Answer (AA=1) A 93.184.216.34 TTL=300',
            sizeBytes: 98,
            timeOffsetMs: 88,
            headers: {
              l2: { srcMac: MAC.auth, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '199.43.135.53', dstIp: '8.8.8.8', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 53, dstPort: 41211, length: 70 },
              l7: {
                protocol: 'DNS Authoritative Answer',
                summary: 'AA=1 A 93.184.216.34',
                fields: { AA: '1 (Authoritative)', RECORD: 'A 93.184.216.34', TTL: '300s' },
              },
            },
            payload: 'DNS-AUTH aa=1 ans=api.example.com. 300 IN A 93.184.216.34',
          },
        ],
      },
      {
        id: 'dns-reply',
        title: 'A Record Reply & Caching',
        description:
          'The recursive resolver caches the A record for its 300-second TTL and delivers the final answer back to the client. Subsequent requests within the TTL will resolve instantly from cache.',
        metadata: {
          ANSWER: '93.184.216.34',
          CACHED_TTL: '300 s',
          TOTAL_HOPS: '4 servers queried',
          TOTAL_TIME: '96 ms',
        },
        packets: [
          {
            id: 'dns-p8',
            from: 'resolver',
            to: 'client',
            protocol: 'RESPONSE',
            label: 'A 93.184.216.34',
            info: 'Standard query response 0x7b04 A 93.184.216.34 (RA=1)',
            sizeBytes: 98,
            timeOffsetMs: 96,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '8.8.8.8', dstIp: '192.168.1.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 53, dstPort: 53118, length: 70 },
              l7: {
                protocol: 'DNS Response',
                summary: 'Cached A 93.184.216.34 delivered to stub',
                fields: { TX_ID: '0x7b04', RA: '1 (Available)', ANSWER: '93.184.216.34', TTL: '300s' },
              },
            },
            payload: 'DNS-RESP tx=0x7b04 ra=1 ans=api.example.com. 300 IN A 93.184.216.34',
          },
        ],
      },
    ],
  },

  // 4. WebSocket (Milestone 2)
  {
    id: 'websocket',
    name: 'WebSocket',
    shortName: 'WS / RFC 6455',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'WS',
    summary:
      'Persistent full-duplex messaging channel upgraded from HTTP/1.1 with low-overhead binary/text framing and ping/pong heartbeats.',
    nodes: [
      {
        id: 'client',
        label: 'Client',
        sublabel: 'Web App',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.14,
        y: 0.72,
      },
      {
        id: 'router',
        label: 'Edge Proxy',
        sublabel: 'NGINX / LB',
        ip: '10.0.4.1',
        mac: MAC.router,
        icon: 'router',
        x: 0.48,
        y: 0.48,
      },
      {
        id: 'server',
        label: 'WS Broker',
        sublabel: 'wss.stream.io',
        ip: '172.67.18.90',
        mac: MAC.server,
        icon: 'server',
        x: 0.84,
        y: 0.26,
      },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'server' },
    ],
    steps: [
      {
        id: 'ws-upgrade',
        title: 'HTTP Upgrade Handshake (101)',
        description:
          'WebSocket starts as a standard HTTP/1.1 GET request carrying Upgrade: websocket and a random Sec-WebSocket-Key. The broker validates the key, hashes it with the RFC 6455 GUID, and responds with 101 Switching Protocols.',
        metadata: {
          UPGRADE: 'HTTP/1.1 → websocket',
          STATUS: '101 Switching Protocols',
          VERSION: 'Sec-WebSocket-Version: 13',
          PORT: 'TCP / 443 (WSS)',
        },
        packets: [
          {
            id: 'ws-p1',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'HTTP',
            label: 'GET /ws Upgrade',
            info: 'GET /ws HTTP/1.1 (Upgrade: websocket, Sec-WebSocket-Key: dGhlIHNhbXBs...)',
            sizeBytes: 318,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '172.67.18.90', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 60114, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: {
                protocol: 'HTTP/1.1 Upgrade',
                summary: 'Request WebSocket protocol switch',
                fields: {
                  Upgrade: 'websocket',
                  Connection: 'Upgrade',
                  'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
                  'Sec-WebSocket-Version': '13',
                },
              },
            },
            payload: 'GET /ws HTTP/1.1\r\nHost: wss.stream.io\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n',
          },
          {
            id: 'ws-p2',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'WS',
            label: '101 Switching Protocols',
            info: 'HTTP/1.1 101 Switching Protocols (Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYG...)',
            sizeBytes: 214,
            timeOffsetMs: 22,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '172.67.18.90', dstIp: '192.168.1.42', ttl: 55, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 60114, flags: 'PSH, ACK', seq: 1, ack: 319, window: 65160 },
              l7: {
                protocol: 'HTTP/1.1 101',
                summary: 'Protocol switched to full-duplex WebSocket',
                fields: {
                  Status: '101 Switching Protocols',
                  Upgrade: 'websocket',
                  'Sec-WebSocket-Accept': 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=',
                },
              },
            },
            payload: 'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=\r\n\r\n',
          },
        ],
      },
      {
        id: 'ws-frames',
        title: 'Full-Duplex Frame Exchange',
        description:
          'Once upgraded, both peers exchange lightweight RFC 6455 frames with as little as 2 bytes of framing overhead. Client frames are XOR-masked; server push frames arrive unmasked in real time without polling.',
        metadata: {
          OPCODE: '0x1 (UTF-8 TEXT)',
          CLIENT_MASKING: 'Enabled (4-byte mask)',
          OVERHEAD: '2–6 bytes / frame',
          MODE: 'Full-Duplex',
        },
        packets: [
          {
            id: 'ws-p3',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'WS',
            label: 'WS TEXT (Subscribe)',
            info: 'WebSocket Text Frame [FIN=1, MASK=1, Opcode=0x1] {"sub":"telemetry"}',
            sizeBytes: 94,
            timeOffsetMs: 38,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '172.67.18.90', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 60114, dstPort: 443, flags: 'PSH, ACK', seq: 319, ack: 215, window: 65535 },
              l7: {
                protocol: 'WebSocket Frame',
                summary: 'Client → Server TEXT (masked)',
                fields: { FIN: '1', OPCODE: '0x1 (Text)', MASKED: 'true (0x37fa213d)', LEN: '28 bytes' },
              },
            },
            payload: '{"op":"subscribe","channel":"telemetry.live"}',
          },
          {
            id: 'ws-p4',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'WS PUSH (Event)',
            info: 'WebSocket Text Frame [FIN=1, MASK=0, Opcode=0x1] {"rtt_ms":14.2,"load":0.31}',
            sizeBytes: 112,
            timeOffsetMs: 56,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '172.67.18.90', dstIp: '192.168.1.42', ttl: 55, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 60114, flags: 'PSH, ACK', seq: 215, ack: 413, window: 65160 },
              l7: {
                protocol: 'WebSocket Frame',
                summary: 'Server → Client Push Event',
                fields: { FIN: '1', OPCODE: '0x1 (Text)', MASKED: 'false', LEN: '46 bytes' },
              },
            },
            payload: '{"event":"tick","rtt_ms":14.2,"active_nodes":5,"ok":true}',
          },
        ],
      },
      {
        id: 'ws-heartbeat',
        title: 'Heartbeat PING / PONG',
        description:
          'To keep NAT mappings alive and detect silently dropped peers, the broker sends a control PING frame (opcode 0x9) and the client immediately echoes the payload back in a PONG frame (opcode 0xA).',
        metadata: {
          PING_OPCODE: '0x9 (Control)',
          PONG_OPCODE: '0xA (Control)',
          KEEPALIVE: '30s interval',
          LATENCY: '16 ms',
        },
        packets: [
          {
            id: 'ws-p5',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'WS',
            label: 'PING (0x9)',
            info: 'WebSocket Control Frame [FIN=1, Opcode=0x9 PING] payload="hb-01"',
            sizeBytes: 68,
            timeOffsetMs: 82,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '172.67.18.90', dstIp: '192.168.1.42', ttl: 55, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 60114, flags: 'PSH, ACK', seq: 327, ack: 413, window: 65160 },
              l7: {
                protocol: 'WebSocket Control',
                summary: 'PING keepalive probe',
                fields: { OPCODE: '0x9 (PING)', PAYLOAD: 'hb-01' },
              },
            },
            payload: 'WS-CTRL opcode=0x9 (PING) data="hb-01"',
          },
          {
            id: 'ws-p6',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'PONG (0xA)',
            info: 'WebSocket Control Frame [FIN=1, Opcode=0xA PONG] payload="hb-01"',
            sizeBytes: 72,
            timeOffsetMs: 98,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '172.67.18.90', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 60114, dstPort: 443, flags: 'PSH, ACK', seq: 413, ack: 395, window: 65535 },
              l7: {
                protocol: 'WebSocket Control',
                summary: 'PONG heartbeat acknowledgement',
                fields: { OPCODE: '0xA (PONG)', ECHO_DATA: 'hb-01' },
              },
            },
            payload: 'WS-CTRL opcode=0xA (PONG) data="hb-01"',
          },
        ],
      },
      {
        id: 'ws-close',
        title: 'Graceful CLOSE Frame',
        description:
          'When disconnecting cleanly, the client transmits a CLOSE control frame (opcode 0x8) with status code 1000 (Normal Closure), allowing the broker to release channel subscriptions before tearing down TCP.',
        metadata: {
          CLOSE_OPCODE: '0x8 (Control)',
          STATUS_CODE: '1000 (Normal Closure)',
          TEARDOWN: 'Clean handshake',
        },
        packets: [
          {
            id: 'ws-p7',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'WS',
            label: 'CLOSE (1000)',
            info: 'WebSocket Close Frame [Opcode=0x8, Code=1000 Normal Closure]',
            sizeBytes: 74,
            timeOffsetMs: 118,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '172.67.18.90', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 60114, dstPort: 443, flags: 'PSH, ACK', seq: 485, ack: 395, window: 65535 },
              l7: {
                protocol: 'WebSocket Control',
                summary: 'Close handshake (1000 Normal Closure)',
                fields: { OPCODE: '0x8 (CLOSE)', CODE: '1000', REASON: 'Client navigated away' },
              },
            },
            payload: 'WS-CTRL opcode=0x8 (CLOSE) code=1000 reason="Normal Closure"',
          },
        ],
      },
    ],
  },

  // 5. TCP (Milestone 2)
  {
    id: 'tcp',
    name: 'TCP',
    shortName: 'TCP / RFC 9293',
    category: 'CORE',
    osiLayer: 4,
    accent: 'TCP',
    summary:
      'Connection-oriented Layer 4 transport guaranteeing ordered, lossless delivery via 3-way handshake, sequence tracking, and 4-way teardown.',
    nodes: [
      {
        id: 'client',
        label: 'Client Host',
        sublabel: 'Port 52410',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.14,
        y: 0.72,
      },
      {
        id: 'router',
        label: 'Core Router',
        sublabel: 'L3 Hop',
        ip: '198.51.100.1',
        mac: MAC.router,
        icon: 'router',
        x: 0.48,
        y: 0.48,
      },
      {
        id: 'server',
        label: 'Remote Host',
        sublabel: 'Port 8080',
        ip: '203.0.113.88',
        mac: MAC.server,
        icon: 'server',
        x: 0.84,
        y: 0.26,
      },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'server' },
    ],
    steps: [
      {
        id: 'tcp-handshake',
        title: '3-Way Handshake (SYN / SYN-ACK / ACK)',
        description:
          'TCP synchronizes initial sequence numbers (ISN) and negotiates receive window sizes and Maximum Segment Size (MSS) across three control segments before any user data is transmitted.',
        metadata: {
          HANDSHAKE: 'SYN → SYN-ACK → ACK',
          CLIENT_PORT: '52410',
          SERVER_PORT: '8080',
          MSS: '1460 bytes',
        },
        packets: [
          {
            id: 'tcp-p1',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'TCP',
            label: 'SYN seq=1000',
            info: '52410 → 8080 [SYN] Seq=1000 Win=65535 Len=0 MSS=1460',
            sizeBytes: 74,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.88', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 52410, dstPort: 8080, flags: 'SYN', seq: 1000, window: 65535 },
              l7: { protocol: 'TCP State', summary: 'Client enters SYN_SENT', fields: { STATE: 'SYN_SENT', MSS: '1460' } },
            },
            payload: '[TCP SYN] seq=1000 win=65535 mss=1460 sackOK',
          },
          {
            id: 'tcp-p2',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'TCP',
            label: 'SYN-ACK ack=1001',
            info: '8080 → 52410 [SYN, ACK] Seq=5000 Ack=1001 Win=64240 Len=0',
            sizeBytes: 74,
            timeOffsetMs: 24,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.88', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 8080, dstPort: 52410, flags: 'SYN, ACK', seq: 5000, ack: 1001, window: 64240 },
              l7: { protocol: 'TCP State', summary: 'Server enters SYN_RECEIVED', fields: { STATE: 'SYN_RECEIVED' } },
            },
            payload: '[TCP SYN,ACK] seq=5000 ack=1001 win=64240',
          },
          {
            id: 'tcp-p3',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'TCP',
            label: 'ACK ack=5001',
            info: '52410 → 8080 [ACK] Seq=1001 Ack=5001 Win=65535 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 28,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.88', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 52410, dstPort: 8080, flags: 'ACK', seq: 1001, ack: 5001, window: 65535 },
              l7: { protocol: 'TCP State', summary: 'Both peers ESTABLISHED', fields: { STATE: 'ESTABLISHED' } },
            },
            payload: '[TCP ACK] seq=1001 ack=5001 state=ESTABLISHED',
          },
        ],
      },
      {
        id: 'tcp-data',
        title: 'Reliable Data Segment & ACK',
        description:
          'The client pushes a 512-byte application segment with the PSH flag set so the receiving stack delivers it immediately. The remote host verifies the checksum and advances its cumulative ACK to 1513.',
        metadata: {
          FLAGS: 'PSH, ACK',
          SEGMENT_LEN: '512 bytes',
          NEXT_SEQ: '1513',
          CHECKSUM: 'Valid (0x8f2c)',
        },
        packets: [
          {
            id: 'tcp-p4',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'TCP',
            label: 'PSH,ACK len=512',
            info: '52410 → 8080 [PSH, ACK] Seq=1001 Ack=5001 Len=512',
            sizeBytes: 578,
            timeOffsetMs: 42,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.88', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 52410, dstPort: 8080, flags: 'PSH, ACK', seq: 1001, ack: 5001, window: 65535 },
              l7: { protocol: 'Stream Payload', summary: '512-byte reliable data chunk', fields: { SEQ_RANGE: '1001..1512', CHECKSUM: '0x8f2c' } },
            },
            payload: 'STREAM_DATA chunk=01 bytes=512 payload="SYNACK_TELEMETRY_FRAME_OK"',
          },
          {
            id: 'tcp-p5',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'ACK ack=1513',
            info: '8080 → 52410 [ACK] Seq=5001 Ack=1513 Win=64240 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 66,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.88', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 8080, dstPort: 52410, flags: 'ACK', seq: 5001, ack: 1513, window: 64240 },
              l7: { protocol: 'TCP Control', summary: 'Cumulative ACK confirms all 512 bytes', fields: { ACK_NUM: '1513' } },
            },
            payload: '[TCP ACK] seq=5001 ack=1513 bytes_confirmed=512',
          },
        ],
      },
      {
        id: 'tcp-teardown',
        title: 'Graceful 4-Way Teardown (FIN)',
        description:
          'Because TCP is full-duplex, each direction closes independently. The client sends FIN (FIN_WAIT_1), the server ACKs it, then sends its own FIN (LAST_ACK), and the client replies with the final ACK entering TIME_WAIT.',
        metadata: {
          TEARDOWN: 'FIN → ACK → FIN → ACK',
          CLIENT_END: 'TIME_WAIT (2×MSL)',
          SERVER_END: 'CLOSED',
        },
        packets: [
          {
            id: 'tcp-p6',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'TCP',
            label: 'FIN,ACK seq=1513',
            info: '52410 → 8080 [FIN, ACK] Seq=1513 Ack=5001 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 82,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.88', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 52410, dstPort: 8080, flags: 'FIN, ACK', seq: 1513, ack: 5001, window: 65535 },
              l7: { protocol: 'TCP State', summary: 'Client closes send half (FIN_WAIT_1)', fields: { STATE: 'FIN_WAIT_1' } },
            },
            payload: '[TCP FIN,ACK] seq=1513 ack=5001 state=FIN_WAIT_1',
          },
          {
            id: 'tcp-p7',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'ACK ack=1514',
            info: '8080 → 52410 [ACK] Seq=5001 Ack=1514 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 104,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.88', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 8080, dstPort: 52410, flags: 'ACK', seq: 5001, ack: 1514, window: 64240 },
              l7: { protocol: 'TCP State', summary: 'Server enters CLOSE_WAIT', fields: { STATE: 'CLOSE_WAIT' } },
            },
            payload: '[TCP ACK] seq=5001 ack=1514 state=CLOSE_WAIT',
          },
          {
            id: 'tcp-p8',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'TCP',
            label: 'FIN,ACK seq=5001',
            info: '8080 → 52410 [FIN, ACK] Seq=5001 Ack=1514 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 112,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.88', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 8080, dstPort: 52410, flags: 'FIN, ACK', seq: 5001, ack: 1514, window: 64240 },
              l7: { protocol: 'TCP State', summary: 'Server closes its send half (LAST_ACK)', fields: { STATE: 'LAST_ACK' } },
            },
            payload: '[TCP FIN,ACK] seq=5001 ack=1514 state=LAST_ACK',
          },
          {
            id: 'tcp-p9',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'ACK ack=5002',
            info: '52410 → 8080 [ACK] Seq=1514 Ack=5002 Len=0 (TIME_WAIT)',
            sizeBytes: 66,
            timeOffsetMs: 134,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.88', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 52410, dstPort: 8080, flags: 'ACK', seq: 1514, ack: 5002, window: 65535 },
              l7: { protocol: 'TCP State', summary: 'Final ACK — Connection closed cleanly', fields: { STATE: 'TIME_WAIT' } },
            },
            payload: '[TCP ACK] seq=1514 ack=5002 state=TIME_WAIT',
          },
        ],
      },
    ],
  },

  // 6. QUIC (HTTP/3) (Milestone 2)
  {
    id: 'quic',
    name: 'QUIC (HTTP/3)',
    shortName: 'QUIC / H3',
    category: 'CORE',
    osiLayer: 4,
    accent: 'QUIC',
    summary:
      'Modern UDP-based encrypted transport combining TLS 1.3 into a 1-RTT handshake with independent multiplexed streams and seamless connection migration.',
    nodes: [
      {
        id: 'client',
        label: 'Mobile Client',
        sublabel: 'CID 0x8f3a',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.13,
        y: 0.72,
      },
      {
        id: 'router',
        label: 'Wi-Fi / 5G NAT',
        sublabel: 'Dynamic IP',
        ip: '192.168.1.1',
        mac: MAC.router,
        icon: 'router',
        x: 0.37,
        y: 0.5,
      },
      {
        id: 'internet',
        label: 'Anycast Edge',
        sublabel: 'UDP :443',
        ip: '162.159.135.42',
        mac: MAC.internet,
        icon: 'internet',
        x: 0.62,
        y: 0.3,
      },
      {
        id: 'server',
        label: 'HTTP/3 Origin',
        sublabel: 'h3.example.com',
        ip: '104.18.32.7',
        mac: MAC.server,
        icon: 'server',
        x: 0.86,
        y: 0.44,
      },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'internet' },
      { from: 'internet', to: 'server' },
    ],
    steps: [
      {
        id: 'quic-handshake',
        title: 'UDP + TLS 1.3 1-RTT Handshake',
        description:
          'Unlike TCP + TLS (which requires 2–3 RTTs), QUIC embeds TLS 1.3 CRYPTO frames directly inside UDP Initial packets on port 443. Transport parameters, Connection IDs, and encryption keys complete in a single round trip.',
        metadata: {
          TRANSPORT: 'UDP, port 443',
          HANDSHAKE: '1-RTT (Merged TLS 1.3)',
          VERSION: 'QUIC v1 (RFC 9000)',
          DCID: '0x8f3a91c0',
        },
        packets: [
          {
            id: 'quic-p1',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'QUIC',
            label: 'Initial + ClientHello',
            info: 'QUIC Initial DCID=8f3a91c0 CRYPTO(TLSv1.3 ClientHello, ALPN=h3)',
            sizeBytes: 1200,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.18.32.7', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 59012, dstPort: 443, length: 1172 },
              l7: {
                protocol: 'QUIC Initial',
                summary: 'Padded 1200B Initial + TLS ClientHello',
                fields: { DCID: '0x8f3a91c0', ALPN: 'h3', KEY_SHARE: 'x25519', PADDING: 'Anti-amplification 1200B' },
              },
            },
            payload: 'QUIC-INITIAL ver=0x00000001 dcid=8f3a91c0 frame=CRYPTO(ClientHello alpn=h3)',
          },
          {
            id: 'quic-p2',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'TLS',
            label: 'Handshake + Cert + 1-RTT',
            info: 'QUIC Initial + Handshake CRYPTO(ServerHello, Cert, Finished)',
            sizeBytes: 1420,
            timeOffsetMs: 22,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.18.32.7', dstIp: '192.168.1.42', ttl: 57, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 443, dstPort: 59012, length: 1392 },
              l7: {
                protocol: 'QUIC Handshake',
                summary: 'Coalesced ServerHello + Cert + Finished',
                fields: { SCID: '0x4b12e001', CIPHER: 'TLS_AES_128_GCM_SHA256', RTT: '1-RTT Ready' },
              },
            },
            payload: 'QUIC-HANDSHAKE scid=4b12e001 CRYPTO(ServerHello, EncExt, Cert, Finished)',
          },
        ],
      },
      {
        id: 'quic-streams',
        title: 'Multiplexed Streams (No HoL Blocking)',
        description:
          'HTTP/3 opens independent bidirectional streams inside one QUIC connection. If a packet on Stream 0 is delayed or lost, Stream 4 continues delivering data immediately with zero transport-level head-of-line blocking.',
        metadata: {
          STREAMS: 'Stream 0 (HTML) + Stream 4 (API)',
          HOL_BLOCKING: 'Eliminated per-stream',
          HEADER_COMP: 'QPACK',
          ENCRYPTION: '1-RTT Short Header',
        },
        packets: [
          {
            id: 'quic-p3',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'QUIC',
            label: 'H3 STREAM 0 + 4 (GET)',
            info: 'QUIC 1-RTT Short Header [STREAM id=0 GET /, STREAM id=4 GET /api/feed]',
            sizeBytes: 248,
            timeOffsetMs: 28,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.18.32.7', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 59012, dstPort: 443, length: 220 },
              l7: {
                protocol: 'HTTP/3 over QUIC',
                summary: '2 concurrent independent streams',
                fields: { STREAM_0: 'GET /index.html', STREAM_4: 'GET /api/feed', HEADER_TYPE: 'Short (1-RTT)' },
              },
            },
            payload: 'QUIC-1RTT dcid=4b12e001 STREAM(id=0 GET /) STREAM(id=4 GET /api/feed)',
          },
          {
            id: 'quic-p4',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'RESPONSE',
            label: 'H3 200 OK (Multiplexed)',
            info: 'QUIC 1-RTT [STREAM id=0 200 OK HTML, STREAM id=4 200 OK JSON]',
            sizeBytes: 1310,
            timeOffsetMs: 52,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.18.32.7', dstIp: '192.168.1.42', ttl: 57, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 443, dstPort: 59012, length: 1282 },
              l7: {
                protocol: 'HTTP/3 Response',
                summary: 'Concurrent 200 OK frames on Streams 0 & 4',
                fields: { STREAM_0: '200 OK (text/html)', STREAM_4: '200 OK (application/json)', ACK_DELAY: '2 ms' },
              },
            },
            payload: 'QUIC-1RTT STREAM(id=0 200 OK <html>...) STREAM(id=4 200 OK {"items":[]})',
          },
        ],
      },
      {
        id: 'quic-migration',
        title: 'Connection Migration & Fast Close',
        description:
          'Because QUIC identifies connections by a cryptographic Connection ID (CID) rather than IP+Port, switching from Wi-Fi to 5G validates the new path via PATH_CHALLENGE/RESPONSE without dropping active streams.',
        metadata: {
          MIGRATION: 'Wi-Fi → 5G (Zero Drop)',
          IDENTITY: 'CID 0x4b12e001 (IP-agnostic)',
          VALIDATION: 'PATH_CHALLENGE / RESPONSE',
          CLOSE_FRAME: 'CONNECTION_CLOSE (0x1c)',
        },
        packets: [
          {
            id: 'quic-p5',
            from: 'client',
            to: 'server',
            via: ['router', 'internet'],
            protocol: 'QUIC',
            label: 'PATH_CHALLENGE (CID)',
            info: 'QUIC 1-RTT Migrated IP -> PATH_CHALLENGE data=0x91e4a002b7118c3d',
            sizeBytes: 1200,
            timeOffsetMs: 74,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '100.64.12.9', dstIp: '104.18.32.7', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 61844, dstPort: 443, length: 1172 },
              l7: {
                protocol: 'QUIC Path Migration',
                summary: 'New 5G source IP validated with existing CID',
                fields: { NEW_SRC_IP: '100.64.12.9', CID: '0x4b12e001', FRAME: 'PATH_CHALLENGE' },
              },
            },
            payload: 'QUIC-1RTT cid=4b12e001 PATH_CHALLENGE=91e4a002b7118c3d (New 5G Path)',
          },
          {
            id: 'quic-p6',
            from: 'server',
            to: 'client',
            via: ['internet', 'router'],
            protocol: 'RESPONSE',
            label: 'PATH_RESPONSE + CLOSE',
            info: 'QUIC 1-RTT PATH_RESPONSE validated + CONNECTION_CLOSE (NO_ERROR)',
            sizeBytes: 118,
            timeOffsetMs: 96,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.18.32.7', dstIp: '100.64.12.9', ttl: 57, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 443, dstPort: 61844, length: 90 },
              l7: {
                protocol: 'QUIC Control',
                summary: 'Path confirmed & clean single-packet close',
                fields: { PATH_RESPONSE: '0x91e4a002b7118c3d', ERROR_CODE: '0x00 (NO_ERROR)' },
              },
            },
            payload: 'QUIC-1RTT PATH_RESPONSE=91e4a002b7118c3d CONNECTION_CLOSE(0x00 NO_ERROR)',
          },
        ],
      },
    ],
  },

  // 7. WebRTC (Milestone 4)
  {
    id: 'webrtc',
    name: 'WebRTC',
    shortName: 'WebRTC / P2P',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'WEBRTC',
    summary:
      'Peer-to-peer real-time audio/video/data transport using SDP signaling, STUN NAT traversal, ICE connectivity checks, DTLS-SRTP encryption, and direct UDP RTP streams.',
    nodes: [
      {
        id: 'peerA',
        label: 'Peer A',
        sublabel: 'Caller Browser',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.14,
        y: 0.68,
      },
      {
        id: 'signal',
        label: 'Signaling',
        sublabel: 'wss.signal.io',
        ip: '104.26.10.5',
        mac: MAC.router,
        icon: 'server',
        x: 0.34,
        y: 0.22,
      },
      {
        id: 'stun',
        label: 'STUN Server',
        sublabel: 'NAT Traversal',
        ip: '142.250.82.127',
        mac: MAC.dns,
        icon: 'dns',
        x: 0.66,
        y: 0.22,
      },
      {
        id: 'peerB',
        label: 'Peer B',
        sublabel: 'Callee Browser',
        ip: '10.0.0.19',
        mac: MAC.server,
        icon: 'client',
        x: 0.84,
        y: 0.68,
      },
    ],
    links: [
      { from: 'peerA', to: 'signal' },
      { from: 'signal', to: 'peerB' },
      { from: 'peerA', to: 'stun' },
      { from: 'peerB', to: 'stun' },
      { from: 'peerA', to: 'peerB' },
    ],
    steps: [
      {
        id: 'webrtc-sdp',
        title: 'Signaling Offer / Answer (SDP)',
        description:
          'Peers cannot talk directly yet, so Peer A sends an SDP Offer describing its codecs (Opus, VP9) and DTLS fingerprint via the Signaling server. Peer B replies with a matching SDP Answer.',
        metadata: {
          SIGNALING: 'WSS / JSON-SDP',
          CODECS: 'VP9 Video + Opus Audio',
          DTLS_ROLE: 'actpass / active',
          ICE_UFRAG: 'a9F2',
        },
        packets: [
          {
            id: 'webrtc-p1',
            from: 'peerA',
            to: 'peerB',
            via: ['signal'],
            protocol: 'WS',
            label: 'SDP Offer (VP9/Opus)',
            info: 'Signaling WSS -> SDP Offer (m=video VP9, m=audio opus, fingerprint=sha-256)',
            sizeBytes: 1480,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.26.10.5', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 54120, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: {
                protocol: 'WebRTC SDP Offer',
                summary: 'Media capabilities & DTLS fingerprint',
                fields: { TYPE: 'offer', VIDEO: 'VP9 / H264', AUDIO: 'opus/48000/2', ICE_UFRAG: 'a9F2' },
              },
            },
            payload: 'v=0\r\no=- 49210 2 IN IP4 127.0.0.1\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=rtpmap:96 VP9/90000',
          },
          {
            id: 'webrtc-p2',
            from: 'peerB',
            to: 'peerA',
            via: ['signal'],
            protocol: 'RESPONSE',
            label: 'SDP Answer (OK)',
            info: 'Signaling WSS <- SDP Answer (Accepted VP9/Opus, fingerprint=sha-256)',
            sizeBytes: 1390,
            timeOffsetMs: 26,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.26.10.5', dstIp: '192.168.1.42', ttl: 57, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 54120, flags: 'PSH, ACK', seq: 1, ack: 1481, window: 65160 },
              l7: {
                protocol: 'WebRTC SDP Answer',
                summary: 'Callee confirms codecs and DTLS setup',
                fields: { TYPE: 'answer', SETUP: 'active', SELECTED_CODEC: 'VP9 + Opus' },
              },
            },
            payload: 'v=0\r\ns=SynAckCall\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=setup:active\r\na=sendrecv',
          },
        ],
      },
      {
        id: 'webrtc-stun',
        title: 'STUN Binding Discovery',
        description:
          'Because Peer A sits behind a home NAT router, it sends a lightweight UDP STUN Binding Request to discover its public server-reflexive IP and mapped port (203.0.113.42:51822).',
        metadata: {
          PROTOCOL: 'STUN (RFC 5389)',
          TRANSPORT: 'UDP, port 19302',
          MAPPED_ADDR: '203.0.113.42:51822',
          NAT_TYPE: 'Symmetric / Cone',
        },
        packets: [
          {
            id: 'webrtc-p3',
            from: 'peerA',
            to: 'stun',
            protocol: 'DNS',
            label: 'STUN Binding Req',
            info: 'STUN Binding Request 0x0001 (Discover public reflexive IP:Port)',
            sizeBytes: 56,
            timeOffsetMs: 32,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '142.250.82.127', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51822, dstPort: 19302, length: 28 },
              l7: {
                protocol: 'STUN Request',
                summary: 'Binding Request (0x0001)',
                fields: { MAGIC_COOKIE: '0x2112a442', TX_ID: '0x7e41c902a1' },
              },
            },
            payload: 'STUN-BIND-REQ cookie=0x2112a442 tx=7e41c902a1',
          },
          {
            id: 'webrtc-p4',
            from: 'stun',
            to: 'peerA',
            protocol: 'RESPONSE',
            label: 'XOR-MAPPED 203.0.113.42',
            info: 'STUN Binding Success XOR-MAPPED-ADDRESS=203.0.113.42:51822',
            sizeBytes: 68,
            timeOffsetMs: 48,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '142.250.82.127', dstIp: '192.168.1.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 19302, dstPort: 51822, length: 40 },
              l7: {
                protocol: 'STUN Response',
                summary: 'Public IP:Port reflected to Peer A',
                fields: { XOR_MAPPED_IP: '203.0.113.42', XOR_MAPPED_PORT: '51822' },
              },
            },
            payload: 'STUN-BIND-OK xor_mapped=203.0.113.42:51822',
          },
        ],
      },
      {
        id: 'webrtc-ice',
        title: 'ICE Candidate Pair Check',
        description:
          'Using the discovered public candidates, Peer A and Peer B perform direct UDP hole-punching via ICE connectivity checks until a working direct peer-to-peer pair is nominated.',
        metadata: {
          FRAMEWORK: 'ICE (RFC 8445)',
          PAIR_STATE: 'SUCCEEDED (Nominated)',
          PATH: 'Direct P2P UDP',
          RTT: '18 ms',
        },
        packets: [
          {
            id: 'webrtc-p5',
            from: 'peerA',
            to: 'peerB',
            protocol: 'WEBRTC',
            label: 'ICE Check (USE-CAND)',
            info: 'Direct P2P STUN/ICE Binding Check PRIORITY=1853824767 USE-CANDIDATE',
            sizeBytes: 112,
            timeOffsetMs: 56,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.42', dstIp: '198.51.100.19', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51822, dstPort: 49204, length: 84 },
              l7: {
                protocol: 'ICE Connectivity Check',
                summary: 'UDP hole-punching & pair nomination',
                fields: { USERNAME: 'b4K9:a9F2', USE_CANDIDATE: 'true', PRIORITY: '1853824767' },
              },
            },
            payload: 'ICE-CHECK user=b4K9:a9F2 use-candidate=1 priority=1853824767',
          },
          {
            id: 'webrtc-p6',
            from: 'peerB',
            to: 'peerA',
            protocol: 'RESPONSE',
            label: 'ICE Pair Nominated',
            info: 'Direct P2P ICE Binding Success — Hole punched, direct UDP route open',
            sizeBytes: 96,
            timeOffsetMs: 74,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.19', dstIp: '203.0.113.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 49204, dstPort: 51822, length: 68 },
              l7: {
                protocol: 'ICE Binding Success',
                summary: 'Direct P2P UDP path confirmed',
                fields: { PAIR: '203.0.113.42:51822 <-> 198.51.100.19:49204', STATUS: 'CONNECTED' },
              },
            },
            payload: 'ICE-OK nominated=true rtt=18ms direct_p2p=active',
          },
        ],
      },
      {
        id: 'webrtc-dtls',
        title: 'DTLS-SRTP Key Exchange',
        description:
          'All WebRTC media is mandatory-encrypted. The peers run a DTLS handshake directly over the P2P UDP socket, verifying the SHA-256 certificate fingerprints from the SDP to derive SRTP master keys.',
        metadata: {
          HANDSHAKE: 'DTLS 1.2 / 1.3 over UDP',
          SRTP_PROFILE: 'AEAD_AES_128_GCM',
          FINGERPRINT: 'Verified vs SDP',
        },
        packets: [
          {
            id: 'webrtc-p7',
            from: 'peerA',
            to: 'peerB',
            protocol: 'TLS',
            label: 'DTLS ClientHello + SRTP',
            info: 'DTLSv1.2 ClientHello (use_srtp=AEAD_AES_128_GCM)',
            sizeBytes: 284,
            timeOffsetMs: 80,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.42', dstIp: '198.51.100.19', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51822, dstPort: 49204, length: 256 },
              l7: {
                protocol: 'DTLS-SRTP Handshake',
                summary: 'ClientHello + use_srtp extension',
                fields: { PROFILE: 'SRTP_AEAD_AES_128_GCM', EPOCH: '0' },
              },
            },
            payload: 'DTLS ClientHello use_srtp=AEAD_AES_128_GCM cert_fp=sha256:9a:41...',
          },
          {
            id: 'webrtc-p8',
            from: 'peerB',
            to: 'peerA',
            protocol: 'TLS',
            label: 'DTLS Finished (SRTP Keys)',
            info: 'DTLS ServerHello, Certificate, Finished — SRTP media keys derived',
            sizeBytes: 912,
            timeOffsetMs: 98,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.19', dstIp: '203.0.113.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 49204, dstPort: 51822, length: 884 },
              l7: {
                protocol: 'DTLS-SRTP Handshake',
                summary: 'Mutual auth complete — SRTP keys active',
                fields: { FINGERPRINT_MATCH: 'PASS', SRTP_KEYING: 'Derived (128-bit)' },
              },
            },
            payload: 'DTLS ServerHello+Cert+Finished srtp_state=ENCRYPTED',
          },
        ],
      },
      {
        id: 'webrtc-media',
        title: 'Direct P2P Media Stream (RTP/UDP)',
        description:
          'Signaling and STUN servers are no longer in the path. Encrypted VP9 video and Opus audio SRTP packets flow directly peer-to-peer over UDP with sub-20ms latency.',
        metadata: {
          MEDIA: 'SRTP (VP9 + Opus)',
          TRANSPORT: 'Direct P2P UDP',
          BITRATE: '2.4 Mbps / 60 fps',
          ENCRYPTION: 'AES-128-GCM End-to-End',
        },
        packets: [
          {
            id: 'webrtc-p9',
            from: 'peerA',
            to: 'peerB',
            protocol: 'WEBRTC',
            label: 'SRTP Video (VP9 Keyframe)',
            info: 'SRTP PT=96 (VP9) SSRC=0x4a19e201 Seq=1042 Encrypted Media Frame',
            sizeBytes: 1218,
            timeOffsetMs: 108,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.42', dstIp: '198.51.100.19', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51822, dstPort: 49204, length: 1190 },
              l7: {
                protocol: 'SRTP Media Frame',
                summary: 'Encrypted VP9 1080p video packet',
                fields: { PT: '96 (VP9)', SSRC: '0x4a19e201', SEQ: '1042', AUTH_TAG: '16B GCM' },
              },
            },
            payload: 'SRTP pt=96 ssrc=4a19e201 seq=1042 [ENCRYPTED VP9 VIDEO FRAME 1178B]',
          },
          {
            id: 'webrtc-p10',
            from: 'peerB',
            to: 'peerA',
            protocol: 'RESPONSE',
            label: 'SRTP Audio + RTCP RR',
            info: 'SRTP PT=111 (Opus) + RTCP Receiver Report (0% packet loss, jitter=1.4ms)',
            sizeBytes: 264,
            timeOffsetMs: 124,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.19', dstIp: '203.0.113.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 49204, dstPort: 51822, length: 236 },
              l7: {
                protocol: 'SRTP / RTCP Feedback',
                summary: 'Opus audio frame + quality telemetry',
                fields: { PT: '111 (Opus)', PACKET_LOSS: '0.0%', JITTER: '1.4 ms' },
              },
            },
            payload: 'SRTP pt=111 [ENCRYPTED OPUS AUDIO] + RTCP_RR loss=0% jitter=1.4ms',
          },
        ],
      },
    ],
  },

  // 8. SSH (Milestone 4)
  {
    id: 'ssh',
    name: 'SSH',
    shortName: 'SSH-2.0',
    category: 'SECURITY',
    osiLayer: 7,
    accent: 'SSH',
    summary:
      'Cryptographically authenticated remote shell over TCP port 22 featuring Curve25519 key exchange, Ed25519 public key auth, and encrypted multiplexed channels.',
    nodes: [
      {
        id: 'client',
        label: 'SSH Client',
        sublabel: 'OpenSSH 9.6',
        ip: '192.168.1.42',
        mac: MAC.client,
        icon: 'client',
        x: 0.14,
        y: 0.72,
      },
      {
        id: 'router',
        label: 'Bastion / NAT',
        sublabel: 'Firewall :22',
        ip: '192.168.1.1',
        mac: MAC.router,
        icon: 'router',
        x: 0.48,
        y: 0.48,
      },
      {
        id: 'server',
        label: 'Linux Host',
        sublabel: 'prod-01.internal',
        ip: '203.0.113.22',
        mac: MAC.server,
        icon: 'server',
        x: 0.84,
        y: 0.26,
      },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'server' },
    ],
    steps: [
      {
        id: 'ssh-tcp',
        title: 'TCP 3-Way Handshake (Port 22)',
        description:
          'The SSH client opens a reliable TCP stream to port 22 on the remote Linux host via the standard SYN, SYN-ACK, ACK 3-way handshake.',
        metadata: {
          TRANSPORT: 'TCP, port 22',
          HANDSHAKE: 'SYN → SYN-ACK → ACK',
          RTT: '20 ms',
        },
        packets: [
          {
            id: 'ssh-p1',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'TCP',
            label: 'SYN :22 seq=0',
            info: '55910 → 22 [SYN] Seq=0 Win=65535 Len=0 MSS=1460',
            sizeBytes: 74,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.22', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 55910, dstPort: 22, flags: 'SYN', seq: 0, window: 65535 },
              l7: { protocol: 'TCP Control', summary: 'Connect to sshd on port 22', fields: { MSS: '1460' } },
            },
            payload: '[TCP SYN] sport=55910 dport=22 seq=0',
          },
          {
            id: 'ssh-p2',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'TCP',
            label: 'SYN-ACK ack=1',
            info: '22 → 55910 [SYN, ACK] Seq=0 Ack=1 Win=65160 Len=0',
            sizeBytes: 74,
            timeOffsetMs: 20,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.22', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 22, dstPort: 55910, flags: 'SYN, ACK', seq: 0, ack: 1, window: 65160 },
              l7: { protocol: 'TCP Control', summary: 'sshd accepts connection', fields: { STATE: 'SYN_RECEIVED' } },
            },
            payload: '[TCP SYN,ACK] sport=22 dport=55910 seq=0 ack=1',
          },
          {
            id: 'ssh-p3',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'TCP',
            label: 'ACK ack=1',
            info: '55910 → 22 [ACK] Seq=1 Ack=1 Win=65535 Len=0',
            sizeBytes: 66,
            timeOffsetMs: 23,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.22', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 55910, dstPort: 22, flags: 'ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'TCP Control', summary: 'TCP established — Begin SSH-2.0', fields: { STATE: 'ESTABLISHED' } },
            },
            payload: '[TCP ACK] sport=55910 dport=22 seq=1 ack=1',
          },
        ],
      },
      {
        id: 'ssh-version',
        title: 'SSH Version Exchange (SSH-2.0)',
        description:
          'Both client and server exchange plaintext identification banners (SSH-2.0-OpenSSH_9.6) to confirm protocol version 2 compatibility before starting cryptographic negotiation.',
        metadata: {
          CLIENT_BANNER: 'SSH-2.0-OpenSSH_9.6',
          SERVER_BANNER: 'SSH-2.0-OpenSSH_9.6p1 Ubuntu',
          SPEC: 'RFC 4253',
        },
        packets: [
          {
            id: 'ssh-p4',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'SSH',
            label: 'SSH-2.0-OpenSSH_9.6',
            info: 'Client Protocol Identification: SSH-2.0-OpenSSH_9.6',
            sizeBytes: 87,
            timeOffsetMs: 28,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.22', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 55910, dstPort: 22, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'SSH Banner', summary: 'Client version string', fields: { VERSION: 'SSH-2.0-OpenSSH_9.6' } },
            },
            payload: 'SSH-2.0-OpenSSH_9.6\r\n',
          },
          {
            id: 'ssh-p5',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'SSH-2.0-Ubuntu',
            info: 'Server Protocol Identification: SSH-2.0-OpenSSH_9.6p1 Ubuntu-3',
            sizeBytes: 98,
            timeOffsetMs: 46,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.22', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 22, dstPort: 55910, flags: 'PSH, ACK', seq: 1, ack: 22, window: 65160 },
              l7: { protocol: 'SSH Banner', summary: 'Server version string', fields: { VERSION: 'SSH-2.0-OpenSSH_9.6p1 Ubuntu-3' } },
            },
            payload: 'SSH-2.0-OpenSSH_9.6p1 Ubuntu-3\r\n',
          },
        ],
      },
      {
        id: 'ssh-kex',
        title: 'Diffie-Hellman Key Exchange (ECDH)',
        description:
          'Peers advertise supported algorithms in KEXINIT and run ephemeral curve25519-sha256 ECDH. The server signs the exchange hash with its host key (verified against known_hosts), and NEWKEYS activates chacha20-poly1305 encryption.',
        metadata: {
          KEX: 'curve25519-sha256',
          CIPHER: 'chacha20-poly1305@openssh.com',
          HOST_KEY: 'ssh-ed25519 (verified)',
        },
        packets: [
          {
            id: 'ssh-p6',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'TLS',
            label: 'KEXINIT + ECDH_INIT',
            info: 'SSH_MSG_KEXINIT + SSH_MSG_KEX_ECDH_INIT (curve25519 ephemeral pubkey)',
            sizeBytes: 1124,
            timeOffsetMs: 52,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.22', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 55910, dstPort: 22, flags: 'PSH, ACK', seq: 22, ack: 33, window: 65535 },
              l7: {
                protocol: 'SSH Key Exchange',
                summary: 'Algorithm negotiation + X25519 public share',
                fields: { KEX: 'curve25519-sha256', CIPHER: 'chacha20-poly1305', MSG: 'KEX_ECDH_INIT (30)' },
              },
            },
            payload: 'SSH_MSG_KEXINIT kex=curve25519-sha256 cipher=chacha20-poly1305 + KEX_ECDH_INIT',
          },
          {
            id: 'ssh-p7',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'TLS',
            label: 'ECDH_REPLY + NEWKEYS',
            info: 'SSH_MSG_KEX_ECDH_REPLY (HostKey + Sig) + SSH_MSG_NEWKEYS',
            sizeBytes: 312,
            timeOffsetMs: 74,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.22', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 22, dstPort: 55910, flags: 'PSH, ACK', seq: 33, ack: 1146, window: 65160 },
              l7: {
                protocol: 'SSH Key Exchange',
                summary: 'Host key verified & symmetric keys activated',
                fields: { HOST_SIG: 'ssh-ed25519 VALID', NEWKEYS: 'Active (chacha20-poly1305)' },
              },
            },
            payload: 'SSH_MSG_KEX_ECDH_REPLY hostkey=ssh-ed25519 + SSH_MSG_NEWKEYS',
          },
        ],
      },
      {
        id: 'ssh-auth',
        title: 'Public Key Auth (USERAUTH)',
        description:
          'Inside the newly encrypted tunnel, the client signs the session ID with its local ~/.ssh/id_ed25519 private key. The server verifies the signature against authorized_keys and returns USERAUTH_SUCCESS.',
        metadata: {
          METHOD: 'publickey (ssh-ed25519)',
          USER: 'ops@prod-01',
          PASSWORD_SENT: 'Never (challenge-response)',
        },
        packets: [
          {
            id: 'ssh-p8',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'SSH',
            label: 'USERAUTH (Ed25519 Sig)',
            info: 'Encrypted Packet: SSH_MSG_USERAUTH_REQUEST (user=ops, method=publickey)',
            sizeBytes: 348,
            timeOffsetMs: 82,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.22', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 55910, dstPort: 22, flags: 'PSH, ACK', seq: 1146, ack: 345, window: 65535 },
              l7: {
                protocol: 'SSH UserAuth (Encrypted)',
                summary: 'Ed25519 signature over session hash',
                fields: { USER: 'ops', METHOD: 'publickey', KEY_TYPE: 'ssh-ed25519' },
              },
            },
            payload: '[ENCRYPTED chacha20-poly1305] SSH_MSG_USERAUTH_REQUEST user=ops key=id_ed25519',
          },
          {
            id: 'ssh-p9',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'USERAUTH_SUCCESS',
            info: 'Encrypted Packet: SSH_MSG_USERAUTH_SUCCESS (52)',
            sizeBytes: 96,
            timeOffsetMs: 102,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.22', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 22, dstPort: 55910, flags: 'PSH, ACK', seq: 345, ack: 1494, window: 65160 },
              l7: {
                protocol: 'SSH UserAuth (Encrypted)',
                summary: 'Authentication granted for ops',
                fields: { MSG_CODE: '52 (USERAUTH_SUCCESS)', AUTH_STATUS: 'GRANTED' },
              },
            },
            payload: '[ENCRYPTED chacha20-poly1305] SSH_MSG_USERAUTH_SUCCESS',
          },
        ],
      },
      {
        id: 'ssh-shell',
        title: 'Encrypted Interactive Shell Channel',
        description:
          'The client opens a multiplexed "session" channel and allocates a PTY. Every keystroke and stdout byte travels inside AEAD-authenticated SSH_MSG_CHANNEL_DATA frames.',
        metadata: {
          CHANNEL: 'session (id=0, PTY xterm-256color)',
          ENCRYPTION: 'chacha20-poly1305 (AEAD)',
          COMMAND: 'uptime && uname -sr',
        },
        packets: [
          {
            id: 'ssh-p10',
            from: 'client',
            to: 'server',
            via: ['router'],
            protocol: 'SSH',
            label: 'CHANNEL_DATA (exec)',
            info: 'Encrypted Packet: SSH_MSG_CHANNEL_DATA [Encrypted stdin: "uptime"]',
            sizeBytes: 128,
            timeOffsetMs: 110,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.22', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 55910, dstPort: 22, flags: 'PSH, ACK', seq: 1494, ack: 441, window: 65535 },
              l7: {
                protocol: 'SSH Channel (Encrypted)',
                summary: 'Interactive PTY command payload',
                fields: { CHANNEL_ID: '0', PTY: 'xterm-256color', PAYLOAD: 'Encrypted stdin' },
              },
            },
            payload: '[ENCRYPTED chacha20-poly1305] SSH_MSG_CHANNEL_DATA ch=0 data="uptime\\n"',
          },
          {
            id: 'ssh-p11',
            from: 'server',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: 'CHANNEL_DATA (stdout)',
            info: 'Encrypted Packet: SSH_MSG_CHANNEL_DATA [Encrypted stdout: "up 42 days, load 0.12"]',
            sizeBytes: 176,
            timeOffsetMs: 130,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.22', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 22, dstPort: 55910, flags: 'PSH, ACK', seq: 441, ack: 1622, window: 65160 },
              l7: {
                protocol: 'SSH Channel (Encrypted)',
                summary: 'Encrypted remote shell stdout',
                fields: { CHANNEL_ID: '0', STDOUT: 'up 42 days, 0.12 load', MAC: 'Poly1305 OK' },
              },
            },
            payload: '[ENCRYPTED chacha20-poly1305] SSH_MSG_CHANNEL_DATA ch=0 stdout="15:15 up 42 days, load 0.12"',
          },
        ],
      },
    ],
  },
];
