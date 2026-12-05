import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Cpu,
  Layers,
  ScanSearch,
  X,
} from 'lucide-react';
import {
  PROTOCOL_ACCENTS,
  type PacketDefinition,
} from '../data/protocols';
import { useI18n } from '../i18n/I18nContext';

interface PacketXRayModalProps {
  packet: PacketDefinition | null;
  onClose: () => void;
}

interface HexRow {
  offset: string;
  hexLeft: string;
  hexRight: string;
  ascii: string;
}

function generateHexDump(payload: string): HexRow[] {
  const bytes: number[] = [];
  for (let i = 0; i < payload.length; i++) {
    bytes.push(payload.charCodeAt(i) & 0xff);
  }
  const rows: HexRow[] = [];
  const bytesPerRow = 16;

  for (let i = 0; i < bytes.length; i += bytesPerRow) {
    const slice = bytes.slice(i, i + bytesPerRow);
    const hexTokens = slice.map((b) => b.toString(16).padStart(2, '0'));
    while (hexTokens.length < bytesPerRow) {
      hexTokens.push('  ');
    }
    const hexLeft = hexTokens.slice(0, 8).join(' ');
    const hexRight = hexTokens.slice(8, 16).join(' ');
    const ascii = slice
      .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
      .join('');

    rows.push({
      offset: i.toString(16).padStart(4, '0'),
      hexLeft,
      hexRight,
      ascii,
    });
  }
  return rows;
}

type LayerKey = 'l2' | 'l3' | 'l4' | 'l7';

