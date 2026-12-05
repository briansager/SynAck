import { MAC, type ProtocolDefinition } from './types';

export const MAIL_FILE_PROTOCOLS: ProtocolDefinition[] = [
  // 6. SMTP
  {
    id: 'smtp',
    name: 'SMTP',
    shortName: 'SMTP / Email Send',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'HTTP',
    summary:
      'Simple Mail Transfer Protocol for outbound email submission and server-to-server relay (220 → EHLO → STARTTLS → MAIL FROM / RCPT TO → DATA → 250 OK).',
    nodes: [
      { id: 'client', label: 'Mail Client', sublabel: 'MUA', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'relay', label: 'SMTP Relay', sublabel: 'Port 587 / STARTTLS', ip: '209.85.220.41', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'mx', label: 'Recipient MX', sublabel: 'mail.example.com', ip: '93.184.216.25', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'relay' },
      { from: 'relay', to: 'mx' },
    ],
    steps: [
      {
        id: 'smtp-ehlo',
        title: '220 Ready → EHLO → STARTTLS',
        description:
          'The SMTP server greets with 220 Ready. The client introduces itself with EHLO and upgrades the plaintext TCP :587 socket to encrypted TLS using STARTTLS.',
        metadata: { PORT: 'TCP :587 (Submission)', ENCRYPTION: 'STARTTLS (TLS 1.3)', BANNER: '220 ESMTP Ready' },
        packets: [
          {
            id: 'smtp-p1',
            from: 'relay',
            to: 'client',
            protocol: 'RESPONSE',
            label: '220 ESMTP Ready',
            info: '220 smtp.mail.io ESMTP Ready',
            sizeBytes: 94,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.router, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '209.85.220.41', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 587, dstPort: 53011, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65160 },
              l7: { protocol: 'SMTP Greeting', summary: '220 Service Ready', fields: { CODE: '220', EXT: 'STARTTLS, AUTH' } },
            },
            payload: '220 smtp.mail.io ESMTP Ready\r\n',
          },
          {
            id: 'smtp-p2',
            from: 'client',
            to: 'relay',
            protocol: 'TLS',
            label: 'EHLO + STARTTLS',
            info: 'EHLO client.local → STARTTLS (Upgrade to encrypted channel)',
            sizeBytes: 128,
            timeOffsetMs: 16,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.router, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '209.85.220.41', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 53011, dstPort: 587, flags: 'PSH, ACK', seq: 1, ack: 95, window: 65535 },
              l7: { protocol: 'SMTP STARTTLS', summary: 'Negotiate TLS encryption', fields: { CMD: 'EHLO + STARTTLS', TLS: '1.3' } },
            },
            payload: 'EHLO client.local\r\nSTARTTLS\r\n',
          },
        ],
      },
      {
        id: 'smtp-data',
        title: 'MAIL FROM / RCPT TO → DATA → 250 OK',
        description:
          'Inside the TLS tunnel, the client specifies envelope sender/recipient and streams the email MIME body via DATA. The relay queues and delivers it to the recipient MX, confirming 250 OK before QUIT.',
        metadata: { ENVELOPE: 'alice@dev.io → bob@example.com', AUTH: 'SPF + DKIM Signed', STATUS: '250 2.0.0 OK' },
        packets: [
          {
            id: 'smtp-p3',
            from: 'client',
            to: 'mx',
            via: ['relay'],
            protocol: 'HTTP',
            label: 'MAIL FROM + DATA',
            info: 'MAIL FROM:<alice@dev.io> RCPT TO:<bob@example.com> DATA (Subject: Hello)',
            sizeBytes: 648,
            timeOffsetMs: 36,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.25', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 53011, dstPort: 25, flags: 'PSH, ACK', seq: 129, ack: 95, window: 65535 },
              l7: { protocol: 'SMTP DATA', summary: 'Transmit MIME email message', fields: { FROM: 'alice@dev.io', TO: 'bob@example.com' } },
            },
            payload: 'MAIL FROM:<alice@dev.io>\r\nRCPT TO:<bob@example.com>\r\nDATA\r\nSubject: Hello!\r\n.\r\n',
          },
          {
            id: 'smtp-p4',
            from: 'mx',
            to: 'client',
            via: ['relay'],
            protocol: 'TCP',
            label: '250 OK / QUIT',
            info: '250 2.0.0 OK Queued as 9F2A1 → 221 Bye',
            sizeBytes: 112,
            timeOffsetMs: 58,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '93.184.216.25', dstIp: '192.168.1.42', ttl: 56, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 25, dstPort: 53011, flags: 'PSH, ACK', seq: 95, ack: 777, window: 65160 },
              l7: { protocol: 'SMTP Accepted', summary: '250 OK — Message delivered', fields: { CODE: '250 OK', QUEUE_ID: '9F2A1' } },
            },
            payload: '250 2.0.0 OK Queued as 9F2A1\r\n221 2.0.0 Bye\r\n',
          },
        ],
      },
    ],
  },

  // 7. POP3
  {
    id: 'pop3',
    name: 'POP3',
    shortName: 'POP3 / Download',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'QUIC',
    summary:
      'Post Office Protocol v3 for downloading email messages to a single device (+OK → USER/PASS → STAT/LIST → RETR 1 → DELE 1 → QUIT).',
    nodes: [
      { id: 'client', label: 'Mail App', sublabel: 'POP3S :995', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'router', label: 'Gateway', sublabel: 'TLS :995', ip: '192.168.1.1', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'pop', label: 'POP3 Server', sublabel: 'pop.example.com', ip: '93.184.216.95', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'pop' },
    ],
    steps: [
      {
        id: 'pop3-auth',
        title: '+OK Ready → USER / PASS → STAT',
        description:
          'Over TLS port 995, the POP3 server greets with +OK. The client authenticates with USER/PASS and runs STAT to check how many messages are waiting in the maildrop.',
        metadata: { PORT: 'TCP :995 (POP3S)', MESSAGES: '3 unread (14.2 KB)', SYNC_MODEL: 'Download & Delete' },
        packets: [
          {
            id: 'pop3-p1',
            from: 'client',
            to: 'pop',
            via: ['router'],
            protocol: 'QUIC',
            label: 'USER / PASS + STAT',
            info: 'POP3 Auth USER alice → PASS **** → STAT',
            sizeBytes: 124,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.95', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 54995, dstPort: 995, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'POP3 Auth', summary: 'Authenticate & check maildrop count', fields: { USER: 'alice', CMD: 'STAT' } },
            },
            payload: 'USER alice\r\nPASS ********\r\nSTAT\r\n',
          },
          {
            id: 'pop3-p2',
            from: 'pop',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: '+OK 3 14520',
            info: '+OK 3 messages (14520 octets)',
            sizeBytes: 86,
            timeOffsetMs: 18,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '93.184.216.95', dstIp: '192.168.1.42', ttl: 57, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 995, dstPort: 54995, flags: 'PSH, ACK', seq: 1, ack: 125, window: 65160 },
              l7: { protocol: 'POP3 STAT', summary: '3 messages waiting', fields: { COUNT: '3', OCTETS: '14520' } },
            },
            payload: '+OK 3 14520\r\n',
          },
        ],
      },
      {
        id: 'pop3-retr',
        title: 'RETR 1 → DELE 1 → QUIT',
        description:
          'The client downloads message #1 with RETR 1, marks it for removal on the server with DELE 1, and sends QUIT to commit the deletion.',
        metadata: { RETRIEVED: 'Message #1 (4.8 KB)', SERVER_COPY: 'Deleted on QUIT' },
        packets: [
          {
            id: 'pop3-p3',
            from: 'client',
            to: 'pop',
            via: ['router'],
            protocol: 'QUIC',
            label: 'RETR 1 / DELE 1',
            info: 'POP3 RETR 1 (Download full RFC822 message) + DELE 1',
            sizeBytes: 92,
            timeOffsetMs: 28,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.95', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 54995, dstPort: 995, flags: 'PSH, ACK', seq: 125, ack: 87, window: 65535 },
              l7: { protocol: 'POP3 RETR/DELE', summary: 'Fetch & mark message #1 deleted', fields: { MSG_ID: '1' } },
            },
            payload: 'RETR 1\r\nDELE 1\r\nQUIT\r\n',
          },
          {
            id: 'pop3-p4',
            from: 'pop',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: '+OK Message #1 (4.8KB)',
            info: '+OK 4820 octets [Full email body delivered] +OK Bye',
            sizeBytes: 1480,
            timeOffsetMs: 48,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '93.184.216.95', dstIp: '192.168.1.42', ttl: 57, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 995, dstPort: 54995, flags: 'PSH, ACK', seq: 87, ack: 217, window: 65160 },
              l7: { protocol: 'POP3 Payload', summary: 'Message downloaded & purged from server', fields: { SIZE: '4820 B', STATE: 'QUIT' } },
            },
            payload: '+OK 4820 octets\r\nFrom: ops@synack.dev\r\nSubject: Report\r\n.\r\n+OK Bye\r\n',
          },
        ],
      },
    ],
  },

  // 8. IMAP
  {
    id: 'imap',
    name: 'IMAP',
    shortName: 'IMAP4rev2 / Sync',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'TLS',
    summary:
      'Multi-device synchronized mailbox protocol keeping folders, read flags, and IDLE push notifications in sync over TLS port 993.',
    nodes: [
      { id: 'client', label: 'Mail Client', sublabel: 'IMAPS :993', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'router', label: 'Gateway', sublabel: 'TLS :993', ip: '192.168.1.1', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'imap', label: 'IMAP Store', sublabel: 'imap.example.com', ip: '93.184.216.93', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'imap' },
    ],
    steps: [
      {
        id: 'imap-select',
        title: 'LOGIN → SELECT INBOX → FETCH',
        description:
          'Unlike POP3, IMAP leaves mail on the server. Each command carries a tag (A001, A002) allowing pipelined folder selection and selective header/flag fetching.',
        metadata: { PORT: 'TCP :993 (IMAPS)', FOLDER: 'INBOX (142 msgs)', SYNC_MODEL: 'Server-Side State' },
        packets: [
          {
            id: 'imap-p1',
            from: 'client',
            to: 'imap',
            via: ['router'],
            protocol: 'TLS',
            label: 'SELECT INBOX + FETCH',
            info: 'A002 SELECT INBOX → A003 FETCH 1:5 (FLAGS BODY.PEEK[HEADER])',
            sizeBytes: 184,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '93.184.216.93', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 54993, dstPort: 993, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'IMAP4 FETCH', summary: 'Sync flags & headers for INBOX', fields: { TAG: 'A003', RANGE: '1:5', ITEMS: 'FLAGS, HEADER' } },
            },
            payload: 'A002 SELECT INBOX\r\nA003 FETCH 1:5 (FLAGS BODY.PEEK[HEADER])\r\n',
          },
          {
            id: 'imap-p2',
            from: 'imap',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: '* 5 FETCH (\\Seen)',
            info: '* 142 EXISTS — A003 OK FETCH completed (Flags synced across devices)',
            sizeBytes: 920,
            timeOffsetMs: 22,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '93.184.216.93', dstIp: '192.168.1.42', ttl: 57, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 993, dstPort: 54993, flags: 'PSH, ACK', seq: 1, ack: 185, window: 65160 },
              l7: { protocol: 'IMAP4 Response', summary: '142 messages — Flags synced', fields: { EXISTS: '142', FLAGS: '\\Seen \\Flagged' } },
            },
            payload: '* 142 EXISTS\r\n* 5 FETCH (FLAGS (\\Seen))\r\nA003 OK FETCH completed\r\n',
          },
        ],
      },
      {
        id: 'imap-idle',
        title: 'IMAP IDLE Real-Time Push Notification',
        description:
          'The client enters IDLE mode so the server can push untagged "* 143 EXISTS" notifications the instant a new email arrives without polling.',
        metadata: { PUSH: 'RFC 2177 IDLE', LATENCY: 'Instant Push' },
        packets: [
          {
            id: 'imap-p3',
            from: 'imap',
            to: 'client',
            via: ['router'],
            protocol: 'WS',
            label: '* 143 EXISTS (IDLE Push)',
            info: 'Untagged Push: * 143 EXISTS (New email arrived in INBOX)',
            sizeBytes: 96,
            timeOffsetMs: 46,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '93.184.216.93', dstIp: '192.168.1.42', ttl: 57, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 993, dstPort: 54993, flags: 'PSH, ACK', seq: 921, ack: 185, window: 65160 },
              l7: { protocol: 'IMAP IDLE Push', summary: 'New mail #143 pushed immediately', fields: { UNTAGGED: '* 143 EXISTS' } },
            },
            payload: '* 143 EXISTS\r\n* 1 RECENT\r\n',
          },
        ],
      },
    ],
  },

  // 9. FTP
  {
    id: 'ftp',
    name: 'FTP',
    shortName: 'FTP / Passive',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'TCP',
    summary:
      'Dual-channel File Transfer Protocol separating ASCII commands on Control port 21 from binary file transfers on a negotiated Passive (PASV) data port.',
    nodes: [
      { id: 'client', label: 'FTP Client', sublabel: 'FileZilla', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'router', label: 'NAT Router', sublabel: 'Control + Data', ip: '192.168.1.1', mac: MAC.router, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'ftp', label: 'FTP Server', sublabel: ':21 + PASV :50120', ip: '198.51.100.21', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'router' },
      { from: 'router', to: 'ftp' },
    ],
    steps: [
      {
        id: 'ftp-pasv',
        title: 'Control Channel (:21): Login & PASV Negotiation',
        description:
          'On Control TCP port 21, the client logs in and sends PASV so the server opens an ephemeral passive data port (50120) that works cleanly behind home NAT firewalls.',
        metadata: { CONTROL_PORT: 'TCP :21', DATA_PORT: 'TCP :50120 (PASV)', MODE: 'Passive (NAT-friendly)' },
        packets: [
          {
            id: 'ftp-p1',
            from: 'client',
            to: 'ftp',
            via: ['router'],
            protocol: 'TCP',
            label: 'USER/PASS + PASV',
            info: 'Control :21 → USER deploy → PASS **** → PASV',
            sizeBytes: 112,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '198.51.100.21', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 51021, dstPort: 21, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'FTP Control', summary: 'Request passive data channel', fields: { CMD: 'PASV', CHANNEL: 'Control :21' } },
            },
            payload: 'USER deploy\r\nPASS ********\r\nPASV\r\n',
          },
          {
            id: 'ftp-p2',
            from: 'ftp',
            to: 'client',
            via: ['router'],
            protocol: 'RESPONSE',
            label: '227 PASV (:50120)',
            info: '227 Entering Passive Mode (198,51,100,21,195,200) → Port 50120',
            sizeBytes: 120,
            timeOffsetMs: 16,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.21', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 21, dstPort: 51021, flags: 'PSH, ACK', seq: 1, ack: 113, window: 65160 },
              l7: { protocol: 'FTP 227 PASV', summary: 'Data socket listening on :50120', fields: { DATA_PORT: '50120 (195*256+200)' } },
            },
            payload: '227 Entering Passive Mode (198,51,100,21,195,200)\r\n',
          },
        ],
      },
      {
        id: 'ftp-retr',
        title: 'Data Channel (:50120): RETR report.pdf → 226 Complete',
        description:
          'The client opens a second TCP connection to port 50120, issues RETR report.pdf on port 21, streams the binary PDF over the Data channel, and receives 226 Transfer Complete.',
        metadata: { FILE: 'report.pdf (Binary TYPE I)', STATUS: '226 Transfer Complete' },
        packets: [
          {
            id: 'ftp-p3',
            from: 'ftp',
            to: 'client',
            via: ['router'],
            protocol: 'HTTP',
            label: 'DATA: report.pdf',
            info: 'Data Channel :50120 → Binary PDF stream (report.pdf) + 226 Complete',
            sizeBytes: 1460,
            timeOffsetMs: 38,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '198.51.100.21', dstIp: '192.168.1.42', ttl: 58, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 50120, dstPort: 51099, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65160 },
              l7: { protocol: 'FTP Data Stream', summary: 'report.pdf transferred (226 OK)', fields: { FILE: 'report.pdf', STATUS: '226 Transfer Complete' } },
            },
            payload: '%PDF-1.7 [FTP DATA CHANNEL :50120 BINARY STREAM] 226 Transfer Complete',
          },
        ],
      },
    ],
  },

  // 10. SMB
  {
    id: 'smb',
    name: 'SMB',
    shortName: 'SMB3 / File Share',
    category: 'APPLICATION',
    osiLayer: 7,
    accent: 'DNS',
    summary:
      'Server Message Block v3 protocol for Windows & NAS file sharing (NEGOTIATE → SESSION_SETUP → TREE_CONNECT \\\\server\\share → CREATE / READ → CLOSE).',
    nodes: [
      { id: 'client', label: 'Windows PC', sublabel: 'SMB3 Client', ip: '192.168.1.42', mac: MAC.client, icon: 'client', x: 0.14, y: 0.7 },
      { id: 'switch', label: 'Corp Switch', sublabel: 'TCP :445', ip: '192.168.1.1', mac: MAC.switchL2, icon: 'router', x: 0.48, y: 0.48 },
      { id: 'nas', label: 'NAS / File Server', sublabel: '\\\\files\\shared', ip: '192.168.1.200', mac: MAC.server, icon: 'server', x: 0.84, y: 0.28 },
    ],
    links: [
      { from: 'client', to: 'switch' },
      { from: 'switch', to: 'nas' },
    ],
    steps: [
      {
        id: 'smb-setup',
        title: 'NEGOTIATE → SESSION_SETUP → TREE_CONNECT',
        description:
          'Over TCP port 445, the PC negotiates SMB 3.1.1 with AES-GCM encryption, authenticates via Kerberos/NTLM in SESSION_SETUP, and mounts the shared folder with TREE_CONNECT.',
        metadata: { PORT: 'TCP :445', DIALECT: 'SMB 3.1.1', SHARE: '\\\\files\\shared' },
        packets: [
          {
            id: 'smb-p1',
            from: 'client',
            to: 'nas',
            via: ['switch'],
            protocol: 'DNS',
            label: 'SMB3 NEGOTIATE + TREE',
            info: 'SMB2 NEGOTIATE (3.1.1) → SESSION_SETUP → TREE_CONNECT \\\\files\\shared',
            sizeBytes: 368,
            timeOffsetMs: 0,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '192.168.1.200', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 56445, dstPort: 445, flags: 'PSH, ACK', seq: 1, ack: 1, window: 65535 },
              l7: { protocol: 'SMB 3.1.1', summary: 'Mount \\\\files\\shared', fields: { DIALECT: '0x0311 (SMB 3.1.1)', PATH: '\\\\files\\shared' } },
            },
            payload: 'SMB2-NEGOTIATE dialect=3.1.1 TREE_CONNECT path=\\\\files\\shared',
          },
        ],
      },
      {
        id: 'smb-read',
        title: 'CREATE / READ File Blocks → CLOSE',
        description:
          'The client opens budget.xlsx with CREATE, reads 64KB encrypted blocks with READ, and releases the file handle cleanly with CLOSE.',
        metadata: { FILE: 'budget.xlsx', ENCRYPTION: 'AES-128-GCM', HANDLE: '0x0000001a' },
        packets: [
          {
            id: 'smb-p2',
            from: 'client',
            to: 'nas',
            via: ['switch'],
            protocol: 'DNS',
            label: 'SMB CREATE / READ',
            info: 'SMB2 CREATE budget.xlsx → READ offset=0 len=65536',
            sizeBytes: 212,
            timeOffsetMs: 14,
            headers: {
              l2: { srcMac: MAC.client, dstMac: MAC.server, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.42', dstIp: '192.168.1.200', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 56445, dstPort: 445, flags: 'PSH, ACK', seq: 369, ack: 1, window: 65535 },
              l7: { protocol: 'SMB2 READ', summary: 'Read budget.xlsx', fields: { FILE: 'budget.xlsx', OFFSET: '0', LEN: '65536' } },
            },
            payload: 'SMB2-READ file=budget.xlsx handle=0x1a offset=0 len=65536',
          },
          {
            id: 'smb-p3',
            from: 'nas',
            to: 'client',
            via: ['switch'],
            protocol: 'RESPONSE',
            label: 'READ Data + CLOSE OK',
            info: 'SMB2 READ Response [Encrypted file blocks] → CLOSE STATUS_SUCCESS',
            sizeBytes: 1460,
            timeOffsetMs: 28,
            headers: {
              l2: { srcMac: MAC.server, dstMac: MAC.client, etherType: '0x0800 (IPv4)' },
              l3: { version: 'IPv4', srcIp: '192.168.1.200', dstIp: '192.168.1.42', ttl: 64, protocol: 'TCP (6)' },
              l4: { protocol: 'TCP', srcPort: 445, dstPort: 56445, flags: 'PSH, ACK', seq: 1, ack: 581, window: 65160 },
              l7: { protocol: 'SMB2 Response', summary: 'File block delivered & handle closed', fields: { STATUS: 'STATUS_SUCCESS' } },
            },
            payload: 'SMB2-DATA [AES-GCM ENCRYPTED budget.xlsx] CLOSE=STATUS_SUCCESS',
          },
        ],
      },
    ],
  },
];
