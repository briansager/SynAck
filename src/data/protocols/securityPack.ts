import { MAC, type ProtocolDefinition } from './types';

export const SECURITY_MODERN_PACK: ProtocolDefinition[] = [
  // 1. WireGuard
  {
    id: 'wireguard',
    name: 'WireGuard',
    shortName: 'WireGuard VPN',
    category: 'SECURITY',
    osiLayer: 3,
    accent: 'TLS',
    summary:
      'Ultra-fast modern kernel VPN over UDP :51820 using Noise_IKpsk2 1-RTT handshake, Curve25519 keys, and ChaCha20-Poly1305 encrypted IP tunnels.',
    nodes: [
      { id: 'client', label: 'VPN Client', sublabel: 'wg0 (10.8.0.2)', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'inet', label: 'Internet', sublabel: 'UDP :51820', ip: 'AS13335', mac: MAC.internet, icon: 'internet', x: 0.48, y: 0.48 },
      { id: 'vpn', label: 'WireGuard Peer', sublabel: 'wg0 (10.8.0.1)', ip: '198.51.100.20', mac: MAC.server, icon: 'router', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'inet' },
      { from: 'inet', to: 'vpn' },
    ],
    steps: [
      {
        id: 'wg-handshake',
        title: 'Noise_IK 1-RTT Handshake (Curve25519)',
        description:
          'WireGuard has zero cipher negotiation—every peer uses Curve25519, BLAKE2s, and ChaCha20-Poly1305. A single Handshake Initiation and Response establishes ephemeral session keys in 1 RTT.',
        metadata: { PORT: 'UDP :51820', CIPHER: 'ChaCha20-Poly1305', HANDSHAKE: '1-RTT Noise_IK' },
        packets: [
          {
            id: 'wg-p1',
            from: 'client',
            to: 'vpn',
            via: ['inet'],
            protocol: 'TLS',
            label: 'WG Initiation (148B)',
            info: 'WireGuard Handshake Initiation (Type=1, Curve25519 ephemeral + MAC)',
            sizeBytes: 190,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '198.51.100.20', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51820, dstPort: 51820, length: 156 },
              l7: { protocol: 'WireGuard Noise_IK', summary: 'Handshake Initiation (148B)', fields: { TYPE: '0x01', KEX: 'Curve25519' } },
            },
            payload: 'WG-INIT type=1 sender=0x4a91c02e ephem=x25519 [148B NOISE_IK]',
          },
          {
            id: 'wg-p2',
            from: 'vpn',
            to: 'client',
            via: ['inet'],
            protocol: 'RESPONSE',
            label: 'WG Response (92B)',
            info: 'WireGuard Handshake Response (Type=2, Session keys active)',
            sizeBytes: 134,
            timeOffsetMs: 18,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.20', dstIp: '192.168.1.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51820, dstPort: 51820, length: 100 },
              l7: { protocol: 'WireGuard Noise_IK', summary: 'Handshake Response — Tunnel UP', fields: { TYPE: '0x02', CIPHER: 'ChaCha20-Poly1305' } },
            },
            payload: 'WG-RESP type=2 receiver=0x4a91c02e [92B SESSION ACTIVE]',
          },
        ],
      },
      {
        id: 'wg-data',
        title: 'Encrypted IP-in-UDP Tunnel Data',
        description:
          'Inner IPv4/IPv6 packets from wg0 (10.8.0.2) are AEAD-encrypted and encapsulated in minimal 32-byte WireGuard Transport Data headers.',
        metadata: { INNER_TUNNEL: '10.8.0.2 → 10.8.0.1', OVERHEAD: '32 bytes' },
        packets: [
          {
            id: 'wg-p3',
            from: 'client',
            to: 'vpn',
            via: ['inet'],
            protocol: 'TLS',
            label: 'WG Data (ChaCha20)',
            info: 'WireGuard Transport Data (Type=4, Counter=0, Encrypted inner IP packet)',
            sizeBytes: 1280,
            timeOffsetMs: 28,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '198.51.100.20', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51820, dstPort: 51820, length: 1246 },
              l7: { protocol: 'WireGuard Transport', summary: 'AEAD-encrypted inner IP packet', fields: { COUNTER: '0', AUTH_TAG: 'Poly1305 16B' } },
            },
            payload: 'WG-DATA type=4 counter=0 [CHACHA20-POLY1305 INNER IP PACKET]',
          },
        ],
      },
    ],
  },

  // 2. IPsec
  {
    id: 'ipsec',
    name: 'IPsec',
    shortName: 'IKEv2 / ESP',
    category: 'SECURITY',
    osiLayer: 3,
    accent: 'SSH',
    summary:
      'Enterprise site-to-site VPN suite using IKEv2 (UDP :500/:4500) to negotiate Security Associations and ESP (Protocol 50) to encrypt IP payloads.',
    nodes: [
      { id: 'gwA', label: 'Branch FW', sublabel: '10.1.0.0/16', ip: '203.0.113.10', mac: MAC.router, icon: 'router', x: 0.14, y: 0.7 },
      { id: 'inet', label: 'WAN Backbone', sublabel: 'IKEv2 + ESP', ip: 'AS13335', mac: MAC.internet, icon: 'internet', x: 0.48, y: 0.48 },
      { id: 'gwB', label: 'HQ VPN GW', sublabel: '10.2.0.0/16', ip: '198.51.100.25', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'gwA', to: 'inet' },
      { from: 'inet', to: 'gwB' },
    ],
    steps: [
      {
        id: 'ipsec-ike',
        title: 'IKEv2 SA_INIT & IKE_AUTH',
        description:
          'Branch and HQ firewalls negotiate Diffie-Hellman keys and cipher suites over UDP :500 in IKE_SA_INIT, then mutually authenticate certificates in IKE_AUTH to install Child SAs.',
        metadata: { CONTROL: 'IKEv2 (UDP :500 / :4500)', CIPHER: 'AES-256-GCM', MODE: 'Tunnel Mode' },
        packets: [
          {
            id: 'ipsec-p1',
            from: 'gwA',
            to: 'gwB',
            via: ['inet'],
            protocol: 'SSH',
            label: 'IKE_SA_INIT + IKE_AUTH',
            info: 'IKEv2 SA_INIT (DH Group 19) + IKE_AUTH (Mutual Certs Verified)',
            sizeBytes: 620,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.10', dstIp: '198.51.100.25', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 500, dstPort: 500, length: 586 },
              l7: { protocol: 'IKEv2 Handshake', summary: 'Negotiate IPsec Security Associations', fields: { DH_GROUP: '19 (ECP-256)', AUTH: 'X.509 Cert' } },
            },
            payload: 'IKEv2 SA_INIT dh=ecp256 + IKE_AUTH child_sa=ESP_AES256_GCM',
          },
          {
            id: 'ipsec-p2',
            from: 'gwB',
            to: 'gwA',
            via: ['inet'],
            protocol: 'RESPONSE',
            label: 'IKE_AUTH OK (SPI=0xc91a)',
            info: 'IKEv2 Child SA Installed (ESP SPI=0xc91a0422)',
            sizeBytes: 412,
            timeOffsetMs: 24,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.25', dstIp: '203.0.113.10', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 500, dstPort: 500, length: 378 },
              l7: { protocol: 'IKEv2 Response', summary: 'ESP Tunnel SA active', fields: { SPI: '0xc91a0422', MODE: 'Tunnel' } },
            },
            payload: 'IKEv2 AUTH_OK spi=0xc91a0422 subnets=10.1.0.0/16<->10.2.0.0/16',
          },
        ],
      },
      {
        id: 'ipsec-esp',
        title: 'ESP Encrypted Site-to-Site Tunnel',
        description:
          'Corporate traffic between 10.1.0.0/16 and 10.2.0.0/16 is encapsulated inside IPsec ESP (IP Protocol 50) with AES-256-GCM confidentiality and anti-replay sequence numbers.',
        metadata: { DATA_PROTO: 'ESP (IP Proto 50)', SPI: '0xc91a0422', ANTI_REPLAY: 'Enabled' },
        packets: [
          {
            id: 'ipsec-p3',
            from: 'gwA',
            to: 'gwB',
            via: ['inet'],
            protocol: 'TLS',
            label: 'ESP Tunnel (SPI 0xc91a)',
            info: 'IPsec ESP SPI=0xc91a0422 Seq=1 [Encrypted 10.1.4.20 → 10.2.8.15]',
            sizeBytes: 1340,
            timeOffsetMs: 42,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '203.0.113.10', dstIp: '198.51.100.25', ttl: 64, protocol: 'ESP (50)' },
              l4: { protocol: 'UDP', srcPort: 4500, dstPort: 4500, length: 1306 },
              l7: { protocol: 'IPsec ESP', summary: 'Encrypted inner corporate packet', fields: { SPI: '0xc91a0422', SEQ: '1', CIPHER: 'AES-256-GCM' } },
            },
            payload: 'ESP spi=0xc91a0422 seq=1 [ENCRYPTED 10.1.4.20 -> 10.2.8.15]',
          },
        ],
      },
    ],
  },

  // 3. OpenVPN
  {
    id: 'openvpn',
    name: 'OpenVPN',
    shortName: 'OpenVPN / TLS',
    category: 'SECURITY',
    osiLayer: 4,
    accent: 'QUIC',
    summary:
      'Battle-tested SSL/TLS VPN over UDP :1194 (or TCP :443) establishing a TLS control channel for key exchange and an AES-GCM TUN data channel.',
    nodes: [
      { id: 'client', label: 'VPN Client', sublabel: 'tun0 (10.9.0.6)', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'inet', label: 'ISP WAN', sublabel: 'UDP :1194', ip: 'AS13335', mac: MAC.internet, icon: 'internet', x: 0.48, y: 0.48 },
      { id: 'ovpn', label: 'OpenVPN Server', sublabel: 'vpn.corp.io :1194', ip: '198.51.100.94', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'inet' },
      { from: 'inet', to: 'ovpn' },
    ],
    steps: [
      {
        id: 'ovpn-tls',
        title: 'Control Channel: HARD_RESET & TLS Mutual Auth',
        description:
          'OpenVPN initiates a session over UDP :1194 with P_CONTROL_HARD_RESET_CLIENT_V2, runs a full TLS 1.3 handshake with client/server certificates, and pushes virtual IP 10.9.0.6.',
        metadata: { PORT: 'UDP :1194', CONTROL: 'TLS 1.3 Mutual Certs', VIRTUAL_IP: '10.9.0.6/24' },
        packets: [
          {
            id: 'ovpn-p1',
            from: 'client',
            to: 'ovpn',
            via: ['inet'],
            protocol: 'QUIC',
            label: 'HARD_RESET + TLS Auth',
            info: 'OpenVPN P_CONTROL_HARD_RESET_CLIENT_V2 + TLSv1.3 ClientHello',
            sizeBytes: 512,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '198.51.100.94', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51194, dstPort: 1194, length: 478 },
              l7: { protocol: 'OpenVPN Control', summary: 'TLS control channel setup', fields: { OPCODE: 'P_CONTROL_HARD_RESET_V2', TLS_CRYPT: 'Enabled' } },
            },
            payload: 'OVPN-CTRL opcode=HARD_RESET_CLIENT_V2 + TLS1.3 ClientHello',
          },
          {
            id: 'ovpn-p2',
            from: 'ovpn',
            to: 'client',
            via: ['inet'],
            protocol: 'RESPONSE',
            label: 'PUSH_REPLY (10.9.0.6)',
            info: 'OpenVPN PUSH_REPLY ifconfig 10.9.0.6, route-gateway 10.9.0.1, cipher AES-256-GCM',
            sizeBytes: 348,
            timeOffsetMs: 26,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.94', dstIp: '192.168.1.42', ttl: 58, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 1194, dstPort: 51194, length: 314 },
              l7: { protocol: 'OpenVPN PUSH_REPLY', summary: 'Assign tun0 IP 10.9.0.6', fields: { TUN_IP: '10.9.0.6', CIPHER: 'AES-256-GCM' } },
            },
            payload: 'OVPN-PUSH ifconfig=10.9.0.6 gw=10.9.0.1 cipher=AES-256-GCM',
          },
        ],
      },
      {
        id: 'ovpn-data',
        title: 'P_DATA_V2 Encrypted Tunnel Traffic',
        description:
          'All routed traffic enters tun0 and is encrypted via AES-256-GCM inside P_DATA_V2 frames with DCO (Data Channel Offload) kernel acceleration.',
        metadata: { DATA_OPCODE: 'P_DATA_V2 (0x09)', CIPHER: 'AES-256-GCM' },
        packets: [
          {
            id: 'ovpn-p3',
            from: 'client',
            to: 'ovpn',
            via: ['inet'],
            protocol: 'TLS',
            label: 'P_DATA_V2 (AES-GCM)',
            info: 'OpenVPN P_DATA_V2 PeerID=4 [Encrypted VPN payload]',
            sizeBytes: 1290,
            timeOffsetMs: 42,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '198.51.100.94', ttl: 64, protocol: 'UDP (17)' },
              l4: { protocol: 'UDP', srcPort: 51194, dstPort: 1194, length: 1256 },
              l7: { protocol: 'OpenVPN P_DATA_V2', summary: 'Encrypted tun0 traffic', fields: { PEER_ID: '4', CIPHER: 'AES-256-GCM' } },
            },
            payload: 'OVPN-DATA-V2 peer_id=4 [AES-256-GCM ENCRYPTED TUN FRAME]',
          },
        ],
      },
    ],
  },

  // 4. OAuth 2.0 / OIDC
  {
    id: 'oauth2',
    name: 'OAuth 2.0',
    shortName: 'OAuth 2.0 / PKCE',
    category: 'SECURITY',
    osiLayer: 7,
    accent: 'TLS',
    summary:
      'Delegated authorization & SSO using Authorization Code + PKCE (Authorize → Auth Code → Token Exchange → Bearer JWT API Call).',
    nodes: [
      { id: 'browser', label: 'User Browser', sublabel: 'SPA + PKCE', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.12, y: 0.7 },
      { id: 'idp', label: 'Identity Provider', sublabel: 'auth.idp.io', ip: '104.18.20.5', mac: MAC.dns, icon: 'server', x: 0.5, y: 0.24 },
      { id: 'api', label: 'Resource API', sublabel: 'api.app.io', ip: '172.67.40.12', mac: MAC.server, icon: 'server', x: 0.86, y: 0.68 },
    ],
    links: [
      { from: 'browser', to: 'idp' },
      { from: 'browser', to: 'api' },
    ],
    steps: [
      {
        id: 'oauth-auth',
        title: 'Authorization Request (PKCE) → Auth Code',
        description:
          'The SPA generates a secret code_verifier, hashes it to code_challenge (S256), and redirects the user to the Identity Provider. After login & consent, the IdP returns a short-lived authorization code.',
        metadata: { FLOW: 'Auth Code + PKCE (S256)', SCOPE: 'openid profile email' },
        packets: [
          {
            id: 'oa-p1',
            from: 'browser',
            to: 'idp',
            protocol: 'TLS',
            label: 'GET /authorize (PKCE)',
            info: 'GET /authorize?response_type=code&code_challenge=E9Mel...&scope=openid',
            sizeBytes: 486,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.18.20.5', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 56443, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'OAuth 2.0 Authorize', summary: 'PKCE S256 login request', fields: { RESPONSE_TYPE: 'code', CHALLENGE_METHOD: 'S256' } },
            },
            payload: 'GET /authorize?response_type=code&client_id=synack&code_challenge_method=S256',
          },
          {
            id: 'oa-p2',
            from: 'idp',
            to: 'browser',
            protocol: 'RESPONSE',
            label: '302 ?code=SplxlO...',
            info: '302 Found → /callback?code=SplxlOBeZQQYbYS6WxSbIA',
            sizeBytes: 312,
            timeOffsetMs: 24,
            headers: {
              l2: { srcMac: MAC.dns, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '104.18.20.5', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 443, dstPort: 56443, flags: 'PSH, ACK', seq: 1, ack: 487, window: 65160 },
              l7: { protocol: 'OAuth 2.0 Auth Code', summary: 'Single-use code issued', fields: { CODE: 'SplxlOBeZQQ...', TTL: '60s' } },
            },
            payload: 'HTTP/2 302 Found\r\nLocation: https://app.io/callback?code=SplxlOBeZQQ',
          },
        ],
      },
      {
        id: 'oauth-token',
        title: 'Token Exchange (JWT) & Bearer API Call',
        description:
          'The client proves possession of the original code_verifier at /oauth/token to receive a signed RS256 Access Token (JWT), then calls the Resource API with Authorization: Bearer <jwt>.',
        metadata: { TOKEN_TYPE: 'JWT (RS256 Signed)', HEADER: 'Authorization: Bearer eyJ...' },
        packets: [
          {
            id: 'oa-p3',
            from: 'browser',
            to: 'idp',
            protocol: 'TLS',
            label: 'POST /token (verifier)',
            info: 'POST /oauth/token (grant_type=authorization_code, code_verifier=...) → JWT',
            sizeBytes: 540,
            timeOffsetMs: 38,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.18.20.5', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 56443, dstPort: 443, flags: 'PSH, ACK', seq: 487, ack: 313, window: 65535 },
              l7: { protocol: 'OAuth Token Exchange', summary: 'Exchange code + verifier for JWT', fields: { GRANT_TYPE: 'authorization_code', ALG: 'RS256' } },
            },
            payload: 'POST /oauth/token grant_type=authorization_code code=SplxlO... -> access_token=eyJhbGci...',
          },
          {
            id: 'oa-p4',
            from: 'browser',
            to: 'api',
            protocol: 'TCP',
            label: 'GET /me (Bearer JWT)',
            info: 'GET /api/me (Authorization: Bearer eyJhbGciOiJSUzI1NiJ9...) → 200 OK',
            sizeBytes: 680,
            timeOffsetMs: 58,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '172.67.40.12', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 56500, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'Bearer API Request', summary: 'JWT signature verified via JWKS', fields: { AUTH: 'Bearer eyJ...', STATUS: '200 OK' } },
            },
            payload: 'GET /api/me HTTP/2\r\nAuthorization: Bearer eyJhbGciOiJSUzI1NiJ9...',
          },
        ],
      },
    ],
  },

  // 5. mTLS (Mutual TLS)
  {
    id: 'mtls',
    name: 'mTLS',
    shortName: 'Mutual TLS / Zero-Trust',
    category: 'SECURITY',
    osiLayer: 6,
    accent: 'TLS',
    summary:
      'Zero-Trust bidirectional TLS 1.3 authentication where both Service A and Service B present and verify X.509 certificates before exchanging data.',
    nodes: [
      { id: 'svcA', label: 'Service A', sublabel: 'SPIFFE Client Cert', ip: '10.42.1.10', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'mesh', label: 'Service Mesh', sublabel: 'Envoy Sidecar', ip: '10.42.0.1', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'svcB', label: 'Service B', sublabel: 'SPIFFE Server Cert', ip: '10.42.2.20', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'svcA', to: 'mesh' },
      { from: 'mesh', to: 'svcB' },
    ],
    steps: [
      {
        id: 'mtls-handshake',
        title: 'Bidirectional X.509 Certificate Verification',
        description:
          'Service B sends its server cert PLUS a CertificateRequest. Service A responds with its own signed client X.509 certificate and CertificateVerify signature—establishing cryptographic zero-trust identity on both sides.',
        metadata: { TRUST_MODEL: 'Zero-Trust mTLS', IDENTITY: 'SPIFFE X.509 SVID', CIPHER: 'TLS_AES_256_GCM_SHA384' },
        packets: [
          {
            id: 'mtls-p1',
            from: 'svcB',
            to: 'svcA',
            via: ['mesh'],
            protocol: 'TLS',
            label: 'ServerCert + CertRequest',
            info: 'TLSv1.3 ServerHello, Certificate, CertificateRequest (Require Client Cert)',
            sizeBytes: 2140,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.42.2.20', dstIp: '10.42.1.10', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 8443, dstPort: 54844, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65160 },
              l7: { protocol: 'mTLS Server Flight', summary: 'Server cert + demand client cert', fields: { CERT_REQ: 'Mandatory', CA: 'Mesh Root CA' } },
            },
            payload: 'TLS1.3 ServerHello + ServerCert + CertificateRequest(ca=MeshRootCA)',
          },
          {
            id: 'mtls-p2',
            from: 'svcA',
            to: 'svcB',
            via: ['mesh'],
            protocol: 'TCP',
            label: 'ClientCert + CertVerify',
            info: 'TLSv1.3 Client Certificate (spiffe://prod/svc-a) + CertificateVerify + Finished',
            sizeBytes: 1860,
            timeOffsetMs: 16,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.42.1.10', dstIp: '10.42.2.20', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 54844, dstPort: 8443, flags: 'PSH, ACK', seq: 1, ack: 2141, window: 65535 },
              l7: { protocol: 'mTLS Client Proof', summary: 'Mutual cryptographic identity verified', fields: { SPIFFE_ID: 'spiffe://prod/svc-a', VERIFIED: 'PASS' } },
            },
            payload: 'TLS1.3 ClientCert(spiffe://prod/svc-a) + CertificateVerify + Finished',
          },
        ],
      },
    ],
  },

  // 6. Wi-Fi (WPA3-SAE)
  {
    id: 'wifi-wpa3',
    name: 'Wi-Fi (WPA3)',
    shortName: '802.11ax / WPA3',
    category: 'SECURITY',
    osiLayer: 2,
    accent: 'SSH',
    summary:
      'Modern wireless security using WPA3 Simultaneous Authentication of Equals (SAE Dragonfly) resistant to offline dictionary attacks, followed by 4-way PTK handshake.',
    nodes: [
      { id: 'sta', label: 'Laptop STA', sublabel: 'Wi-Fi 6E Radio', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.16, y: 0.68 },
      { id: 'ap', label: 'Wi-Fi 6 AP', sublabel: 'SSID: SynAck-5G', ip: '192.168.1.1', mac: MAC.router, icon: 'router', x: 0.8, y: 0.34 },
    ],
    links: [{ from: 'sta', to: 'ap' }],
    steps: [
      {
        id: 'wpa3-sae',
        title: 'WPA3-SAE Dragonfly (Commit & Confirm)',
        description:
          'Unlike WPA2-PSK, WPA3 uses a zero-knowledge Dragonfly handshake (SAE Commit & Confirm) so an eavesdropper cannot capture a hash to crack the Wi-Fi password offline.',
        metadata: { STANDARD: 'IEEE 802.11ax (Wi-Fi 6)', AUTH: 'WPA3-SAE (Dragonfly)', FORWARD_SECRECY: 'Enabled' },
        packets: [
          {
            id: 'w3-p1',
            from: 'sta',
            to: 'ap',
            protocol: 'SSH',
            label: 'SAE Commit (ECC P-256)',
            info: '802.11 Auth: WPA3-SAE Commit (Scalar + Elliptic Curve Element)',
            sizeBytes: 128,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '802.11 Mgmt' },
              l3: { version: 'L2', srcIp: '0.0.0.0', dstIp: '0.0.0.0', ttl: 1, protocol: '802.11 SAE' },
              l4: { protocol: 'ARP', srcPort: 0, dstPort: 0, flags: 'SAE Commit' },
              l7: { protocol: 'WPA3-SAE Commit', summary: 'Zero-knowledge password proof', fields: { GROUP: '19 (NIST P-256)', SEQ: '1 (Commit)' } },
            },
            payload: '802.11-SAE-COMMIT group=19 scalar=0x9f4a... elem=0x2c81...',
          },
          {
            id: 'w3-p2',
            from: 'ap',
            to: 'sta',
            protocol: 'RESPONSE',
            label: 'SAE Confirm + 4-Way PTK',
            info: 'WPA3-SAE Confirm Verified → EAPOL 4-Way Handshake → AES-CCMP Active',
            sizeBytes: 164,
            timeOffsetMs: 14,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.client, etherType: '0x888E (EAPOL)' },
              l3: { version: 'L2', srcIp: '0.0.0.0', dstIp: '0.0.0.0', ttl: 1, protocol: 'EAPOL-Key' },
              l4: { protocol: 'ARP', srcPort: 0, dstPort: 0, flags: 'PTK Installed' },
              l7: { protocol: 'WPA3 EAPOL 4-Way', summary: 'Pairwise Transient Key installed', fields: { CIPHER: 'AES-CCMP-128', PMF: 'Mandatory (802.11w)' } },
            },
            payload: '802.11-SAE-CONFIRM + EAPOL-4WAY cipher=AES-CCMP-128 pmf=REQUIRED',
          },
        ],
      },
    ],
  },

  // 7. gRPC
  {
    id: 'grpc',
    name: 'gRPC',
    shortName: 'gRPC / HTTP/2',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'WS',
    summary:
      'High-performance binary RPC framework built on HTTP/2 multiplexed streams with compact Protocol Buffers (Protobuf) serialization.',
    nodes: [
      { id: 'client', label: 'API Gateway', sublabel: 'gRPC Stub', ip: '10.0.2.15', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'lb', label: 'L7 Mesh LB', sublabel: 'HTTP/2 H2C', ip: '10.0.2.1', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'svc', label: 'Order Service', sublabel: 'Protobuf :50051', ip: '10.0.2.80', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'lb' },
      { from: 'lb', to: 'svc' },
    ],
    steps: [
      {
        id: 'grpc-call',
        title: 'HTTP/2 HEADERS + Protobuf DATA + grpc-status: 0',
        description:
          'gRPC sends a single HTTP/2 POST /orders.OrderService/GetOrder with Content-Type: application/grpc and a compact binary Protobuf frame. The server returns the binary response plus HTTP/2 Trailers carrying grpc-status: 0 (OK).',
        metadata: { TRANSPORT: 'HTTP/2 (:50051)', SERIALIZATION: 'Protocol Buffers (Binary)', STATUS: 'grpc-status: 0 (OK)' },
        packets: [
          {
            id: 'grpc-p1',
            from: 'client',
            to: 'svc',
            via: ['lb'],
            protocol: 'WS',
            label: 'POST /GetOrder (Proto)',
            info: 'HTTP/2 Stream 1: HEADERS + DATA [Protobuf GetOrderReq id=9042, 14 bytes]',
            sizeBytes: 148,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.0.2.15', dstIp: '10.0.2.80', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 55051, dstPort: 50051, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'gRPC / HTTP/2', summary: 'POST /orders.OrderService/GetOrder', fields: { CONTENT_TYPE: 'application/grpc', STREAM_ID: '1', PROTO_LEN: '14 B' } },
            },
            payload: 'POST /orders.OrderService/GetOrder\r\ncontent-type: application/grpc\r\n[PROTOBUF: 08 d2 46]',
          },
          {
            id: 'grpc-p2',
            from: 'svc',
            to: 'client',
            via: ['lb'],
            protocol: 'RESPONSE',
            label: 'DATA + grpc-status: 0',
            info: 'HTTP/2 Stream 1: DATA [Protobuf Order] + TRAILERS (grpc-status: 0 OK)',
            sizeBytes: 196,
            timeOffsetMs: 9,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '10.0.2.80', dstIp: '10.0.2.15', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 50051, dstPort: 55051, flags: 'PSH, ACK', seq: 1, ack: 149, window: 65160 },
              l7: { protocol: 'gRPC Response', summary: 'Binary Protobuf + grpc-status: 0', fields: { GRPC_STATUS: '0 (OK)', RTT: '9 ms' } },
            },
            payload: 'HTTP/2 200 [PROTOBUF Order #9042] TRAILERS: grpc-status=0',
          },
        ],
      },
    ],
  },

  // 8. MQTT
  {
    id: 'mqtt',
    name: 'MQTT',
    shortName: 'MQTT 5.0 / IoT',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'DNS',
    summary:
      'Ultra-lightweight IoT pub/sub messaging protocol (2-byte fixed header) with QoS 1 guaranteed delivery (CONNECT → SUBSCRIBE → PUBLISH → PUBACK).',
    nodes: [
      { id: 'sensor', label: 'IoT Sensor', sublabel: 'ESP32 / Temp', ip: '192.168.1.77', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'broker', label: 'MQTT Broker', sublabel: 'Mosquitto :1883', ip: '192.168.1.10', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'dash', label: 'Dashboard App', sublabel: 'Sub: sensors/#', ip: '192.168.1.42', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'sensor', to: 'broker' },
      { from: 'broker', to: 'dash' },
    ],
    steps: [
      {
        id: 'mqtt-pub',
        title: 'CONNECT → PUBLISH (QoS 1) → PUBACK & Fan-Out',
        description:
          'The ESP32 sensor connects to the MQTT broker (:1883) and publishes temperature telemetry to topic sensors/lab/temp with QoS 1. The broker confirms with PUBACK and immediately fans the message out to subscribed dashboards.',
        metadata: { PORT: 'TCP :1883 / TLS :8883', TOPIC: 'sensors/lab/temp', QOS: 'QoS 1 (At Least Once)' },
        packets: [
          {
            id: 'mqtt-p1',
            from: 'sensor',
            to: 'broker',
            protocol: 'DNS',
            label: 'PUBLISH sensors/temp',
            info: 'MQTT PUBLISH (QoS=1, PacketID=7) Topic="sensors/lab/temp" {"c":23.4}',
            sizeBytes: 88,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.77', dstIp: '192.168.1.10', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 51883, dstPort: 1883, flags: 'PSH, ACK', seq: 1, ack: 1, window: 4096 },
              l7: { protocol: 'MQTT PUBLISH', summary: 'QoS 1 sensor reading', fields: { TOPIC: 'sensors/lab/temp', QOS: '1', PKT_ID: '7' } },
            },
            payload: 'MQTT-PUB qos=1 id=7 topic=sensors/lab/temp payload={"c":23.4}',
          },
          {
            id: 'mqtt-p2',
            from: 'broker',
            to: 'sensor',
            protocol: 'TCP',
            label: 'PUBACK (ID=7)',
            info: 'MQTT PUBACK PacketID=7 (QoS 1 delivery confirmed)',
            sizeBytes: 68,
            timeOffsetMs: 6,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.10', dstIp: '192.168.1.77', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 1883, dstPort: 51883, flags: 'PSH, ACK', seq: 1, ack: 89, window: 65160 },
              l7: { protocol: 'MQTT PUBACK', summary: 'Broker confirms QoS 1 receipt', fields: { PKT_ID: '7' } },
            },
            payload: 'MQTT-PUBACK id=7',
          },
          {
            id: 'mqtt-p3',
            from: 'broker',
            to: 'dash',
            protocol: 'RESPONSE',
            label: 'FAN-OUT {"c":23.4}',
            info: 'MQTT Broker → Subscriber Dashboard (Topic="sensors/lab/temp")',
            sizeBytes: 88,
            timeOffsetMs: 12,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.10', dstIp: '192.168.1.42', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 1883, dstPort: 52100, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65160 },
              l7: { protocol: 'MQTT Fan-Out', summary: 'Delivered to subscribed dashboard', fields: { SUB_FILTER: 'sensors/#', PAYLOAD: '{"c":23.4}' } },
            },
            payload: 'MQTT-DELIVER topic=sensors/lab/temp payload={"c":23.4}',
          },
        ],
      },
    ],
  },
];
