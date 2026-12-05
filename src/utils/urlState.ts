import { PROTOCOLS } from '../data/protocols';
import type { FaultMode } from '../hooks/useSimulation';
import {
  DEFAULT_LAB_CONFIG,
  type HttpMethod,
  type HttpStatusCode,
  type LabConfig,
} from './applyLabConfig';
import {
  clampNetworkConditions,
  DEFAULT_NETWORK_CONDITIONS,
  type NetworkConditions,
} from './networkConditions';

export type StageViewMode = 'network' | 'sequence' | 'race' | 'debug';

export interface UrlSyncState {
  protocolId: string;
  viewMode: StageViewMode;
  faultMode: FaultMode;
  labConfig: LabConfig;
  networkConditions: NetworkConditions;
}

const VALID_VIEWS = new Set<StageViewMode>(['network', 'sequence', 'race', 'debug']);
const VALID_METHODS = new Set<HttpMethod>(['GET', 'POST', 'DELETE']);
const VALID_STATUSES = new Set<HttpStatusCode>([200, 404, 500]);

export function parseUrlHashState(): UrlSyncState {
  const defaults: UrlSyncState = {
    protocolId: PROTOCOLS[0].id,
    viewMode: 'network',
    faultMode: 'none',
    labConfig: { ...DEFAULT_LAB_CONFIG },
    networkConditions: { ...DEFAULT_NETWORK_CONDITIONS },
  };

  if (typeof window === 'undefined') return defaults;

  const rawHash = window.location.hash.replace(/^#\/?\??/, '');
  if (!rawHash) return defaults;

  const params = new URLSearchParams(rawHash);

  const p = params.get('p');
  if (p && PROTOCOLS.some((proto) => proto.id === p)) {
    defaults.protocolId = p;
  }

  const v = params.get('v') as StageViewMode | null;
  if (v && VALID_VIEWS.has(v)) {
    defaults.viewMode = v;
  }

  const f = params.get('f');
  if (f === 'latency' || f === 'drop') {
    defaults.faultMode = f;
  } else if (f === 'normal') {
    defaults.faultMode = 'none';
  }

  const dns = params.get('dns');
  if (dns === 'hit') {
    defaults.labConfig.dnsCache = 'hit';
  } else if (dns === 'miss') {
    defaults.labConfig.dnsCache = 'miss';
  }

  const tls = params.get('tls');
  if (tls === '0rtt') {
    defaults.labConfig.tlsResumption = '0-rtt';
  } else if (tls === '1rtt') {
    defaults.labConfig.tlsResumption = '1-rtt';
  }

  const m = params.get('m')?.toUpperCase() as HttpMethod | undefined;
  if (m && VALID_METHODS.has(m)) {
    defaults.labConfig.method = m;
  }

  const stRaw = params.get('st');
  if (stRaw) {
    const parsedStatus = Number(stRaw) as HttpStatusCode;
    if (VALID_STATUSES.has(parsedStatus)) {
      defaults.labConfig.statusCode = parsedStatus;
    }
  }

  const rttRaw = params.get('rtt');
  const jitterRaw = params.get('jitter');
  const lossRaw = params.get('loss');
  if (rttRaw !== null || jitterRaw !== null || lossRaw !== null) {
    defaults.networkConditions = clampNetworkConditions({
      latencyMs: rttRaw !== null ? Number(rttRaw) : 0,
      jitterMs: jitterRaw !== null ? Number(jitterRaw) : 0,
      lossPct: lossRaw !== null ? Number(lossRaw) : 0,
    });
  }

  return defaults;
}

export function serializeUrlHashState(state: UrlSyncState): string {
  const params = new URLSearchParams();
  params.set('p', state.protocolId);
  params.set('v', state.viewMode);

  if (state.faultMode !== 'none') {
    params.set('f', state.faultMode);
  }
  if (state.labConfig.dnsCache === 'hit') {
    params.set('dns', 'hit');
  }
  if (state.labConfig.tlsResumption === '0-rtt') {
    params.set('tls', '0rtt');
  }
  if (state.labConfig.method !== 'GET') {
    params.set('m', state.labConfig.method);
  }
  if (state.labConfig.statusCode !== 200) {
    params.set('st', String(state.labConfig.statusCode));
  }
  if (state.networkConditions.latencyMs > 0) {
    params.set('rtt', String(state.networkConditions.latencyMs));
  }
  if (state.networkConditions.jitterMs > 0) {
    params.set('jitter', String(state.networkConditions.jitterMs));
  }
  if (state.networkConditions.lossPct > 0) {
    params.set('loss', String(state.networkConditions.lossPct));
  }

  return `#${params.toString()}`;
}

export function syncUrlHash(state: UrlSyncState): void {
  if (typeof window === 'undefined') return;
  const nextHash = serializeUrlHashState(state);
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, '', nextHash);
  }
}
