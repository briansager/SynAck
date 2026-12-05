import { Database, Globe, Shield, Zap } from 'lucide-react';
import {
  protocolSupportsDnsCache,
  protocolSupportsHttpControls,
  protocolSupportsRequestBar,
  protocolSupportsTls0Rtt,
  type HttpMethod,
  type HttpStatusCode,
  type LabConfig,
} from '../utils/applyLabConfig';
import type { ProtocolDefinition } from '../data/protocols';

interface LabTogglesProps {
  protocolId: string;
  labConfig: LabConfig;
  onUpdateLabConfig: (patch: Partial<LabConfig>) => void;
}

export function LabTogglesStrip({
  protocolId,
  labConfig,
  onUpdateLabConfig,
}: LabTogglesProps) {
  const showDns = protocolSupportsDnsCache(protocolId);
  const showTls = protocolSupportsTls0Rtt(protocolId);

  if (!showDns && !showTls) return null;

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {showDns && (
        <div
          className="flex items-center bg-[var(--bg-panel)]/95 border border-[var(--border-subtle)] rounded-md p-0.5 text-[10px] font-mono"
          title="Toggle Browser DNS Cache (MISS vs HIT 0ms)"
        >
          <span className="px-1.5 text-slate-500 hidden sm:flex items-center gap-1">
            <Database className="w-3 h-3 text-sky-400" />
            DNS
          </span>
          <button
            type="button"
            onClick={() => onUpdateLabConfig({ dnsCache: 'miss' })}
            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer border ${
              labConfig.dnsCache === 'miss'
                ? 'bg-[var(--bg-elevated)] text-slate-200 border-[var(--border-strong)] font-semibold'
                : 'text-slate-500 hover:text-slate-300 border-transparent'
            }`}
          >
            MISS
          </button>
          <button
            type="button"
            onClick={() => onUpdateLabConfig({ dnsCache: 'hit' })}
            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer border ${
              labConfig.dnsCache === 'hit'
                ? 'bg-emerald-400/20 text-emerald-300 border-emerald-400/50 font-semibold'
                : 'text-slate-500 hover:text-slate-300 border-transparent'
            }`}
          >
            HIT
          </button>
        </div>
      )}

      {showTls && (
        <div
          className="flex items-center bg-[var(--bg-panel)]/95 border border-[var(--border-subtle)] rounded-md p-0.5 text-[10px] font-mono"
          title="Toggle TLS 1.3 Resumption (1-RTT vs 0-RTT Early Data)"
        >
          <span className="px-1.5 text-slate-500 hidden sm:flex items-center gap-1">
            <Shield className="w-3 h-3 text-violet-400" />
            TLS
          </span>
          <button
            type="button"
            onClick={() => onUpdateLabConfig({ tlsResumption: '1-rtt' })}
            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer border ${
              labConfig.tlsResumption === '1-rtt'
                ? 'bg-[var(--bg-elevated)] text-slate-200 border-[var(--border-strong)] font-semibold'
                : 'text-slate-500 hover:text-slate-300 border-transparent'
            }`}
          >
            1-RTT
          </button>
          <button
            type="button"
            onClick={() => onUpdateLabConfig({ tlsResumption: '0-rtt' })}
            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer border ${
              labConfig.tlsResumption === '0-rtt'
                ? 'bg-violet-400/20 text-violet-300 border-violet-400/50 font-semibold shadow-[0_0_12px_rgba(167,139,250,0.35)]'
                : 'text-slate-500 hover:text-slate-300 border-transparent'
            }`}
          >
            0-RTT
          </button>
        </div>
      )}
    </div>
  );
}

interface RequestComposerBarProps {
  protocol: ProtocolDefinition;
  labConfig: LabConfig;
  onUpdateLabConfig: (patch: Partial<LabConfig>) => void;
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'DELETE'];
const STATUSES: { code: HttpStatusCode; label: string }[] = [
  { code: 200, label: '200 OK' },
  { code: 404, label: '404' },
  { code: 500, label: '500' },
];

function getSchemePrefix(protocolId: string): string {
  switch (protocolId) {
    case 'http':
      return 'http://';
    case 'https':
      return 'https://';
    case 'quic':
      return 'h3://';
    case 'websocket':
      return 'wss://';
    case 'dns':
      return 'dns://';
    default:
      return '';
  }
}

export function RequestComposerBar({
  protocol,
  labConfig,
  onUpdateLabConfig,
}: RequestComposerBarProps) {
  if (!protocolSupportsRequestBar(protocol.id)) return null;

  const showHttpControls = protocolSupportsHttpControls(protocol.id);
  const scheme = getSchemePrefix(protocol.id);

  const allPkts = protocol.steps.flatMap((s) => s.packets);
  const totalRttMs = allPkts[allPkts.length - 1]?.timeOffsetMs ?? 0;

  return (
    <div className="px-3 sm:px-4 pb-1.5 z-10 shrink-0">
      <div className="rounded-lg bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] px-2.5 py-1.5 flex flex-wrap items-center gap-2 backdrop-blur-sm">
        {/* HTTP Method Selector */}
        {showHttpControls && (
          <div className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-md p-0.5 shrink-0">
            {METHODS.map((m) => {
              const active = labConfig.method === m;
              const activeClass =
                m === 'DELETE'
                  ? 'bg-red-500/20 text-red-300 border-red-400/50'
                  : m === 'POST'
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/50'
                  : 'bg-sky-400/20 text-sky-300 border-sky-400/50';
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateLabConfig({ method: m })}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold transition-colors cursor-pointer border ${
                    active
                      ? activeClass
                      : 'text-slate-500 hover:text-slate-300 border-transparent'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        )}

        {/* Editable Host & Path Input */}
        <label className="flex-1 min-w-[170px] flex items-center gap-1.5 bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus-within:border-sky-400/60 rounded-md px-2 py-1 transition-colors">
          <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="text-[11px] font-mono text-slate-500 select-none shrink-0">
            {scheme}
          </span>
          <input
            type="text"
            value={labConfig.targetUrl}
            onChange={(e) => onUpdateLabConfig({ targetUrl: e.target.value })}
            placeholder="api.synack.dev/v1/health"
            aria-label="Target domain and path"
            className="flex-1 min-w-0 bg-transparent text-[11px] font-mono text-slate-100 placeholder:text-slate-600 outline-none"
          />
        </label>

        {/* Response Status Toggle */}
        {showHttpControls && (
          <div className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-md p-0.5 shrink-0">
            {STATUSES.map((s) => {
              const active = labConfig.statusCode === s.code;
              const activeClass =
                s.code === 500
                  ? 'bg-red-500/20 text-red-300 border-red-400/50'
                  : s.code === 404
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/50'
                  : 'bg-emerald-400/20 text-emerald-300 border-emerald-400/50';
              return (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => onUpdateLabConfig({ statusCode: s.code })}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold transition-colors cursor-pointer border ${
                    active
                      ? activeClass
                      : 'text-slate-500 hover:text-slate-300 border-transparent'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Live Total RTT Readout */}
        <div
          className="hidden md:flex items-center gap-1 px-2 py-1 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[10px] font-mono text-slate-300 shrink-0"
          title="Recalculated total simulated latency"
        >
          <Zap className="w-3 h-3 text-emerald-400" />
          <span>{totalRttMs}ms</span>
        </div>
      </div>
    </div>
  );
}
