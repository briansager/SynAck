export type ProtocolCategory = 'CORE' | 'APPLICATION' | 'SECURITY';

export type PacketProtocol = 'DNS' | 'TCP' | 'TLS' | 'HTTP' | 'RESPONSE';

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
}

export interface ProtocolStep {
  id: string;
  title: string;
  description: string;
  metadata: Record<string, string>;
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

export const PROTOCOLS: ProtocolDefinition[] = [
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
        icon: 'client',
        x: 0.13,
        y: 0.56,
      },
      {
        id: 'router',
        label: 'Router',
        sublabel: 'NAT Gateway',
        ip: '192.168.1.1',
        icon: 'router',
        x: 0.34,
        y: 0.56,
      },
      {
        id: 'internet',
        label: 'Internet',
        sublabel: 'ISP Backbone',
        ip: 'AS13335',
        icon: 'internet',
        x: 0.57,
        y: 0.56,
      },
      {
        id: 'dns',
        label: 'DNS Resolver',
        sublabel: 'Recursive',
        ip: '8.8.8.8',
        icon: 'dns',
        x: 0.57,
        y: 0.2,
      },
      {
        id: 'server',
        label: 'Web Server',
        sublabel: 'example.com',
        ip: '93.184.216.34',
        icon: 'server',
        x: 0.85,
        y: 0.56,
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
          },
        ],
      },
    ],
  },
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
        icon: 'client',
        x: 0.13,
        y: 0.56,
      },
      {
        id: 'router',
        label: 'Router',
        sublabel: 'NAT Gateway',
        ip: '192.168.1.1',
        icon: 'router',
        x: 0.34,
        y: 0.56,
      },
      {
        id: 'internet',
        label: 'Internet',
        sublabel: 'ISP Backbone',
        ip: 'AS13335',
        icon: 'internet',
        x: 0.57,
        y: 0.56,
      },
      {
        id: 'dns',
        label: 'DNS Resolver',
        sublabel: 'DoH / Recursive',
        ip: '1.1.1.1',
        icon: 'dns',
        x: 0.57,
        y: 0.2,
      },
      {
        id: 'server',
        label: 'Web Server',
        sublabel: 'secure.example.com',
        ip: '104.21.48.19',
        icon: 'server',
        x: 0.85,
        y: 0.56,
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
          },
        ],
      },
    ],
  },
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
        icon: 'client',
        x: 0.12,
        y: 0.54,
      },
      {
        id: 'resolver',
        label: 'DNS Resolver',
        sublabel: 'Recursive ISP',
        ip: '8.8.8.8',
        icon: 'dns',
        x: 0.42,
        y: 0.54,
      },
      {
        id: 'root',
        label: 'Root Server',
        sublabel: 'a.root-servers.net',
        ip: '198.41.0.4',
        icon: 'internet',
        x: 0.82,
        y: 0.2,
      },
      {
        id: 'tld',
        label: 'TLD Server',
        sublabel: '.com Registry',
        ip: '192.5.6.30',
        icon: 'router',
        x: 0.82,
        y: 0.54,
      },
      {
        id: 'auth',
        label: 'Auth Server',
        sublabel: 'ns1.example.com',
        ip: '199.43.135.53',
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
          },
        ],
      },
    ],
  },
];
