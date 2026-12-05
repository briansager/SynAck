import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, SlidersHorizontal, Wifi, X } from 'lucide-react';
import {
  isIdealConditions,
  matchNetworkPreset,
  NETWORK_PRESETS,
  type NetworkConditions,
} from '../utils/networkConditions';
import { telemetrySynth } from '../audio/telemetrySynth';
import { useI18n } from '../i18n/I18nContext';

interface NetworkConditionsPopoverProps {
  conditions: NetworkConditions;
  onUpdate: (patch: Partial<NetworkConditions>) => void;
  onReset: () => void;
}

export function NetworkConditionsPopover({
  conditions,
  onUpdate,
  onReset,
}: NetworkConditionsPopoverProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const ideal = isIdealConditions(conditions);
  const activePreset = matchNetworkPreset(conditions);
  const hasLoss = conditions.lossPct > 0;

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const pillText = ideal
    ? `NET: ${t('netIdeal')}`
    : hasLoss
    ? `NET: ${conditions.latencyMs}ms · ${conditions.lossPct}%`
    : `NET: ${conditions.latencyMs}ms`;

  const pillTone = ideal
    ? 'bg-[var(--bg-panel)]/95 border-[var(--border-subtle)] text-slate-400 hover:text-slate-200 hover:border-[var(--border-strong)]'
    : hasLoss
    ? 'bg-amber-400/15 border-amber-400/50 text-amber-300 hover:bg-amber-400/20'
    : 'bg-sky-500/15 border-sky-400/50 text-sky-300 hover:bg-sky-500/20';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOpen((prev) => !prev);
          telemetrySynth.playUiClick();
        }}
        title={t('netConditions')}
        className={`px-2 sm:px-2.5 py-1 rounded-lg border text-[10px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer backdrop-blur-sm ${pillTone}`}
      >
        <Wifi className="w-3 h-3 shrink-0" />
        <span dir="ltr" className="whitespace-nowrap">
          {pillText}
        </span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="net-conditions-popover"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute end-0 top-full mt-2 w-[296px] sm:w-[320px] rounded-xl bg-[var(--bg-panel)] border border-[var(--border-strong)] shadow-2xl z-40 overflow-hidden"
          >
            {/* Header */}
            <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-[0.12em] text-slate-300">
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                <span>{t('netConditions')}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close network conditions"
                className="w-6 h-6 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3.5 space-y-3.5">
              {/* Preset Chips */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  {t('netPresets')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {NETWORK_PRESETS.map((preset) => {
                    const isSelected = activePreset?.id === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onUpdate(preset.conditions);
                          telemetrySynth.playUiClick();
                        }}
                        className={`px-2 py-1 rounded-md text-[10.5px] font-mono border transition-colors cursor-pointer ${
                          isSelected
                            ? preset.conditions.lossPct > 0
                              ? 'bg-amber-400/15 border-amber-400/50 text-amber-300 font-semibold'
                              : 'bg-sky-500/15 border-sky-400/50 text-sky-300 font-semibold'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-slate-400 hover:text-slate-200 hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sliders */}
              <div className="space-y-3 pt-0.5">
                {/* Latency (ms) */}
                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 font-medium">
                      {t('netLatency')} (RTT)
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono text-[11px] font-semibold text-sky-400"
                    >
                      {conditions.latencyMs} ms
                    </span>
                  </div>
                  <input
                    type="range"
                    dir="ltr"
                    min={0}
                    max={500}
                    step={5}
                    value={conditions.latencyMs}
                    onChange={(e) =>
                      onUpdate({ latencyMs: Number(e.target.value) })
                    }
                    className="w-full h-1.5 rounded-lg accent-sky-400 bg-[var(--bg-canvas)] cursor-pointer"
                  />
                </label>

                {/* Jitter (ms) */}
                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 font-medium">
                      {t('netJitter')}
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono text-[11px] font-semibold text-violet-400"
                    >
                      ±{conditions.jitterMs} ms
                    </span>
                  </div>
                  <input
                    type="range"
                    dir="ltr"
                    min={0}
                    max={150}
                    step={1}
                    value={conditions.jitterMs}
                    onChange={(e) =>
                      onUpdate({ jitterMs: Number(e.target.value) })
                    }
                    className="w-full h-1.5 rounded-lg accent-violet-400 bg-[var(--bg-canvas)] cursor-pointer"
                  />
                </label>

                {/* Packet Loss (%) */}
                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 font-medium">
                      {t('netLoss')}
                    </span>
                    <span
                      dir="ltr"
                      className={`font-mono text-[11px] font-semibold ${
                        conditions.lossPct > 0 ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {conditions.lossPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    dir="ltr"
                    min={0}
                    max={40}
                    step={1}
                    value={conditions.lossPct}
                    onChange={(e) =>
                      onUpdate({ lossPct: Number(e.target.value) })
                    }
                    className="w-full h-1.5 rounded-lg accent-amber-400 bg-[var(--bg-canvas)] cursor-pointer"
                  />
                </label>
              </div>

              {/* Footer Reset */}
              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                <span
                  dir="ltr"
                  className="text-[10px] font-mono text-slate-500"
                >
                  {ideal ? '0ms · ±0ms · 0%' : `${conditions.latencyMs}ms · ±${conditions.jitterMs}ms · ${conditions.lossPct}%`}
                </span>
                <button
                  type="button"
                  disabled={ideal}
                  onClick={onReset}
                  className="px-2 py-1 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[10.5px] font-mono text-slate-300 hover:text-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t('netResetIdeal')}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
