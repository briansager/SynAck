import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Download,
  Filter,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  SkipBack,
  StepForward,
  Terminal,
  X,
} from 'lucide-react';
import {
  PROTOCOL_ACCENTS,
  type ProtocolDefinition,
} from '../data/protocols';
import type {
  FaultMode,
  FlatPacketEntry,
  PlaybackSpeed,
} from '../hooks/useSimulation';
import type { LabConfig } from '../utils/applyLabConfig';
import {
  exportCaptureJson,
  exportCaptureTxt,
} from '../utils/exportCapture';
import { compilePacketFilter } from '../utils/packetFilter';
import { useI18n } from '../i18n/I18nContext';

interface PacketFlowPanelProps {
  protocol: ProtocolDefinition;
  packetLog: FlatPacketEntry[];
  currentGlobalPacketIndex: number;
  totalPackets: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  faultMode: FaultMode;
  labConfig: LabConfig;
  onSetSpeed: (speed: PlaybackSpeed) => void;
  onSetFaultMode: (mode: FaultMode) => void;
  onTogglePlay: () => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onReset: () => void;
  onInspectPacket: (entry: FlatPacketEntry) => void;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2];

const FAULT_MODES: { id: FaultMode; label: string; short: string }[] = [
  { id: 'none', label: 'NORMAL', short: 'NORM' },
  { id: 'latency', label: 'LATENCY', short: 'LAT' },
  { id: 'drop', label: 'DROP', short: 'DROP' },
];

const QUICK_FILTERS = ['error', 'tcp', 'dns', 'tls', 'size>100'] as const;

