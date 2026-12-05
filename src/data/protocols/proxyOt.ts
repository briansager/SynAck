import { MAC, type ProtocolDefinition } from './types';

export const PROXY_OT_PROTOCOLS: ProtocolDefinition[] = [
  // 11. HTTP Proxy
  {
    id: 'http-proxy',
    name: 'HTTP Proxy',
    shortName: 'Forward Proxy / CONNECT',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'HTTP',
    summary:
      'Corporate forward proxy tunneling end-to-end encrypted HTTPS via HTTP CONNECT example.com:443 → 200 Connection Established.',
    nodes: [
      { id: 'client', label: 'Corp Laptop', sublabel: 'Browser', ip: '10.20.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'proxy', label: 'Corp Proxy', sublabel: 'Squid :8080', ip: '10.20.1.10', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'origin', label: 'Origin Server', sublabel: 'example.com :443', ip: '93.184.216.34', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'proxy' },
      { from: 'proxy', to: 'origin' },
    ],
    steps: [
      {
        id: 'proxy-connect',
        title: 'HTTP CONNECT Tunnel Setup (:8080)',
        description:
          'Instead of sending a plain GET, the browser asks the corporate proxy on port 8080 to open a raw TCP tunnel to example.com:443 via CONNECT. Once connected, the proxy replies 200 Connection Established.',
        metadata: { PROXY: '10.20.1.10:8080', METHOD: 'CONNECT example.com:443', TUNNEL: 'Opaque TCP Pipe' },
        packets: [
          {
            id: 'hp-p1',
            from: 'client',
            to: 'proxy',
            protocol: 'HTTP',
            label: 'CONNECT example.com:443',
            info: 'CONNECT example.com:443 HTTP/1.1 (Proxy-Authorization: Basic ...)',
            sizeBytes: 186,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.20.1.42', dstIp: '10.20.1.10', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 53808, dstPort: 8080, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'HTTP CONNECT', summary: 'Request blind TCP tunnel to :443', fields: { TARGET: 'example.com:443', PROXY_PORT: '8080' } },
            },
            payload: 'CONNECT example.com:443 HTTP/1.1\r\nHost: example.com:443\r\n\r\n',
          },
          {
            id: 'hp-p2',
            from: 'proxy',
            to: 'client',
            protocol: 'TCP',
            label: '200 Connection Established',
            info: 'HTTP/1.1 200 Connection Established (Tunnel ready for TLS)',
            sizeBytes: 98,
            timeOffsetMs: 22,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.20.1.10', dstIp: '10.20.1.42', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 8080, dstPort: 53808, flags: 'PSH, ACK', seq: 1, ack: 187, window: 65160 },
              l7: { protocol: 'HTTP 200 Tunnel', summary: 'Proxy switches to blind byte relay', fields: { STATUS: '200 Connection Established' } },
            },
            payload: 'HTTP/1.1 200 Connection Established\r\n\r\n',
          },
        ],
      },
      {
        id: 'proxy-tls',
        title: 'End-to-End Tunneled TLS Traffic',
        description:
          'The browser performs a full TLS 1.3 handshake directly with example.com through the proxy pipe. The proxy forwards encrypted bytes blindly without seeing plaintext HTTP.',
        metadata: { PRIVACY: 'End-to-End TLS 1.3', PROXY_VISIBILITY: 'SNI / Hostname only' },
        packets: [
          {
            id: 'hp-p3',
            from: 'client',
            to: 'origin',
            via: ['proxy'],
            protocol: 'TLS',
            label: 'Tunneled TLS 1.3',
            info: 'Encrypted TLSv1.3 Application Data relayed transparently via :8080',
            sizeBytes: 640,
            timeOffsetMs: 42,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.20.1.10', dstIp: '93.184.216.34', ttl: 63, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 49812, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'Tunneled TLS 1.3', summary: 'End-to-end encrypted through proxy', fields: { TUNNEL: 'ACTIVE', CIPHER: 'AES-256-GCM' } },
            },
            payload: '[TUNNELED TLS 1.3 CIPHERTEXT via HTTP Proxy :8080]',
          },
        ],
      },
    ],
  },

  // 12. SOCKS5
  {
    id: 'socks5',
    name: 'SOCKS5',
    shortName: 'SOCKS5 / RFC 1928',
    category: 'APPLICATION',
    osiLayer: 5,
    accent: 'TLS',
    summary:
      'Protocol-agnostic Layer 5 socket proxy supporting TCP and UDP relaying (Greeting/Auth → CMD CONNECT → Succeeded → Relayed Stream).',
    nodes: [
      { id: 'client', label: 'Client App', sublabel: 'SOCKS5 Client', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'socks', label: 'SOCKS5 Server', sublabel: 'TCP :1080', ip: '198.51.100.80', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'target', label: 'Target Service', sublabel: 'db.internal :5432', ip: '10.99.0.15', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'socks' },
      { from: 'socks', to: 'target' },
    ],
    steps: [
      {
        id: 'socks-auth',
        title: 'SOCKS5 Greeting & CMD CONNECT',
        description:
          'Unlike HTTP Proxy, SOCKS5 works for any TCP/UDP protocol (SSH, PostgreSQL, games). The client negotiates auth method (0x02 User/Pass) and sends CMD=0x01 (CONNECT) with target IP and port.',
        metadata: { PORT: 'TCP :1080', VERSION: '0x05 (SOCKS5)', CMD: '0x01 (CONNECT)' },
        packets: [
          {
            id: 's5-p1',
            from: 'client',
            to: 'socks',
            protocol: 'TLS',
            label: 'SOCKS5 Greeting + CONNECT',
            info: 'VER=5 AUTH=OK → CMD=CONNECT DST=10.99.0.15:5432',
            sizeBytes: 84,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '198.51.100.80', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 51080, dstPort: 1080, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'SOCKS5 CONNECT', summary: 'Connect to 10.99.0.15:5432', fields: { VER: '0x05', CMD: '0x01 (CONNECT)', DST: '10.99.0.15:5432' } },
            },
            payload: '05 01 00 01 0a 63 00 0f 15 38 [SOCKS5 CONNECT 10.99.0.15:5432]',
          },
          {
            id: 's5-p2',
            from: 'socks',
            to: 'client',
            protocol: 'TCP',
            label: 'REP=0x00 Succeeded',
            info: 'SOCKS5 Reply REP=0x00 (Succeeded) — Raw TCP relay active',
            sizeBytes: 76,
            timeOffsetMs: 18,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.80', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 1080, dstPort: 51080, flags: 'PSH, ACK', seq: 1, ack: 85, window: 65160 },
              l7: { protocol: 'SOCKS5 Reply', summary: 'REP=0x00 Succeeded', fields: { REP: '0x00 (Succeeded)', BND_PORT: '41200' } },
            },
            payload: '05 00 00 01 c6 33 64 50 a0 f0 [SOCKS5 SUCCEEDED]',
          },
        ],
      },
      {
        id: 'socks-relay',
        title: 'Protocol-Agnostic Relayed Stream',
        description:
          'All subsequent application bytes (such as PostgreSQL queries) flow transparently through the SOCKS5 server with zero HTTP header rewriting.',
        metadata: { PROTOCOL: 'Any TCP/UDP (PostgreSQL :5432)', OVERHEAD: '0 bytes after handshake' },
        packets: [
          {
            id: 's5-p3',
            from: 'client',
            to: 'target',
            via: ['socks'],
            protocol: 'RESPONSE',
            label: 'Relayed TCP Stream',
            info: 'Transparent TCP relay → 10.99.0.15:5432 [SELECT now();]',
            sizeBytes: 142,
            timeOffsetMs: 36,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.80', dstIp: '10.99.0.15', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 41200, dstPort: 5432, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'Relayed Stream', summary: 'Arbitrary TCP payload relayed', fields: { TARGET_PORT: '5432' } },
            },
            payload: '[SOCKS5 RELAYED STREAM: SELECT now();]',
          },
        ],
      },
    ],
  },

  // 13. Reverse Proxy
  {
    id: 'reverse-proxy',
    name: 'Reverse Proxy',
    shortName: 'NGINX / Edge LB',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'WS',
    summary:
      'Edge TLS 1.3 termination and L7 load balancing forwarding plain internal HTTP with X-Forwarded-For headers to upstream application servers.',
    nodes: [
      { id: 'client', label: 'Public Client', sublabel: 'HTTPS :443', ip: '203.0.113.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'edge', label: 'NGINX Edge', sublabel: 'TLS Offload + LB', ip: '104.21.48.19', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'app', label: 'Upstream App', sublabel: '10.0.1.12 :3000', ip: '10.0.1.12', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'edge' },
      { from: 'edge', to: 'app' },
    ],
    steps: [
      {
        id: 'rp-tls',
        title: 'Edge TLS 1.3 Termination',
        description:
          'The public client sends an encrypted HTTPS request to NGINX on port 443. NGINX terminates TLS 1.3 at the edge, inspects routing rules, and selects a healthy upstream backend.',
        metadata: { PUBLIC_PORT: 'HTTPS :443 (TLS 1.3)', ALGORITHM: 'Least-Connections LB' },
        packets: [
          {
            id: 'rp-p1',
            from: 'client',
            to: 'edge',
            protocol: 'TLS',
            label: 'HTTPS GET /api/v1',
            info: 'TLSv1.3 Encrypted GET /api/v1 → NGINX Edge (:443)',
            sizeBytes: 420,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.42', dstIp: '104.21.48.19', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 59443, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'HTTPS Edge Request', summary: 'TLS terminated at NGINX', fields: { TLS: '1.3', PATH: '/api/v1' } },
            },
            payload: 'GET /api/v1 HTTP/2\r\nHost: api.synack.dev [TLS 1.3 Terminated at Edge]',
          },
        ],
      },
      {
        id: 'rp-upstream',
        title: 'Internal Forward (X-Forwarded-For) & Response',
        description:
          'NGINX forwards the decrypted HTTP request over the private VPC to Upstream App (:3000), injecting X-Forwarded-For: 203.0.113.42 so the app knows the real client IP, then re-encrypts the 200 OK reply.',
        metadata: { UPSTREAM: '10.0.1.12:3000', INJECTED_HDR: 'X-Forwarded-For: 203.0.113.42' },
        packets: [
          {
            id: 'rp-p2',
            from: 'edge',
            to: 'app',
            protocol: 'WS',
            label: 'HTTP + X-Forwarded-For',
            info: 'GET /api/v1 HTTP/1.1 (X-Forwarded-For: 203.0.113.42, X-Forwarded-Proto: https)',
            sizeBytes: 380,
            timeOffsetMs: 12,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.0.1.1', dstIp: '10.0.1.12', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 42110, dstPort: 3000, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'Upstream Proxy HTTP', summary: 'VPC internal request with XFF', fields: { 'X-Forwarded-For': '203.0.113.42', 'X-Forwarded-Proto': 'https' } },
            },
            payload: 'GET /api/v1 HTTP/1.1\r\nX-Forwarded-For: 203.0.113.42\r\nX-Forwarded-Proto: https',
          },
          {
            id: 'rp-p3',
            from: 'app',
            to: 'client',
            via: ['edge'],
            protocol: 'RESPONSE',
            label: '200 OK (TLS Re-encrypted)',
            info: 'Upstream 200 OK JSON → NGINX caches/compresses → TLS 1.3 to Client',
            sizeBytes: 860,
            timeOffsetMs: 32,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.21.48.19', dstIp: '203.0.113.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 59443, flags: 'PSH, ACK', seq: 1, ack: 421, window: 65160 },
              l7: { protocol: 'Reverse Proxy Reply', summary: '200 OK JSON (Brotli + TLS 1.3)', fields: { STATUS: '200 OK', UPSTREAM_TIME: '8 ms' } },
            },
            payload: 'HTTP/2 200 OK\r\nX-Cache: MISS\r\n\r\n{"ok":true,"node":"app-01"}',
          },
        ],
      },
    ],
  },

  // 14. Modbus
  {
    id: 'modbus',
    name: 'Modbus',
    shortName: 'Modbus TCP / OT',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'SSH',
    summary:
      'Industrial OT/SCADA protocol over TCP port 502 allowing PLCs to read telemetry registers (FC03) and write actuator setpoints (FC06) on factory sensors.',
    nodes: [
      { id: 'plc', label: 'SCADA Master', sublabel: 'HMI / PLC', ip: '10.50.0.10', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'switch', label: 'OT Switch', sublabel: 'Modbus :502', ip: '10.50.0.1', mac: MAC.switchL2, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'rtu', label: 'Sensor RTU', sublabel: 'Unit ID 0x01', ip: '10.50.0.51', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'plc', to: 'switch' },
      { from: 'switch', to: 'rtu' },
    ],
    steps: [
      {
        id: 'modbus-fc03',
        title: 'FC03: Read Holding Registers (Telemetry)',
        description:
          'The SCADA Master sends a compact 12-byte Modbus TCP MBAP frame (Function Code 0x03) to port 502 requesting 2 holding registers (Temperature & Pressure) from Unit ID 1.',
        metadata: { PORT: 'TCP :502', FUNCTION: 'FC03 (Read Holding Regs)', UNIT_ID: '0x01' },
        packets: [
          {
            id: 'mb-p1',
            from: 'plc',
            to: 'rtu',
            via: ['switch'],
            protocol: 'SSH',
            label: 'FC03 Read Regs 40001..2',
            info: 'Modbus TCP Tx=0x0001 Unit=1 FC=03 StartAddr=0 Qty=2',
            sizeBytes: 66,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.50.0.10', dstIp: '10.50.0.51', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 50502, dstPort: 502, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'Modbus TCP FC03', summary: 'Read 2 holding registers', fields: { TX_ID: '0x0001', UNIT_ID: '1', FC: '0x03', QTY: '2' } },
            },
            payload: '00 01 00 00 00 06 01 03 00 00 00 02 [FC03 Read 40001-40002]',
          },
          {
            id: 'mb-p2',
            from: 'rtu',
            to: 'plc',
            via: ['switch'],
            protocol: 'RESPONSE',
            label: 'Regs: 72.4°C / 4.2 bar',
            info: 'Modbus TCP FC=03 Resp: Reg[0]=0x02d4 (72.4°C), Reg[1]=0x002a (4.2 bar)',
            sizeBytes: 67,
            timeOffsetMs: 8,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.50.0.51', dstIp: '10.50.0.10', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 502, dstPort: 50502, flags: 'PSH, ACK', seq: 1, ack: 13, window: 65160 },
              l7: { protocol: 'Modbus FC03 Data', summary: 'Temp=72.4°C, Pressure=4.2 bar', fields: { REG_40001: '724 (72.4°C)', REG_40002: '42 (4.2 bar)' } },
            },
            payload: '00 01 00 00 00 07 01 03 04 02 d4 00 2a [72.4C, 4.2 bar]',
          },
        ],
      },
      {
        id: 'modbus-fc06',
        title: 'FC06: Write Single Register (Actuator Setpoint)',
        description:
          'To adjust a cooling valve, SCADA sends Function Code 0x06 writing setpoint 650 (65.0%) to Register 40010. The RTU applies the command and echoes the exact frame to confirm.',
        metadata: { FUNCTION: 'FC06 (Write Single Reg)', REGISTER: '40010 = 650 (65.0%)', ENCRYPTION: 'None (Isolated OT VLAN)' },
        packets: [
          {
            id: 'mb-p3',
            from: 'plc',
            to: 'rtu',
            via: ['switch'],
            protocol: 'SSH',
            label: 'FC06 Write Reg 40010=650',
            info: 'Modbus TCP Tx=0x0002 FC=06 Write Reg 40010 Value=650 (Valve 65%)',
            sizeBytes: 66,
            timeOffsetMs: 18,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.50.0.10', dstIp: '10.50.0.51', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 50502, dstPort: 502, flags: 'PSH, ACK', seq: 13, ack: 14, window: 65535 },
              l7: { protocol: 'Modbus TCP FC06', summary: 'Write valve setpoint 65.0%', fields: { FC: '0x06', REG: '40010', VALUE: '650' } },
            },
            payload: '00 02 00 00 00 06 01 06 00 0a 02 8a [FC06 Reg 40010 = 650]',
          },
        ],
      },
    ],
  },
];
