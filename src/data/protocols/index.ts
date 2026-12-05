export * from './types';
import { APPLICATION_PROTOCOLS } from './application';
import { CORE_PROTOCOLS } from './core';
import { SECURITY_PROTOCOLS } from './security';
import type { ProtocolDefinition } from './types';

// Ordered so familiar flagship protocols (HTTP, HTTPS, DNS) appear first,
// followed by Application, Security, and the full Core Networking Pack.
const byId = new Map<string, ProtocolDefinition>();
[...APPLICATION_PROTOCOLS, ...SECURITY_PROTOCOLS, ...CORE_PROTOCOLS].forEach(
  (p) => byId.set(p.id, p)
);

const FLAGSHIP_ORDER = ['http', 'https', 'dns', 'websocket', 'tcp', 'quic', 'webrtc', 'ssh'];
const flagship = FLAGSHIP_ORDER.map((id) => byId.get(id)).filter(
  (p): p is ProtocolDefinition => Boolean(p)
);
const rest = [...CORE_PROTOCOLS, ...APPLICATION_PROTOCOLS, ...SECURITY_PROTOCOLS].filter(
  (p) => !FLAGSHIP_ORDER.includes(p.id)
);

export const PROTOCOLS: ProtocolDefinition[] = [...flagship, ...rest];

export function getProtocolById(id: string): ProtocolDefinition | undefined {
  return byId.get(id);
}

export { APPLICATION_PROTOCOLS, CORE_PROTOCOLS, SECURITY_PROTOCOLS };
