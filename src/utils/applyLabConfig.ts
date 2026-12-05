import type {
  PacketDefinition,
  PacketProtocol,
  ProtocolDefinition,
  ProtocolStep,
} from '../data/protocols';

export type DnsCacheMode = 'miss' | 'hit';
export type TlsResumptionMode = '1-rtt' | '0-rtt';
export type HttpMethod = 'GET' | 'POST' | 'DELETE';
export type HttpStatusCode = 200 | 404 | 500;

export interface LabConfig {
  dnsCache: DnsCacheMode;
  tlsResumption: TlsResumptionMode;
  method: HttpMethod;
  targetUrl: string;
  statusCode: HttpStatusCode;
}

export const DEFAULT_LAB_CONFIG: LabConfig = {
  dnsCache: 'miss',
  tlsResumption: '1-rtt',
  method: 'GET',
  targetUrl: 'www.example.com/index.html',
  statusCode: 200,
};

export function protocolSupportsDnsCache(protocolId: string): boolean {
  return protocolId === 'http' || protocolId === 'https' || protocolId === 'dns';
}

export function protocolSupportsTls0Rtt(protocolId: string): boolean {
  return protocolId === 'https' || protocolId === 'quic';
}

export function protocolSupportsRequestBar(protocolId: string): boolean {
  return (
    protocolId === 'http' ||
    protocolId === 'https' ||
    protocolId === 'dns' ||
    protocolId === 'quic' ||
    protocolId === 'websocket'
  );
}

export function protocolSupportsHttpControls(protocolId: string): boolean {
  return protocolId === 'http' || protocolId === 'https' || protocolId === 'quic';
}

