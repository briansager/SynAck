export * from './types';
import { APPLICATION_PROTOCOLS } from './application';
import { CORE_PROTOCOLS } from './core';
import { SECURITY_PROTOCOLS } from './security';
import { MEDIA_PROTOCOLS } from './media';
import { MAIL_FILE_PROTOCOLS } from './mailFiles';
import { PROXY_OT_PROTOCOLS } from './proxyOt';
import { SECURITY_MODERN_PACK } from './securityPack';
import type { ProtocolDefinition } from './types';

const ALL_RAW: ProtocolDefinition[] = [
  ...APPLICATION_PROTOCOLS,
  ...SECURITY_PROTOCOLS,
  ...CORE_PROTOCOLS,
  ...SECURITY_MODERN_PACK,
  ...MEDIA_PROTOCOLS,
  ...MAIL_FILE_PROTOCOLS,
  ...PROXY_OT_PROTOCOLS,
];

const byId = new Map<string, ProtocolDefinition>();
ALL_RAW.forEach((p) => byId.set(p.id, p));

const FLAGSHIP_ORDER = [
  'http',
  'https',
  'dns',
  'websocket',
  'tcp',
  'quic',
  'webrtc',
  'ssh',
];

const flagship = FLAGSHIP_ORDER.map((id) => byId.get(id)).filter(
  (p): p is ProtocolDefinition => Boolean(p)
);
const rest = ALL_RAW.filter((p) => !FLAGSHIP_ORDER.includes(p.id));

export const PROTOCOLS: ProtocolDefinition[] = [...flagship, ...rest];

export function getProtocolById(id: string): ProtocolDefinition | undefined {
  return byId.get(id);
}

export {
  APPLICATION_PROTOCOLS,
  CORE_PROTOCOLS,
  SECURITY_PROTOCOLS,
  MEDIA_PROTOCOLS,
  MAIL_FILE_PROTOCOLS,
  PROXY_OT_PROTOCOLS,
  SECURITY_MODERN_PACK,
};