export function PacketFlowPanel({
  protocol,
  packetLog,
  currentGlobalPacketIndex,
  totalPackets,
  isPlaying,
  speed,
  faultMode,
  labConfig,
  onSetSpeed,
  onSetFaultMode,
  onTogglePlay,
  onStepForward,
  onStepBack,
  onReset,
  onInspectPacket,
}: PacketFlowPanelProps) {
  const { t } = useI18n();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [filterExpr, setFilterExpr] = useState('');

  const nodeLabelMap = useMemo(
    () =>
      new Map(
        protocol.nodes.map((n) => [n.id, { label: n.label, ip: n.ip }])
      ),
    [protocol.nodes]
  );

  const compiledFilter = useMemo(
    () => compilePacketFilter(filterExpr),
    [filterExpr]
  );

  const hasActiveFilter = filterExpr.trim().length > 0;

  const filteredEntries = useMemo(() => {
    const indexed = packetLog.map((entry, origIdx) => ({ entry, origIdx }));
    if (!hasActiveFilter || !compiledFilter.valid) {
      return indexed;
    }
    return indexed.filter(({ entry }) =>
      compiledFilter.matches(entry, nodeLabelMap)
    );
  }, [packetLog, hasActiveFilter, compiledFilter, nodeLabelMap]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [filteredEntries.length, protocol.id]);

  const handleToggleQuickFilter = (chip: string) => {
    const trimmed = filterExpr.trim();
    if (trimmed.toLowerCase() === chip.toLowerCase()) {
      setFilterExpr('');
      return;
    }
    if (!trimmed) {
      setFilterExpr(chip);
      return;
    }
    // If the chip is already present as a standalone term, replace with just the chip or clear
    const escaped = chip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tokenRegex = new RegExp(`(^|\\s|&&|\\|\\||!)${escaped}($|\\s|&&|\\|\\|)`, 'i');
    if (tokenRegex.test(trimmed)) {
      setFilterExpr(chip);
      return;
    }
    setFilterExpr(`${trimmed} && ${chip}`);
  };

  const filterInputTone = !hasActiveFilter
    ? 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] focus-within:border-sky-400/50'
    : compiledFilter.valid
    ? 'bg-emerald-500/10 border-emerald-400/50'
    : 'bg-rose-500/10 border-rose-400/55';

  return (
    <section className="h-[252px] sm:h-[268px] shrink-0 bg-[var(--bg-panel)] border-t border-[var(--border-subtle)] flex flex-col min-h-0">
      {/* Header + Fault Injection + Transport Controls */}
      <div className="px-2.5 sm:px-3.5 py-2 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-400">
            <Terminal className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden xs:inline">{t('packetFlow')}</span>
            <span className="xs:hidden">{t('flowShort')}</span>
          </div>
          <span
            dir="ltr"
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
              hasActiveFilter && compiledFilter.valid
                ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-300'
                : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-slate-400'
            }`}
          >
            {hasActiveFilter && compiledFilter.valid
              ? `${filteredEntries.length} / ${packetLog.length}`
              : packetLog.length > 0
              ? `${currentGlobalPacketIndex + 1}/${totalPackets}`
              : '0/0'}
          </span>

          {/* Export Capture (.JSON / .TXT) */}
          <div
            className="hidden sm:flex items-center bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-md p-0.5 text-[10px] font-mono"
            title={t('exportLabel')}
          >
            <span className="px-1.5 text-slate-500 flex items-center gap-1">
              <Download className="w-3 h-3 text-sky-400" />
              <span className="hidden xl:inline">{t('exportLabel')}</span>
            </span>
            <button
              type="button"
              disabled={packetLog.length === 0}
              onClick={() =>
                exportCaptureJson(protocol, packetLog, faultMode, labConfig)
              }
              className="px-1.5 py-0.5 rounded text-slate-300 hover:text-sky-300 hover:bg-[var(--bg-elevated)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              .JSON
            </button>
            <button
              type="button"
              disabled={packetLog.length === 0}
              onClick={() =>
                exportCaptureTxt(protocol, packetLog, faultMode, labConfig)
              }
              className="px-1.5 py-0.5 rounded text-slate-300 hover:text-sky-300 hover:bg-[var(--bg-elevated)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              .TXT
            </button>
          </div>
        </div>

        {/* Fault Mode + Transport Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {/* Fault Injection Selector */}
          <div
            className="flex items-center bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-md p-0.5"
            title="Fault Injection Mode"
          >
            <span className="px-1.5 text-[9.5px] font-mono text-slate-500 hidden xl:flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              {t('faultLabel')}
            </span>
            {FAULT_MODES.map((m) => {
              const active = faultMode === m.id;
              const translatedLabel =
                m.id === 'drop'
                  ? t('faultDrop')
                  : m.id === 'latency'
                  ? t('faultLatency')
                  : t('faultNormal');
              const activeStyles =
                m.id === 'drop'
                  ? 'bg-red-500/20 text-red-300 border-red-400/50 font-semibold'
                  : m.id === 'latency'
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/50 font-semibold'
                  : 'bg-[var(--bg-elevated)] text-slate-200 border-[var(--border-strong)] font-semibold';

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSetFaultMode(m.id)}
                  className={`px-1.5 sm:px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer border ${
                    active
                      ? activeStyles
                      : 'text-slate-500 hover:text-slate-300 border-transparent'
                  }`}
                >
                  <span className="hidden sm:inline">{translatedLabel}</span>
                  <span className="sm:hidden">{m.short}</span>
                </button>
              );
            })}
          </div>

          <div className="w-px h-4 bg-[var(--border-subtle)] hidden sm:block" />

          {/* Speed Selector */}
          <div className="hidden sm:flex items-center bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-md p-0.5">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSetSpeed(s)}
                className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                  speed === s
                    ? 'bg-[var(--bg-elevated)] text-sky-400 font-semibold border border-[var(--border-strong)]'
                    : 'text-slate-500 hover:text-slate-300 border border-transparent'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <div className="w-px h-4 bg-[var(--border-subtle)] hidden sm:block" />

          {/* Prev */}
          <button
            type="button"
            onClick={onStepBack}
            disabled={currentGlobalPacketIndex <= 0}
            title="Previous packet (←)"
            className="h-7 px-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-300 disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center gap-1 text-[11px] font-mono cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{t('prev')}</span>
          </button>

          {/* Play / Pause */}
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? `${t('pause')} (Space)` : `${t('play')} (Space)`}
            className={`h-7 px-2.5 sm:px-3 rounded-md border text-[11px] font-mono font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              isPlaying
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-300 hover:bg-amber-400/20'
                : 'bg-sky-500/20 border-sky-400/50 text-sky-300 hover:bg-sky-500/30'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('pause')}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('play')}</span>
              </>
            )}
          </button>

          {/* Step Forward */}
          <button
            type="button"
            onClick={onStepForward}
            disabled={currentGlobalPacketIndex >= totalPackets - 1}
            title={`${t('step')} (→)`}
            className="h-7 px-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-300 disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center gap-1 text-[11px] font-mono cursor-pointer"
          >
            <span className="hidden xl:inline">{t('step')}</span>
            <StepForward className="w-3.5 h-3.5" />
          </button>

          {/* Reset */}
          <button
            type="button"
            onClick={onReset}
            title="Reset simulation (R)"
            className="h-7 px-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 text-[11px] font-mono cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Wireshark Display Filter Bar */}
      <div className="px-2.5 sm:px-3.5 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 flex items-center gap-2 shrink-0">
        <div
          dir="ltr"
          className={`flex-1 min-w-0 flex items-center gap-1.5 px-2 py-1 rounded-md border transition-colors ${filterInputTone}`}
          title={!compiledFilter.valid ? compiledFilter.error : undefined}
        >
          {!compiledFilter.valid ? (
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          ) : (
            <Filter
              className={`w-3.5 h-3.5 shrink-0 ${
                hasActiveFilter ? 'text-emerald-400' : 'text-slate-500'
              }`}
            />
          )}
          <input
            type="text"
            dir="ltr"
            value={filterExpr}
            onChange={(e) => setFilterExpr(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && filterExpr) {
                e.stopPropagation();
                setFilterExpr('');
              }
            }}
            placeholder={t('filterPlaceholder')}
            spellCheck={false}
            autoComplete="off"
            aria-label="Wireshark display filter"
            className="flex-1 min-w-0 bg-transparent text-[11px] font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          {!compiledFilter.valid && compiledFilter.error && (
            <span className="hidden md:inline-block text-[10px] font-mono text-rose-300 truncate max-w-[220px] shrink-0">
              {compiledFilter.error}
            </span>
          )}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => setFilterExpr('')}
              title={t('clearFilter')}
              aria-label={t('clearFilter')}
              className="p-0.5 rounded text-slate-400 hover:text-slate-100 hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Inline Quick-Filter Chips */}
        <div
          dir="ltr"
          className="hidden md:flex items-center gap-1 shrink-0 select-none"
        >
          {QUICK_FILTERS.map((chip) => {
            const isChipActive =
              filterExpr.trim().toLowerCase() === chip.toLowerCase();
            return (
              <button
                key={chip}
                type="button"
                onClick={() => handleToggleQuickFilter(chip)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                  isChipActive
                    ? chip === 'error'
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300 font-semibold'
                      : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300 font-semibold'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-slate-400 hover:text-slate-200 hover:border-[var(--border-strong)]'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>
      </div>

      {/* Wireshark-Style Packet Table (Horizontally Scrollable on Narrow Screens) */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-auto bg-[var(--bg-canvas)]/70"
      >
        <table className="w-full min-w-[640px] text-left border-collapse font-mono text-[11px]">
          <thead className="sticky top-0 z-10 bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="py-1.5 pl-3.5 pr-2 w-12 font-medium">{t('colNo')}</th>
              <th className="py-1.5 px-2 w-20 font-medium">{t('colTime')}</th>
              <th className="py-1.5 px-2 w-32 font-medium">{t('colSource')}</th>
              <th className="py-1.5 px-2 w-32 font-medium">{t('colDest')}</th>
              <th className="py-1.5 px-2 w-24 font-medium">{t('colProtocol')}</th>
              <th className="py-1.5 px-2 font-medium">{t('colInfo')}</th>
              <th className="py-1.5 px-2 w-20 text-right font-medium">{t('colSize')}</th>
              <th className="py-1.5 pl-1 pr-3 w-8 text-right font-medium" aria-label="Inspect" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]/50">
            {packetLog.length > 0 && filteredEntries.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 px-4 text-center">
                  <div className="inline-flex flex-col sm:flex-row items-center gap-2.5 text-xs text-slate-400">
                    <span>{t('noMatchingPackets')}</span>
                    <button
                      type="button"
                      onClick={() => setFilterExpr('')}
                      className="px-2.5 py-1 rounded-md bg-sky-500/15 border border-sky-400/40 text-sky-300 hover:bg-sky-500/25 text-[11px] font-mono transition-colors cursor-pointer"
                    >
                      {t('clearFilter')}
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              filteredEntries.map(({ entry, origIdx }) => {
                const { packet, isDropEvent } = entry;
                const isActive =
                  entry.index === currentGlobalPacketIndex &&
                  origIdx === packetLog.length - 1;
                const accent = PROTOCOL_ACCENTS[packet.protocol];
                const src = nodeLabelMap.get(packet.from);
                const dst = nodeLabelMap.get(packet.to);

                return (
                  <tr
                    key={entry.logId}
                    onClick={() => onInspectPacket(entry)}
                    title="Click to inspect packet headers in X-Ray"
                    className={`group cursor-pointer transition-colors ${
                      isDropEvent
                        ? 'bg-red-500/10 text-red-200 hover:bg-red-500/15'
                        : isActive
                        ? 'bg-[var(--bg-elevated)] text-slate-100'
                        : 'text-slate-400 hover:bg-[var(--bg-elevated)]/45 hover:text-slate-200'
                    }`}
                    style={
                      isActive || isDropEvent
                        ? { boxShadow: `inset 2px 0 0 ${accent.color}` }
                        : undefined
                    }
                  >
                    <td className="py-1.5 pl-3.5 pr-2 text-slate-500">
                      {String(origIdx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-1.5 px-2 text-slate-400 whitespace-nowrap">
                      {(packet.timeOffsetMs / 1000).toFixed(3)}s
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap truncate max-w-[130px]">
                      <span className={isDropEvent ? 'text-red-200' : 'text-slate-200'}>
                        {src?.label ?? packet.from}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap truncate max-w-[130px]">
                      <span className={isDropEvent ? 'text-red-200' : 'text-slate-200'}>
                        {dst?.label ?? packet.to}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold border ${accent.bgClass} ${accent.textClass} ${accent.borderClass}`}
                      >
                        {packet.protocol}
                      </span>
                    </td>
                    <td dir="ltr" className="py-1.5 px-2 truncate max-w-[340px]">
                      {packet.info}
                    </td>
                    <td dir="ltr" className="py-1.5 px-2 text-right text-slate-400 whitespace-nowrap">
                      {packet.sizeBytes} B
                    </td>
                    <td className="py-1.5 pl-1 pr-3 text-right">
                      <ScanSearch className="w-3.5 h-3.5 inline text-slate-600 group-hover:text-sky-400 transition-colors" />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
