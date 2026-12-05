import { MAC, type ProtocolDefinition } from './protocols/types';

export type IncidentSeverity = 'P1' | 'P2';

export interface ChallengeOption {
  id: string;
  label: string;
}

export interface OutageChallenge {
  id: string;
  title: string;
  severity: IncidentSeverity;
  ticket: string;
  hint: string;
  options: ChallengeOption[];
  correctOptionId: string;
  postmortem: string;
  protocol: ProtocolDefinition;
}

export const OUTAGE_CHALLENGES: OutageChallenge[] = [
  // 1. Expired TLS Certificate (P1)
  {
    id: 'outage-expired-tls',
    title: 'Expired TLS Certificate',
    severity: 'P1',
    ticket:
      'Users report "NET::ERR_CERT_DATE_INVALID" across checkout.shop.io immediately after a weekend deploy. TCP connects, then the browser aborts.',
    hint: 'Inspect Packet #2 (ServerHello + Certificate) and Packet #3 (TLS Alert) in X-Ray → L7 TLS Handshake fields.',
    options: [
      { id: 'a', label: 'DNS A record points to the wrong edge IP address' },
      { id: 'b', label: 'Server presented an expired X.509 certificate (NotAfter: 2024-01-15), triggering TLS Alert 45' },
      { id: 'c', label: 'Firewall is silently dropping TCP port 443 SYN packets' },
      { id: 'd', label: 'Client and server share no compatible HTTP/2 ALPN protocol' },
    ],
    correctOptionId: 'b',
    postmortem:
      'Automated ACME certificate renewal failed silently on the edge load balancer. The server served an expired cert (NotAfter: 2024-01-15), causing clients to abort with fatal TLS Alert 45 (certificate_expired). Fix: re-issue cert and add 14-day expiry alerting.',
    protocol: {
      id: 'outage-expired-tls',
      name: 'INC-101: Checkout HTTPS Failure',
      shortName: 'INC-101',
      category: 'SECURITY',
      osiLayer: 6,
      accent: 'ERROR',
      summary: 'Checkout TLS handshake aborts right after ServerHello + Certificate.',
      nodes: [
        { id: 'client', label: 'Customer Browser', sublabel: 'Chrome / TLS 1.3', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
        { id: 'edge', label: 'Edge LB', sublabel: 'checkout.shop.io', ip: '104.21.48.19', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
        { id: 'origin', label: 'Checkout API', sublabel: 'Port 443', ip: '10.0.4.22', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
      ],
      links: [
        { from: 'client', to: 'edge' },
        { from: 'edge', to: 'origin' },
      ],
      steps: [
        {
          id: 'inc1-s1',
          title: 'TLS ClientHello Sent',
          description: 'TCP port 443 connected cleanly. The browser sends TLS 1.3 ClientHello with SNI=checkout.shop.io.',
          metadata: { SNI: 'checkout.shop.io', TCP_STATE: 'ESTABLISHED' },
          packets: [
            {
              id: 'inc1-p1',
              from: 'client',
              to: 'edge',
              protocol: 'TLS',
              label: 'TLS ClientHello',
              info: 'TLSv1.3 ClientHello (SNI=checkout.shop.io, KeyShare=x25519)',
              sizeBytes: 517,
              timeOffsetMs: 0,
              headers: {
                l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.21.48.19', ttl: 64, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 54443, dstPort: 443, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
                l7: { protocol: 'TLSv1.3 ClientHello', summary: 'SNI=checkout.shop.io', fields: { SNI: 'checkout.shop.io', VERSION: 'TLS 1.3' } },
              },
              payload: 'TLS1.3 ClientHello sni=checkout.shop.io alpn=h2',
            },
          ],
        },
        {
          id: 'inc1-s2',
          title: 'ServerHello + Certificate Presented',
          description: 'The edge load balancer replies with ServerHello and its X.509 certificate chain.',
          metadata: { CERT_CN: 'checkout.shop.io', NOT_AFTER: '2024-01-15T00:00:00Z' },
          packets: [
            {
              id: 'inc1-p2',
              from: 'edge',
              to: 'client',
              protocol: 'HTTP',
              label: 'ServerHello + Cert',
              info: 'TLSv1.3 ServerHello, Certificate (CN=checkout.shop.io, NotAfter=2024-01-15)',
              sizeBytes: 2410,
              timeOffsetMs: 24,
              headers: {
                l2: { srcMac: MAC.router, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '104.21.48.19', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 443, dstPort: 54443, flags: 'PSH, ACK', seq: 1, ack: 518, window: 65160 },
                l7: {
                  protocol: 'TLSv1.3 Certificate',
                  summary: 'X.509 Validity EXPIRED (2024-01-15)',
                  fields: { CN: 'checkout.shop.io', NOT_BEFORE: '2023-10-17', NOT_AFTER: '2024-01-15 (EXPIRED)', ISSUER: 'Let\'s Encrypt R3' },
                },
              },
              payload: 'X509-CERT CN=checkout.shop.io NotBefore=2023-10-17 NotAfter=2024-01-15 [EXPIRED]',
            },
          ],
        },
        {
          id: 'inc1-s3',
          title: 'Fatal TLS Alert 45 (Connection Aborted)',
          description: 'The client validates the certificate dates against the system clock, rejects it, and immediately terminates the TLS handshake.',
          metadata: { ALERT_LEVEL: 'Fatal (2)', ALERT_DESC: 'certificate_expired (45)' },
          badge: { text: 'TLS ALERT 45', tone: 'red' },
          packets: [
            {
              id: 'inc1-p3',
              from: 'client',
              to: 'edge',
              protocol: 'ERROR',
              label: 'ALERT: cert_expired (45)',
              info: 'TLSv1.3 Alert (Level: Fatal, Description: certificate_expired [45])',
              sizeBytes: 68,
              timeOffsetMs: 32,
              headers: {
                l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '104.21.48.19', ttl: 64, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 54443, dstPort: 443, flags: 'PSH, ACK', seq: 518, ack: 2411, window: 65535 },
                l7: {
                  protocol: 'TLSv1.3 Alert',
                  summary: 'Fatal Alert 45: certificate_expired',
                  fields: { LEVEL: '2 (Fatal)', CODE: '45 (certificate_expired)', ACTION: 'ABORT_HANDSHAKE' },
                },
              },
              payload: '15 03 03 00 02 02 2d [TLS FATAL ALERT 45: certificate_expired]',
            },
          ],
        },
      ],
    },
  },

  // 2. Firewall Drop on Port 443 (P1)
  {
    id: 'outage-firewall-drop',
    title: 'Firewall Drop on Port 443',
    severity: 'P1',
    ticket:
      'Production API clients hang for 30 seconds and fail with ETIMEDOUT after a security group update. No error page is returned.',
    hint: 'Check Packet #1–#3 in Packet Flow: notice repeated TCP SYN retransmissions reaching the Edge Firewall with zero SYN-ACK or RST response.',
    options: [
      { id: 'a', label: 'Origin server is returning HTTP 500 Internal Server Error' },
      { id: 'b', label: 'Edge Firewall ACL is silently dropping inbound TCP :443 SYN packets (causing SYN timeouts)' },
      { id: 'c', label: 'MTU mismatch is fragmenting TLS records' },
      { id: 'd', label: 'DNS resolver returned NXDOMAIN for the API host' },
    ],
    correctOptionId: 'b',
    postmortem:
      'A Terraform security-group change accidentally removed the inbound TCP/443 ingress rule on the Edge Firewall. Silent DROP rules return neither SYN-ACK nor RST, forcing clients into exponential SYN retransmission backoff until ETIMEDOUT.',
    protocol: {
      id: 'outage-firewall-drop',
      name: 'INC-102: API Hang (ETIMEDOUT)',
      shortName: 'INC-102',
      category: 'SECURITY',
      osiLayer: 4,
      accent: 'ERROR',
      summary: 'Outbound TCP SYN frames to :443 vanish at the Edge Firewall with zero reply.',
      nodes: [
        { id: 'client', label: 'API Client', sublabel: 'Timeout 30s', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
        { id: 'fw', label: 'Edge Firewall', sublabel: 'ACL: DENY :443', ip: '203.0.113.1', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
        { id: 'api', label: 'Prod API', sublabel: 'Healthy :443', ip: '10.0.8.10', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
      ],
      links: [
        { from: 'client', to: 'fw' },
        { from: 'fw', to: 'api' },
      ],
      steps: [
        {
          id: 'inc2-s1',
          title: 'Initial TCP SYN Dropped Silently',
          description: 'The client sends TCP SYN to port 443. The packet arrives at the Edge Firewall and matches a silent DENY rule—never reaching the healthy Prod API.',
          metadata: { DST_PORT: 'TCP :443', REPLY: 'None (Silent DROP)' },
          packets: [
            {
              id: 'inc2-p1',
              from: 'client',
              to: 'fw',
              protocol: 'TCP',
              label: 'SYN :443 (Attempt 1)',
              info: '59102 → 443 [SYN] Seq=0 Win=65535 — Silently dropped at Edge Firewall',
              sizeBytes: 74,
              timeOffsetMs: 0,
              headers: {
                l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.1', ttl: 64, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 59102, dstPort: 443, flags: 'SYN', seq: 0, window: 65535 },
                l7: { protocol: 'Firewall Event', summary: 'Matched implicit DENY on TCP/443', fields: { ACTION: 'SILENT_DROP', RULE: 'SG-INGRESS-DEFAULT' } },
              },
              payload: '[TCP SYN :443] DROPPED AT EDGE FIREWALL (NO SYN-ACK, NO RST)',
            },
          ],
        },
        {
          id: 'inc2-s2',
          title: 'SYN Retransmissions & ETIMEDOUT',
          description: 'With no SYN-ACK or RST received, the client TCP stack retransmits SYN at +1.0s and +3.0s before aborting with ETIMEDOUT.',
          metadata: { RETRANSMITS: '2x Exponential Backoff', RESULT: 'ETIMEDOUT' },
          badge: { text: 'SILENT DROP', tone: 'red' },
          packets: [
            {
              id: 'inc2-p2',
              from: 'client',
              to: 'fw',
              protocol: 'ERROR',
              label: 'RETX #1 SYN :443',
              info: '[TCP Retransmission] 59102 → 443 [SYN] Seq=0 (No reply after 1000ms)',
              sizeBytes: 74,
              timeOffsetMs: 1000,
              headers: {
                l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.1', ttl: 64, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 59102, dstPort: 443, flags: 'SYN', seq: 0, window: 65535 },
                l7: { protocol: 'TCP Retransmit #1', summary: 'RTO=1000ms — Still dropped at firewall', fields: { RTO: '1000 ms', FW_VERDICT: 'DROP' } },
              },
              payload: '[TCP SYN RETRANSMIT #1 :443] FW_VERDICT=DROP',
            },
            {
              id: 'inc2-p3',
              from: 'client',
              to: 'fw',
              protocol: 'ERROR',
              label: 'RETX #2 → ETIMEDOUT',
              info: '[TCP Retransmission] 59102 → 443 [SYN] Seq=0 — Connection timed out',
              sizeBytes: 74,
              timeOffsetMs: 3000,
              headers: {
                l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.1', ttl: 64, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 59102, dstPort: 443, flags: 'SYN', seq: 0, window: 65535 },
                l7: { protocol: 'Socket Timeout', summary: 'ETIMEDOUT — Port 443 blackholed', fields: { ERROR: 'ETIMEDOUT', PACKETS_LOST: '100%' } },
              },
              payload: '[TCP SYN RETRANSMIT #2 :443] SOCKET_ERROR=ETIMEDOUT',
            },
          ],
        },
      ],
    },
  },

  // 3. DNS NXDOMAIN (P2)
  {
    id: 'outage-dns-nxdomain',
    title: 'DNS NXDOMAIN',
    severity: 'P2',
    ticket:
      'Mobile app fails to load user profiles with "ERR_NAME_NOT_RESOLVED" right after an environment variable config push.',
    hint: 'X-Ray Packet #1 and Packet #2: look closely at the queried hostname and the DNS RCODE returned by 8.8.8.8.',
    options: [
      { id: 'a', label: 'TCP 3-way handshake failed due to a closed port' },
      { id: 'b', label: 'Typo in configured hostname (api.exampel.com) caused DNS RCODE 3 (NXDOMAIN)' },
      { id: 'c', label: 'UDP port 53 is blocked by the local router' },
      { id: 'd', label: 'BGP route leak hijacked the DNS resolver IP' },
    ],
    correctOptionId: 'b',
    postmortem:
      'An environment variable typo changed API_HOST from api.example.com to api.exampel.com. The recursive resolver returned RCODE=3 (NXDOMAIN — Non-Existent Domain), halting the request before any TCP socket could be opened.',
    protocol: {
      id: 'outage-dns-nxdomain',
      name: 'INC-103: Name Not Resolved',
      shortName: 'INC-103',
      category: 'CORE',
      osiLayer: 7,
      accent: 'ERROR',
      summary: 'DNS lookup fails with RCODE 3 (NXDOMAIN) before TCP ever begins.',
      nodes: [
        { id: 'client', label: 'Mobile App', sublabel: 'Stub Resolver', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
        { id: 'resolver', label: 'DNS Resolver', sublabel: '8.8.8.8', ip: '8.8.8.8', mac: MAC.dns, icon: 'dns', x: 0.5, y: 0.46 },
        { id: 'server', label: 'API Server', sublabel: 'Unreached', ip: '93.184.216.34', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
      ],
      links: [
        { from: 'client', to: 'resolver' },
        { from: 'resolver', to: 'server' },
      ],
      steps: [
        {
          id: 'inc3-s1',
          title: 'DNS Query for Misconfigured Domain',
          description: 'The app dispatches a UDP/53 A-record query for the configured API hostname.',
          metadata: { QNAME: 'api.exampel.com', QTYPE: 'A (IPv4)' },
          packets: [
            {
              id: 'inc3-p1',
              from: 'client',
              to: 'resolver',
              protocol: 'DNS',
              label: 'A? api.exampel.com',
              info: 'Standard query 0x6f12 A api.exampel.com',
              sizeBytes: 75,
              timeOffsetMs: 0,
              headers: {
                l2: { srcMac: MAC.client, dstMac: MAC.dns, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '8.8.8.8', ttl: 64, protocol: 'UDP (17)' },
                l4: { protocol: 'UDP', srcPort: 53401, dstPort: 53, length: 47 },
                l7: { protocol: 'DNS Query', summary: 'Query A api.exampel.com (Notice typo)', fields: { TX_ID: '0x6f12', QNAME: 'api.exampel.com' } },
              },
              payload: 'DNS-QUERY tx=0x6f12 qname=api.exampel.com. qtype=A',
            },
          ],
        },
        {
          id: 'inc3-s2',
          title: 'RCODE 3: NXDOMAIN Returned',
          description: 'The authoritative zone confirms no such domain exists. The resolver replies RCODE=3 (NXDOMAIN), and the app immediately aborts with ERR_NAME_NOT_RESOLVED.',
          metadata: { RCODE: '3 (NXDOMAIN)', ANSWERS: '0 records' },
          badge: { text: 'NXDOMAIN (3)', tone: 'red' },
          packets: [
            {
              id: 'inc3-p2',
              from: 'resolver',
              to: 'client',
              protocol: 'ERROR',
              label: 'RCODE 3 (NXDOMAIN)',
              info: 'Standard query response 0x6f12 No such name (RCODE=3 NXDOMAIN)',
              sizeBytes: 112,
              timeOffsetMs: 22,
              headers: {
                l2: { srcMac: MAC.dns, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '8.8.8.8', dstIp: '192.168.1.42', ttl: 58, protocol: 'UDP (17)' },
                l4: { protocol: 'UDP', srcPort: 53, dstPort: 53401, length: 84 },
                l7: {
                  protocol: 'DNS Error Response',
                  summary: 'RCODE=3 (NXDOMAIN) — Domain does not exist',
                  fields: { RCODE: '3 (NXDOMAIN)', QNAME: 'api.exampel.com', ANSWERS: '0' },
                },
              },
              payload: 'DNS-RESP tx=0x6f12 rcode=3 (NXDOMAIN) qname=api.exampel.com.',
            },
          ],
        },
      ],
    },
  },

  // 4. TCP Reset Loop (P2)
  {
    id: 'outage-tcp-reset',
    title: 'TCP Reset Loop',
    severity: 'P2',
    ticket:
      'Internal dashboard fails instantaneously with "ECONNREFUSED" when calling the billing microservice on port 8080.',
    hint: 'Compare this with Firewall Drop: inspect Packet #2 in X-Ray → L4 TCP Flags. Why did the server respond in 4ms instead of timing out?',
    options: [
      { id: 'a', label: 'A firewall is silently dropping traffic to port 8080' },
      { id: 'b', label: 'Target host kernel immediately replied TCP [RST, ACK] because the service crashed / port 8080 is closed' },
      { id: 'c', label: 'TLS cipher suite mismatch aborted the connection' },
      { id: 'd', label: 'IPv4 TTL expired before reaching the billing host' },
    ],
    correctOptionId: 'b',
    postmortem:
      'Unlike a silent firewall drop (timeout), an immediate TCP [RST, ACK] proves the packet reached the target host OS, which actively refused the connection because no process was listening on port 8080 (the billing container OOM-crashed).',
    protocol: {
      id: 'outage-tcp-reset',
      name: 'INC-104: Instant ECONNREFUSED',
      shortName: 'INC-104',
      category: 'CORE',
      osiLayer: 4,
      accent: 'ERROR',
      summary: 'SYN to port 8080 is immediately rejected with TCP [RST, ACK].',
      nodes: [
        { id: 'client', label: 'Dashboard', sublabel: 'Caller', ip: '10.0.1.15', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
        { id: 'switch', label: 'VPC Router', sublabel: 'Internal L3', ip: '10.0.1.1', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
        { id: 'svc', label: 'Billing Host', sublabel: ':8080 CLOSED', ip: '10.0.2.80', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
      ],
      links: [
        { from: 'client', to: 'switch' },
        { from: 'switch', to: 'svc' },
      ],
      steps: [
        {
          id: 'inc4-s1',
          title: 'TCP SYN Sent to :8080',
          description: 'The dashboard initiates a TCP connection to the billing service on port 8080.',
          metadata: { DST: '10.0.2.80:8080', FLAGS: 'SYN' },
          packets: [
            {
              id: 'inc4-p1',
              from: 'client',
              to: 'svc',
              via: ['switch'],
              protocol: 'TCP',
              label: 'SYN :8080 seq=0',
              info: '52808 → 8080 [SYN] Seq=0 Win=65535',
              sizeBytes: 74,
              timeOffsetMs: 0,
              headers: {
                l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '10.0.1.15', dstIp: '10.0.2.80', ttl: 64, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 52808, dstPort: 8080, flags: 'SYN', seq: 0, window: 65535 },
                l7: { protocol: 'TCP Control', summary: 'Connect to billing :8080', fields: { DST_PORT: '8080' } },
              },
              payload: '[TCP SYN] 10.0.1.15:52808 -> 10.0.2.80:8080',
            },
          ],
        },
        {
          id: 'inc4-s2',
          title: 'Immediate TCP [RST, ACK] (Port Closed)',
          description: 'No process is bound to TCP port 8080 on 10.0.2.80. The Linux kernel immediately transmits TCP [RST, ACK], causing ECONNREFUSED in 4ms.',
          metadata: { FLAGS: 'RST, ACK', ERROR: 'ECONNREFUSED (4ms)' },
          badge: { text: 'TCP RST', tone: 'red' },
          packets: [
            {
              id: 'inc4-p2',
              from: 'svc',
              to: 'client',
              via: ['switch'],
              protocol: 'ERROR',
              label: 'RST, ACK (Port Closed)',
              info: '8080 → 52808 [RST, ACK] Seq=1 Ack=1 Win=0 (ECONNREFUSED)',
              sizeBytes: 60,
              timeOffsetMs: 4,
              headers: {
                l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '10.0.2.80', dstIp: '10.0.1.15', ttl: 64, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 8080, dstPort: 52808, flags: 'RST, ACK', seq: 1, ack: 1, window: 0 },
                l7: { protocol: 'TCP Reset', summary: 'No listener on :8080 — ECONNREFUSED', fields: { FLAGS: 'RST, ACK', CAUSE: 'Port Closed / Process Down' } },
              },
              payload: '[TCP RST,ACK] port=8080 listener=NONE error=ECONNREFUSED',
            },
          ],
        },
      ],
    },
  },

  // 5. BGP Route Leak (P1)
  {
    id: 'outage-bgp-leak',
    title: 'BGP Route Leak',
    severity: 'P1',
    ticket:
      'Global traffic to our 203.0.113.0/24 prefix suddenly dropped 100% across Asia & Europe. Origin servers are healthy and receiving zero packets.',
    hint: 'Inspect Packet #1 (BGP UPDATE) in X-Ray → L7 BGP fields: look at the announced prefix length (/24 vs /23) and rogue AS_PATH.',
    options: [
      { id: 'a', label: 'A rogue transit AS announced a more-specific /24 BGP UPDATE (hijack/leak), blackholing traffic' },
      { id: 'b', label: 'DHCP lease expired on the origin web servers' },
      { id: 'c', label: 'HTTP/3 QUIC connection migration failed' },
      { id: 'd', label: 'Client browser cached an old IPv6 AAAA record' },
    ],
    correctOptionId: 'a',
    postmortem:
      'Misconfigured AS64999 leaked a more-specific /24 BGP UPDATE for 203.0.113.0/24 without RPKI ROA validation. Because routers prefer the longest prefix match (/24 beats /23), global traffic was pulled into AS64999 and blackholed. Fix: enforce RPKI ROV filtering.',
    protocol: {
      id: 'outage-bgp-leak',
      name: 'INC-105: Global Traffic Blackhole',
      shortName: 'INC-105',
      category: 'CORE',
      osiLayer: 7,
      accent: 'ERROR',
      summary: 'Rogue BGP /24 announcement diverts traffic away from the legitimate origin AS.',
      nodes: [
        { id: 'rogue', label: 'Rogue AS64999', sublabel: 'Route Leak', ip: '198.51.100.99', mac: MAC.isp, icon: 'router', x: 0.24, y: 0.22 },
        { id: 'ixp', label: 'Global Transit', sublabel: 'AS13335 FIB', ip: '172.64.0.1', mac: MAC.internet, icon: 'internet', x: 0.5, y: 0.52 },
        { id: 'client', label: 'User Traffic', sublabel: 'To 203.0.113.5', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.72 },
        { id: 'origin', label: 'Legit AS64512', sublabel: '203.0.113.0/23', ip: '203.0.113.5', mac: MAC.server, icon: 'server', x: 0.86, y: 0.62 },
      ],
      links: [
        { from: 'rogue', to: 'ixp' },
        { from: 'client', to: 'ixp' },
        { from: 'ixp', to: 'origin' },
      ],
      steps: [
        {
          id: 'inc5-s1',
          title: 'Rogue BGP UPDATE (/24 Prefix Leak)',
          description: 'Misconfigured AS64999 announces a more-specific 203.0.113.0/24 route to Global Transit. Without RPKI filtering, Transit installs it over the legitimate /23.',
          metadata: { LEAKED_PREFIX: '203.0.113.0/24', ROGUE_AS: 'AS64999', RPKI_CHECK: 'DISABLED' },
          badge: { text: 'ROUTE LEAK', tone: 'amber' },
          packets: [
            {
              id: 'inc5-p1',
              from: 'rogue',
              to: 'ixp',
              protocol: 'HTTP',
              label: 'BGP UPDATE /24 (AS64999)',
              info: 'BGP-4 UPDATE NLRI=203.0.113.0/24 AS_PATH=[64999] (More-specific hijack!)',
              sizeBytes: 148,
              timeOffsetMs: 0,
              headers: {
                l2: { srcMac: MAC.isp, dstMac: MAC.internet, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '198.51.100.99', dstIp: '172.64.0.1', ttl: 1, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 50179, dstPort: 179, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
                l7: {
                  protocol: 'BGP-4 UPDATE (Leak)',
                  summary: 'More-specific /24 beats legitimate /23',
                  fields: { NLRI: '203.0.113.0/24', AS_PATH: '[64999] (INVALID)', RPKI: 'INVALID_ORIGIN' },
                },
              },
              payload: 'BGP-UPDATE nlri=203.0.113.0/24 as_path=64999 rpki=INVALID_ORIGIN',
            },
          ],
        },
        {
          id: 'inc5-s2',
          title: 'User Traffic Diverted & Blackholed',
          description: 'Global Transit routes user packets destined for 203.0.113.5 into Rogue AS64999 via longest-prefix match, where they are dropped—never reaching Legit AS64512.',
          metadata: { FIB_MATCH: '203.0.113.0/24 → AS64999', RESULT: '100% Blackholed' },
          badge: { text: 'BLACKHOLED', tone: 'red' },
          packets: [
            {
              id: 'inc5-p2',
              from: 'client',
              to: 'rogue',
              via: ['ixp'],
              protocol: 'ERROR',
              label: 'BLACKHOLED → AS64999',
              info: '192.168.1.42 → 203.0.113.5 diverted to Rogue AS64999 and dropped',
              sizeBytes: 128,
              timeOffsetMs: 24,
              headers: {
                l2: { srcMac: MAC.internet, dstMac: MAC.isp, etherType: '0x0800 (IPv4)' },
                l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '203.0.113.5', ttl: 62, protocol: 'TCP (6)' },
                l4: { protocol: 'TCP', srcPort: 54443, dstPort: 443, flags: 'SYN', seq: 0, window: 65535 },
                l7: { protocol: 'BGP Blackhole', summary: 'Traffic routed to wrong AS', fields: { EXPECTED_AS: 'AS64512', ACTUAL_AS: 'AS64999 (DROP)' } },
              },
              payload: '[BGP HIJACK] dst=203.0.113.5 diverted_to=AS64999 status=BLACKHOLED',
            },
          ],
        },
      ],
    },
  },
];
