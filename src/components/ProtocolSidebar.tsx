import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronDown, ChevronRight, Layers, RotateCcw, X } from 'lucide-react';
import {
  PROTOCOLS,
  PROTOCOL_ACCENTS,
  type ProtocolCategory,
  type ProtocolDefinition,
  type StepBadge,
} from '../data/protocols';
import { useI18n } from '../i18n/I18nContext';

const BADGE_STYLES: Record<StepBadge['tone'], string> = {
  emerald: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40',
  violet: 'bg-violet-400/15 text-violet-300 border-violet-400/40',
  amber: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
  red: 'bg-red-500/15 text-red-300 border-red-400/40',
};

type FilterTab = 'ALL' | ProtocolCategory;

const FILTER_TABS: FilterTab[] = ['ALL', 'CORE', 'APPLICATION', 'SECURITY'];

interface ProtocolSidebarProps {
  activeProtocol: ProtocolDefinition;
  selectedProtocolId: string;
  currentStepIndex: number;
  completedIds: Set<string>;
  onResetCompleted: () => void;
  onSelectProtocol: (id: string) => void;
  onJumpToStep: (stepIndex: number) => void;
  onCloseMobile?: () => void;
}

export function ProtocolSidebar({
  activeProtocol,
  selectedProtocolId,
  currentStepIndex,
  completedIds,
  onResetCompleted,
  onSelectProtocol,
  onJumpToStep,
  onCloseMobile,
}: ProtocolSidebarProps) {
  const { t } = useI18n();
  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');

  const filteredProtocols =
    activeFilter === 'ALL'
      ? PROTOCOLS
      : PROTOCOLS.filter((p) => p.category === activeFilter);

  return (
    <aside className="w-[272px] max-w-[85vw] h-full shrink-0 bg-[var(--bg-panel)] border-r border-[var(--border-subtle)] flex flex-col min-h-0 select-none">
      {/* Section Header */}
      <div className="px-3.5 pt-3 pb-2.5 border-b border-[var(--border-subtle)]">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-400">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            <span>{t('protocols')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-slate-500">
              {filteredProtocols.length} {t('loaded')}
            </span>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close protocols drawer"
                className="lg:hidden w-6 h-6 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Exploration Progress Bar (X / 39) */}
        <div className="mb-2.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-slate-400">
              <span dir="ltr" className="text-emerald-400 font-semibold">
                {completedIds.size} / {PROTOCOLS.length}
              </span>{' '}
              {t('explored')}
            </span>
            {completedIds.size > 0 && (
              <button
                type="button"
                onClick={onResetCompleted}
                title={t('resetProgress')}
                aria-label={t('resetProgress')}
                className="text-slate-500 hover:text-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
          <div className="h-[3px] w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden border border-[var(--border-subtle)]/60">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-300"
              style={{
                width: `${Math.round((completedIds.size / Math.max(1, PROTOCOLS.length)) * 100)}%`,
              }}
            />
          </div>
        </div>

        {/* Category Filter Tabs with Live Counts */}
        <div className="grid grid-cols-4 gap-1 bg-[var(--bg-canvas)] p-0.5 rounded-md border border-[var(--border-subtle)]">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab;
            const count =
              tab === 'ALL'
                ? PROTOCOLS.length
                : PROTOCOLS.filter((p) => p.category === tab).length;
            const label =
              tab === 'ALL'
                ? t('catAll')
                : tab === 'CORE'
                ? t('catCore')
                : tab === 'APPLICATION'
                ? t('catApp')
                : t('catSec');

            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveFilter(tab)}
                className={`py-1 px-1 rounded text-[9.5px] font-mono tracking-tight transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-[var(--bg-elevated)] text-slate-100 border border-[var(--border-strong)] font-medium'
                    : 'text-slate-500 hover:text-slate-300 border border-transparent'
                }`}
              >
                <span>{label}</span>
                <span className={active ? 'text-sky-400' : 'text-slate-600'}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Protocol List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {filteredProtocols.map((rawProto) => {
          const isSelected = rawProto.id === selectedProtocolId;
          const proto = isSelected ? activeProtocol : rawProto;
          const accent = PROTOCOL_ACCENTS[proto.accent];
          const packetCount = proto.steps.reduce(
            (sum, s) => sum + s.packets.length,
            0
          );

          return (
            <div
              key={proto.id}
              className={`rounded-lg border transition-all duration-150 overflow-hidden ${
                isSelected
                  ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                  : 'bg-[var(--bg-canvas)]/60 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              {/* Protocol Card Header */}
              <button
                type="button"
                onClick={() => onSelectProtocol(proto.id)}
                className="w-full text-left px-3 py-2.5 flex items-start gap-2.5 cursor-pointer"
              >
                <div className="mt-0.5 text-slate-400">
                  {isSelected ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-200" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {completedIds.has(proto.id) ? (
                        <motion.span
                          key={`done-${proto.id}`}
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                          title="Completed"
                          className="w-4 h-4 rounded-full bg-emerald-400/20 border border-emerald-400/50 text-emerald-400 flex items-center justify-center shrink-0"
                        >
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </motion.span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="w-4 h-4 rounded-full border border-[var(--border-strong)]/80 shrink-0"
                        />
                      )}
                      <span className="text-xs font-semibold text-slate-100 truncate">
                        {proto.name}
                      </span>
                    </div>
                    <span
                      dir="ltr"
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 ${accent.bgClass} ${accent.textClass} ${accent.borderClass}`}
                    >
                      L{proto.osiLayer}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[10px] font-mono text-slate-500">
                    <span>{proto.category}</span>
                    <span>•</span>
                    <span>
                      {proto.steps.length} {t('stepsUnit')}
                    </span>
                    <span>•</span>
                    <span>
                      {packetCount} {t('pktsUnit')}
                    </span>
                  </div>
                </div>
              </button>

              {/* Expanded Step List */}
              {isSelected && (
                <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2 py-2 space-y-1">
                  {proto.steps.map((step, idx) => {
                    const isCompleted = idx < currentStepIndex;
                    const isCurrent = idx === currentStepIndex;

                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => {
                          onJumpToStep(idx);
                          onCloseMobile?.();
                        }}
                        className={`w-full text-left px-2 py-1.5 rounded-md flex items-center gap-2.5 transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[var(--bg-elevated)] text-slate-100 border border-[var(--border-strong)]'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-[var(--bg-elevated)]/50 border border-transparent'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono shrink-0 border ${
                            isCompleted
                              ? 'bg-emerald-400/15 border-emerald-400/40 text-emerald-400'
                              : isCurrent
                              ? `${accent.bgClass} ${accent.borderClass} ${accent.textClass}`
                              : 'bg-[var(--bg-panel)] border-[var(--border-subtle)] text-slate-500'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="w-3 h-3" strokeWidth={2.5} />
                          ) : (
                            idx + 1
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium truncate leading-snug">
                            {step.title}
                          </div>
                          {step.badge && (
                            <span
                              className={`inline-block mt-1 text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded border ${BADGE_STYLES[step.badge.tone]}`}
                            >
                              {step.badge.text}
                            </span>
                          )}
                        </div>

                        {isCurrent && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse"
                            style={{ backgroundColor: accent.color }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