export function parseTargetUrl(raw: string): { host: string; path: string } {
  const cleaned = raw
    .trim()
    .replace(/^(https?|wss?):\/\//i, '')
    .replace(/\s+/g, '');

  if (!cleaned) {
    return { host: 'www.example.com', path: '/index.html' };
  }

  const slashIdx = cleaned.indexOf('/');
  if (slashIdx === -1) {
    const safeHost = cleaned.replace(/[^a-zA-Z0-9.-]/g, '') || 'www.example.com';
    return { host: safeHost, path: '/' };
  }

  const hostPart = cleaned.slice(0, slashIdx).replace(/[^a-zA-Z0-9.-]/g, '');
  const pathPart = cleaned.slice(slashIdx).replace(/[^a-zA-Z0-9._~:/?#[\]@!$&'()*+,;=-]/g, '');

  return {
    host: hostPart || 'www.example.com',
    path: pathPart.startsWith('/') ? pathPart : `/${pathPart}`,
  };
}

function getStatusMeta(code: HttpStatusCode): {
  statusText: string;
  protocolAccent: PacketProtocol;
  contentType: string;
  bodySnippet: (host: string, path: string, method: HttpMethod) => string;
} {
  if (code === 404) {
    return {
      statusText: '404 Not Found',
      protocolAccent: 'HTTP', // Amber warning tint
      contentType: 'application/json; charset=UTF-8',
      bodySnippet: (host, path, method) =>
        `{"status":404,"error":"Not Found","method":"${method}","host":"${host}","path":"${path}"}`,
    };
  }
  if (code === 500) {
    return {
      statusText: '500 Server Error',
      protocolAccent: 'ERROR', // Red error tint
      contentType: 'application/json; charset=UTF-8',
      bodySnippet: (host, path, method) =>
        `{"status":500,"error":"Internal Server Error","method":"${method}","host":"${host}","path":"${path}"}`,
    };
  }
  return {
    statusText: '200 OK',
    protocolAccent: 'RESPONSE', // Pink normal response tint
    contentType: 'text/html; charset=UTF-8',
    bodySnippet: (host, path) =>
      `<!doctype html><html><title>${host}</title><body><h1>200 OK (${path})</h1></body></html>`,
  };
}

function replaceKnownDomains(text: string, host: string): string {
  return text
    .replace(/secure\.example\.com/g, host)
    .replace(/api\.example\.com/g, host)
    .replace(/h3\.example\.com/g, host)
    .replace(/wss\.stream\.io/g, host)
    .replace(/example\.com/g, host);
}

function clonePacketWithDomain(
  pkt: PacketDefinition,
  host: string,
  timeShiftMs: number
): PacketDefinition {
  const newFields: Record<string, string> = {};
  for (const [k, v] of Object.entries(pkt.headers.l7.fields)) {
    newFields[k] = replaceKnownDomains(v, host);
  }
  return {
    ...pkt,
    timeOffsetMs: Math.max(0, pkt.timeOffsetMs - timeShiftMs),
    label: replaceKnownDomains(pkt.label, host),
    info: replaceKnownDomains(pkt.info, host),
    payload: replaceKnownDomains(pkt.payload, host),
    headers: {
      ...pkt.headers,
      l7: {
        ...pkt.headers.l7,
        summary: replaceKnownDomains(pkt.headers.l7.summary, host),
        fields: newFields,
      },
    },
  };
}

export function applyLabConfig(
  baseProtocol: ProtocolDefinition,
  config: LabConfig
): ProtocolDefinition {
  if (!protocolSupportsRequestBar(baseProtocol.id)) {
    return baseProtocol;
  }

  const { host, path } = parseTargetUrl(config.targetUrl);
  const { method, statusCode } = config;
  const statusMeta = getStatusMeta(statusCode);
  const isDnsHit =
    config.dnsCache === 'hit' && protocolSupportsDnsCache(baseProtocol.id);
  const isTls0Rtt =
    config.tlsResumption === '0-rtt' && protocolSupportsTls0Rtt(baseProtocol.id);

  const shortPath = path.length > 16 ? `${path.slice(0, 15)}…` : path;
  const shortHost = host.length > 18 ? `${host.slice(0, 17)}…` : host;

  // Update server node sublabel to reflect custom host
  const nodes = baseProtocol.nodes.map((node) => ({
    ...node,
    sublabel: node.sublabel ? replaceKnownDomains(node.sublabel, host) : node.sublabel,
  }));

  let cumulativeTimeSavedMs = 0;

  const steps: ProtocolStep[] = baseProtocol.steps.map((step) => {
    const metadata: Record<string, string> = {};
    for (const [k, v] of Object.entries(step.metadata)) {
      metadata[k] = replaceKnownDomains(v, host);
    }

    let description = replaceKnownDomains(step.description, host);
    let badge = step.badge;
    let packets = step.packets.map((pkt) =>
      clonePacketWithDomain(pkt, host, cumulativeTimeSavedMs)
    );

    // 1. DNS Cache HIT handling
    if (isDnsHit) {
      if (step.id === 'http-client-request') {
        metadata.URL = `http://${host}${path}`;
        metadata.CACHE_STATUS = 'HIT (0ms local cache)';
        description = `You request ${method} http://${host}${path}. The browser finds an unexpired A record for ${host} in its local DNS cache (0ms), skipping external DNS lookup entirely.`;
        badge = { text: 'CACHED (0ms)', tone: 'emerald' };
        packets = [];
      } else if (step.id === 'http-dns-resolution') {
        metadata.CACHE_STATUS = 'HIT (0ms)';
        metadata.RESOLVER = 'Local Browser Cache';
        description = `DNS Cache HIT: ${host} resolved immediately to 93.184.216.34 from local memory (0ms). External UDP queries to 8.8.8.8 were bypassed.`;
        badge = { text: 'CACHED (0ms)', tone: 'emerald' };
        cumulativeTimeSavedMs += 24;
        packets = [];
      } else if (step.id === 'https-dns') {
        metadata.CACHE_STATUS = 'HIT (0ms)';
        metadata.RESOLVER = 'Local Browser Cache';
        description = `DNS Cache HIT: ${host} resolved immediately to 104.21.48.19 from local cache (0ms), eliminating the 18ms round trip to 1.1.1.1.`;
        badge = { text: 'CACHED (0ms)', tone: 'emerald' };
        cumulativeTimeSavedMs += 18;
        packets = [];
      } else if (step.id === 'dns-cache-check') {
        metadata.DOMAIN = host;
        metadata.BROWSER_CACHE = 'HIT (0ms)';
        metadata.OS_CACHE = 'VALID (TTL 240s)';
        description = `DNS Cache HIT: The browser already holds a fresh A record for ${host} (93.184.216.34) in memory. No recursive or authoritative network queries are needed.`;
        badge = { text: 'CACHED (0ms)', tone: 'emerald' };
        packets = [];
      } else if (step.id === 'dns-root-lookup' || step.id === 'dns-tld-auth') {
        badge = { text: 'CACHED (0ms)', tone: 'emerald' };
        description = `Skipped due to local DNS Cache HIT for ${host} (0ms).`;
        cumulativeTimeSavedMs += 40;
        packets = [];
      } else if (step.id === 'dns-reply') {
        metadata.TOTAL_HOPS = '0 servers (Local Cache)';
        metadata.TOTAL_TIME = '0 ms';
        badge = { text: 'CACHED (0ms)', tone: 'emerald' };
        description = `The local stub resolver returns the cached A record (93.184.216.34) for ${host} in 0ms.`;
        packets = packets.map((pkt) => ({
          ...pkt,
          from: 'client',
          to: 'client',
          timeOffsetMs: 0,
          label: `CACHE HIT: 93.184.216.34`,
          info: `Local DNS Cache HIT for ${host} -> 93.184.216.34 (0ms)`,
          payload: `DNS-CACHE-HIT host=${host} record=A ip=93.184.216.34 rtt=0ms`,
        }));
      }
    }

    // 2. TLS 0-RTT Resumption handling
    if (isTls0Rtt) {
      if (step.id === 'https-tls-handshake') {
        badge = { text: '0-RTT EARLY DATA', tone: 'violet' };
        metadata.PROTOCOL = 'TLS 1.3 (0-RTT PSK)';
        metadata.RESUMPTION = 'Session Ticket (Early Data)';
        description = `TLS 1.3 0-RTT Resumption: Using a cached Pre-Shared Key (PSK) from a prior visit to ${host}, the client sends encrypted ${method} ${path} early data alongside ClientHello—cutting a full round trip.`;

        // Compress 3-packet handshake into 2 packets (ClientHello + Early Data, ServerHello + Finished)
        const pClient = packets[0];
        const pServer = packets[1];
        if (pClient && pServer) {
          packets = [
            {
              ...pClient,
              label: `ClientHello + 0-RTT`,
              info: `TLSv1.3 ClientHello (PSK) + 0-RTT Early Data [${method} ${path}]`,
              headers: {
                ...pClient.headers,
                l7: {
                  ...pClient.headers.l7,
                  protocol: 'TLSv1.3 0-RTT Early Data',
                  summary: `ClientHello + Encrypted ${method} ${path}`,
                  fields: {
                    ...pClient.headers.l7.fields,
                    PSK_MODE: '0-RTT Early Data',
                    EARLY_HTTP: `${method} ${path} HTTP/2`,
                  },
                },
              },
              payload: `TLS1.3 ClientHello psk=ticket_9a4f [0-RTT EARLY DATA: ${method} ${path} HTTP/2 Host: ${host}]`,
            },
            {
              ...pServer,
              timeOffsetMs: Math.max(0, pServer.timeOffsetMs - 14),
              label: 'ServerHello + Finished',
              info: 'TLSv1.3 ServerHello, EncryptedExtensions, Finished (0-RTT Accepted)',
              sizeBytes: 640,
            },
          ];
          cumulativeTimeSavedMs += 26;
        }
      } else if (step.id === 'quic-handshake') {
        badge = { text: '0-RTT EARLY DATA', tone: 'violet' };
        metadata.HANDSHAKE = '0-RTT (PSK Early Data)';
        description = `QUIC 0-RTT Resumption: Reusing a cached TLS 1.3 session ticket for ${host}, the client coalesces its Initial packet with a 0-RTT encrypted ${method} ${path} request on the very first flight.`;
        packets = packets.map((pkt, idx) =>
          idx === 0
            ? {
                ...pkt,
                label: `0-RTT (${method} ${shortPath})`,
                info: `QUIC Initial + 0-RTT Early Data [${method} ${path} Host: ${host}]`,
                headers: {
                  ...pkt.headers,
                  l7: {
                    ...pkt.headers.l7,
                    protocol: 'QUIC 0-RTT Initial',
                    summary: `Coalesced Initial + 0-RTT ${method} ${path}`,
                    fields: {
                      ...pkt.headers.l7.fields,
                      RESUMPTION: '0-RTT PSK Accepted',
                      EARLY_STREAM: `${method} ${path}`,
                    },
                  },
                },
                payload: `QUIC-0RTT dcid=8f3a91c0 STREAM(id=0 ${method} ${path} Host: ${host})`,
              }
            : {
                ...pkt,
                timeOffsetMs: Math.max(0, pkt.timeOffsetMs - 12),
              }
        );
        cumulativeTimeSavedMs += 22;
      }
    }

    // 3. HTTP / HTTPS / QUIC Request & Response Customization
    if (protocolSupportsHttpControls(baseProtocol.id)) {
      if (step.id === 'http-client-request' && !isDnsHit) {
        metadata.URL = `http://${host}${path}`;
        metadata.METHOD = method;
      }

      if (step.id === 'http-exchange') {
        metadata.METHOD = `${method} ${path} HTTP/1.1`;
        metadata.HOST = host;
        metadata.STATUS = statusMeta.statusText;
        metadata.CONTENT_TYPE = statusMeta.contentType;
        if (statusCode !== 200) {
          badge = {
            text: statusMeta.statusText,
            tone: statusCode === 500 ? 'red' : 'amber',
          };
        }

        const postBody =
          method === 'POST' ? `\r\nContent-Type: application/json\r\n\r\n{"client":"SynAck","target":"${path}"}` : '\r\n';
        const respBody = statusMeta.bodySnippet(host, path, method);

        packets = packets.map((pkt) => {
          if (pkt.id === 'http-p7') {
            return {
              ...pkt,
              label: `${method} ${shortPath}`,
              info: `${method} ${path} HTTP/1.1 (Host: ${host})`,
              sizeBytes: method === 'POST' ? 496 : 412,
              headers: {
                ...pkt.headers,
                l7: {
                  protocol: 'HTTP/1.1 Request',
                  summary: `${method} ${path} HTTP/1.1`,
                  fields: {
                    Method: method,
                    Path: path,
                    Host: host,
                    Connection: 'keep-alive',
                  },
                },
              },
              payload: `${method} ${path} HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: SynAck/1.0${postBody}`,
            };
          }
          if (pkt.id === 'http-p8') {
            return {
              ...pkt,
              protocol: statusMeta.protocolAccent,
              label: statusMeta.statusText,
              info: `HTTP/1.1 ${statusMeta.statusText} (${statusMeta.contentType.split(';')[0]}, ${respBody.length} bytes)`,
              sizeBytes: statusCode === 200 ? 1384 : 296,
              headers: {
                ...pkt.headers,
                l7: {
                  protocol: 'HTTP/1.1 Response',
                  summary: `${statusMeta.statusText} — ${statusMeta.contentType.split(';')[0]}`,
                  fields: {
                    Status: statusMeta.statusText,
                    'Content-Type': statusMeta.contentType,
                    'Content-Length': String(respBody.length),
                  },
                },
              },
              payload: `HTTP/1.1 ${statusMeta.statusText}\r\nContent-Type: ${statusMeta.contentType}\r\n\r\n${respBody}`,
            };
          }
          return pkt;
        });
      }

      if (step.id === 'https-encrypted-exchange') {
        metadata.STATUS = `${statusMeta.statusText} (Encrypted)`;
        metadata.REQUEST = `${method} ${path}`;
        if (statusCode !== 200) {
          badge = {
            text: statusMeta.statusText,
            tone: statusCode === 500 ? 'red' : 'amber',
          };
        }
        const respBody = statusMeta.bodySnippet(host, path, method);

        packets = packets.map((pkt) => {
          if (pkt.id === 'https-p9') {
            return {
              ...pkt,
              label: `TLS (${method} ${shortPath})`,
              info: `TLSv1.3 Application Data [Encrypted ${method} ${path} Host: ${host}]`,
              headers: {
                ...pkt.headers,
                l7: {
                  ...pkt.headers.l7,
                  summary: `Encrypted ${method} ${host}${path}`,
                  fields: {
                    ...pkt.headers.l7.fields,
                    METHOD: method,
                    PATH: path,
                    HOST: host,
                  },
                },
              },
              payload: `17 03 03 01 b8 [AEAD CIPHERTEXT: ${method} ${path} HTTP/2 Host: ${host}]`,
            };
          }
          if (pkt.id === 'https-p10') {
            return {
              ...pkt,
              protocol: statusMeta.protocolAccent,
              label: `TLS (${statusMeta.statusText})`,
              info: `TLSv1.3 Application Data [Encrypted HTTP ${statusMeta.statusText}]`,
              headers: {
                ...pkt.headers,
                l7: {
                  ...pkt.headers.l7,
                  summary: `Encrypted ${statusMeta.statusText}`,
                  fields: {
                    ...pkt.headers.l7.fields,
                    STATUS: `${statusMeta.statusText} (decrypted)`,
                    CONTENT_TYPE: statusMeta.contentType.split(';')[0],
                  },
                },
              },
              payload: `17 03 03 05 c4 [AEAD CIPHERTEXT: HTTP/2 ${statusMeta.statusText} ${respBody}]`,
            };
          }
          return pkt;
        });
      }

      if (step.id === 'quic-streams') {
        metadata.REQUEST = `${method} ${path}`;
        metadata.STATUS = statusMeta.statusText;
        if (statusCode !== 200) {
          badge = {
            text: statusMeta.statusText,
            tone: statusCode === 500 ? 'red' : 'amber',
          };
        }
        const respBody = statusMeta.bodySnippet(host, path, method);

        packets = packets.map((pkt) => {
          if (pkt.id === 'quic-p3') {
            return {
              ...pkt,
              label: `H3 ${method} ${shortPath}`,
              info: `QUIC 1-RTT [STREAM id=0 ${method} ${path}, STREAM id=4 GET /api/feed]`,
              headers: {
                ...pkt.headers,
                l7: {
                  ...pkt.headers.l7,
                  fields: {
                    ...pkt.headers.l7.fields,
                    STREAM_0: `${method} ${path}`,
                    HOST: host,
                  },
                },
              },
              payload: `QUIC-1RTT dcid=4b12e001 STREAM(id=0 ${method} ${path} Host: ${host})`,
            };
          }
          if (pkt.id === 'quic-p4') {
            return {
              ...pkt,
              protocol: statusMeta.protocolAccent,
              label: `H3 ${statusMeta.statusText}`,
              info: `QUIC 1-RTT [STREAM id=0 ${statusMeta.statusText}, STREAM id=4 200 OK]`,
              headers: {
                ...pkt.headers,
                l7: {
                  ...pkt.headers.l7,
                  summary: `HTTP/3 ${statusMeta.statusText} on Stream 0`,
                  fields: {
                    ...pkt.headers.l7.fields,
                    STREAM_0: `${statusMeta.statusText} (${statusMeta.contentType.split(';')[0]})`,
                  },
                },
              },
              payload: `QUIC-1RTT STREAM(id=0 ${statusMeta.statusText} ${respBody})`,
            };
          }
          return pkt;
        });
      }
    }

    // 4. DNS / WebSocket domain pill update
    if (baseProtocol.id === 'dns' && !isDnsHit) {
      packets = packets.map((pkt) =>
        pkt.protocol === 'DNS'
          ? {
              ...pkt,
              label: pkt.id === 'dns-p1' ? `QUERY A ${shortHost}` : `A? ${shortHost}`,
            }
          : pkt
      );
    }

    if (baseProtocol.id === 'websocket' && step.id === 'ws-upgrade') {
      packets = packets.map((pkt) =>
        pkt.id === 'ws-p1'
          ? {
              ...pkt,
              label: `GET ${shortPath} Upgrade`,
              info: `GET ${path} HTTP/1.1 (Host: ${host}, Upgrade: websocket)`,
              payload: `GET ${path} HTTP/1.1\r\nHost: ${host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n`,
            }
          : pkt
      );
    }

    return {
      ...step,
      description,
      metadata,
      badge,
      packets,
    };
  });

  // Update TOTAL_TIME metadata on final step if present
  const allPkts = steps.flatMap((s) => s.packets);
  const finalTimeMs = allPkts[allPkts.length - 1]?.timeOffsetMs ?? 0;
  const lastStep = steps[steps.length - 1];
  if (lastStep && 'TOTAL_TIME' in lastStep.metadata) {
    lastStep.metadata = {
      ...lastStep.metadata,
      TOTAL_TIME: `${finalTimeMs} ms`,
    };
  }

  return {
    ...baseProtocol,
    nodes,
    steps,
  };
}