export function PacketXRayModal({ packet, onClose }: PacketXRayModalProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState<Record<LayerKey, boolean>>({
    l2: true,
    l3: true,
    l4: true,
    l7: true,
  });

  useEffect(() => {
    if (!packet) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [packet, onClose]);

  const hexRows = useMemo(
    () => (packet ? generateHexDump(packet.payload) : []),
    [packet]
  );

  const toggleLayer = (key: LayerKey) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AnimatePresence>
      {packet && (
        <motion.div
          key="xray-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-end"
        >
          <motion.aside
            key="xray-drawer"
            initial={{ x: 48, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 48, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-[560px] bg-[var(--bg-panel)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            {(() => {
              const accent = PROTOCOL_ACCENTS[packet.protocol];
              const { l2, l3, l4, l7 } = packet.headers;

              return (
                <>
                  <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 bg-[var(--bg-canvas)]/70">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border flex items-center justify-center shrink-0"
                        style={{ borderColor: `${accent.color}55` }}
                      >
                        <ScanSearch
                          className="w-4 h-4"
                          style={{ color: accent.color }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono uppercase tracking-[0.14em] text-slate-400">
                            {t('packetXRay')}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${accent.bgClass} ${accent.textClass} ${accent.borderClass}`}
                          >
                            {packet.protocol}
                          </span>
                        </div>
                        <div className="text-sm font-mono font-semibold text-slate-100 truncate">
                          {packet.label}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onClose}
                      className="w-8 h-8 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="Close Packet X-Ray"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Summary Strip */}
                  <div className="px-5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <div className="flex items-center gap-1.5 text-slate-200">
                      <span>{l3.srcIp}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      <span>{l3.dstIp}</span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-400">
                      <span>{packet.sizeBytes} bytes</span>
                      <span>•</span>
                      <span>+{(packet.timeOffsetMs / 1000).toFixed(3)}s</span>
                    </div>
                  </div>

                  {/* Scrollable Encapsulated OSI Layers + Hex Dump */}
                  <div className="flex-1 overflow-y-auto p-5 space-y-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500">
                      <Layers className="w-3.5 h-3.5 text-sky-400" />
                      <span>{t('encapsulatedOsi')}</span>
                    </div>

                    {/* L2 Frame */}
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleLayer('l2')}
                        className="w-full px-3.5 py-2 flex items-center justify-between bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {expanded.l2 ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-700/50 text-slate-300 border border-slate-600/50">
                            L2
                          </span>
                          <span className="text-xs font-medium text-slate-200">
                            Ethernet II Frame
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          {l2.etherType}
                        </span>
                      </button>
                      {expanded.l2 && (
                        <div className="px-3.5 py-2.5 grid grid-cols-2 gap-2 text-[11px] font-mono border-t border-[var(--border-subtle)]">
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Source MAC</div>
                            <div className="text-slate-200">{l2.srcMac}</div>
                          </div>
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Dest MAC</div>
                            <div className="text-slate-200">{l2.dstMac}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* L3 IPv4 */}
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleLayer('l3')}
                        className="w-full px-3.5 py-2 flex items-center justify-between bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {expanded.l3 ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-sky-400/15 text-sky-400 border border-sky-400/40">
                            L3
                          </span>
                          <span className="text-xs font-medium text-slate-200">
                            Internet Protocol v4
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          TTL={l3.ttl} • {l3.protocol}
                        </span>
                      </button>
                      {expanded.l3 && (
                        <div className="px-3.5 py-2.5 grid grid-cols-2 gap-2 text-[11px] font-mono border-t border-[var(--border-subtle)]">
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Source IP</div>
                            <div className="text-sky-300">{l3.srcIp}</div>
                          </div>
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Dest IP</div>
                            <div className="text-sky-300">{l3.dstIp}</div>
                          </div>
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Time To Live</div>
                            <div className="text-slate-200">{l3.ttl} hops</div>
                          </div>
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Next Protocol</div>
                            <div className="text-slate-200">{l3.protocol}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* L4 Transport */}
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleLayer('l4')}
                        className="w-full px-3.5 py-2 flex items-center justify-between bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {expanded.l4 ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-400/15 text-emerald-400 border border-emerald-400/40">
                            L4
                          </span>
                          <span className="text-xs font-medium text-slate-200">
                            {l4.protocol} Transport Header
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-300">
                          {l4.srcPort} → {l4.dstPort}
                        </span>
                      </button>
                      {expanded.l4 && (
                        <div className="px-3.5 py-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono border-t border-[var(--border-subtle)]">
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Src Port</div>
                            <div className="text-emerald-300">{l4.srcPort}</div>
                          </div>
                          <div>
                            <div className="text-[9.5px] text-slate-500 uppercase">Dst Port</div>
                            <div className="text-emerald-300">{l4.dstPort}</div>
                          </div>
                          {l4.flags && (
                            <div>
                              <div className="text-[9.5px] text-slate-500 uppercase">Flags</div>
                              <div className="text-amber-300">[{l4.flags}]</div>
                            </div>
                          )}
                          {l4.seq !== undefined && (
                            <div>
                              <div className="text-[9.5px] text-slate-500 uppercase">Seq</div>
                              <div className="text-slate-200">{l4.seq}</div>
                            </div>
                          )}
                          {l4.ack !== undefined && (
                            <div>
                              <div className="text-[9.5px] text-slate-500 uppercase">Ack</div>
                              <div className="text-slate-200">{l4.ack}</div>
                            </div>
                          )}
                          {l4.window !== undefined && (
                            <div>
                              <div className="text-[9.5px] text-slate-500 uppercase">Window</div>
                              <div className="text-slate-200">{l4.window}</div>
                            </div>
                          )}
                          {l4.length !== undefined && (
                            <div>
                              <div className="text-[9.5px] text-slate-500 uppercase">UDP Length</div>
                              <div className="text-slate-200">{l4.length} B</div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* L7 Application Payload */}
                    <div
                      className="rounded-lg border bg-[var(--bg-canvas)] overflow-hidden"
                      style={{ borderColor: `${accent.color}44` }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleLayer('l7')}
                        className="w-full px-3.5 py-2 flex items-center justify-between bg-[var(--bg-elevated)]/60 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {expanded.l7 ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span
                            className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${accent.bgClass} ${accent.textClass} ${accent.borderClass}`}
                          >
                            L7
                          </span>
                          <span className="text-xs font-medium text-slate-200">
                            {l7.protocol}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 truncate max-w-[200px]">
                          {l7.summary}
                        </span>
                      </button>
                      {expanded.l7 && (
                        <div className="px-3.5 py-2.5 space-y-2 border-t border-[var(--border-subtle)]">
                          <div className="divide-y divide-[var(--border-subtle)]/60">
                            {Object.entries(l7.fields).map(([k, v]) => (
                              <div
                                key={k}
                                className="py-1.5 flex items-baseline justify-between gap-3 text-[11px] font-mono"
                              >
                                <span className="text-slate-500 shrink-0">{k}</span>
                                <span className="text-slate-200 text-right break-all">
                                  {v}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Hex / ASCII Dump Preview */}
                    <div className="pt-1 space-y-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500">
                        <Cpu className="w-3.5 h-3.5 text-sky-400" />
                        <span>{t('payloadHexDump')}</span>
                      </div>

                      <div
                        dir="ltr"
                        className="rounded-lg bg-[#07090D] border border-[var(--border-subtle)] p-3 overflow-x-auto"
                      >
                        <pre className="font-mono text-[10.5px] leading-relaxed text-slate-300 m-0">
                          {hexRows.map((row) => (
                            <div key={row.offset} className="whitespace-pre">
                              <span className="text-slate-600">{row.offset}</span>
                              {'  '}
                              <span className="text-sky-300/90">{row.hexLeft}</span>
                              {'  '}
                              <span className="text-sky-300/75">{row.hexRight}</span>
                              {'  '}
                              <span className="text-slate-600">|</span>
                              <span className="text-emerald-300/90">{row.ascii}</span>
                              <span className="text-slate-600">|</span>
                            </div>
                          ))}
                        </pre>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
