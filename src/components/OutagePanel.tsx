import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertOctagon,
  Bug,
  Check,
  CheckCircle2,
  Lightbulb,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  OUTAGE_CHALLENGES,
  type OutageChallenge,
} from '../data/challenges';
import { useI18n } from '../i18n/I18nContext';
import { telemetrySynth } from '../audio/telemetrySynth';

interface IncidentSelectorBarProps {
  activeChallengeId: string;
  solvedIds: Set<string>;
  onSelectChallenge: (id: string) => void;
}

export function IncidentSelectorBar({
  activeChallengeId,
  solvedIds,
  onSelectChallenge,
}: IncidentSelectorBarProps) {
  return (
    <div className="px-3 sm:px-4 pb-1.5 z-10 shrink-0 select-none">
      <div className="rounded-lg bg-[var(--bg-panel)]/92 border border-[var(--border-subtle)] p-1.5 flex items-center gap-1.5 overflow-x-auto backdrop-blur-sm">
        {OUTAGE_CHALLENGES.map((item) => {
          const isActive = item.id === activeChallengeId;
          const isSolved = solvedIds.has(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectChallenge(item.id);
                telemetrySynth.playUiClick();
              }}
              className={`px-2.5 py-1.5 rounded-md border text-[11px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[var(--bg-elevated)] border-red-400/50 text-slate-100 font-semibold'
                  : 'bg-[var(--bg-canvas)]/70 border-[var(--border-subtle)] text-slate-400 hover:text-slate-200 hover:border-[var(--border-strong)]'
              }`}
            >
              <span
                dir="ltr"
                className={`text-[9px] font-bold px-1 py-0.2 rounded border ${
                  item.severity === 'P1'
                    ? 'bg-red-500/20 text-red-300 border-red-400/50'
                    : 'bg-amber-400/20 text-amber-300 border-amber-400/50'
                }`}
              >
                {item.severity}
              </span>
              <span className="truncate max-w-[160px] font-sans font-medium">
                {item.title}
              </span>
              {isSolved && (
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-400/20 border border-emerald-400/50 text-emerald-400 flex items-center justify-center shrink-0">
                  <Check className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface OutageInspectorProps {
  challenge: OutageChallenge;
  isSolved: boolean;
  onMarkSolved: (challengeId: string) => void;
  onCloseMobile?: () => void;
}

export function OutageInspector({
  challenge,
  isSolved,
  onMarkSolved,
  onCloseMobile,
}: OutageInspectorProps) {
  const { t } = useI18n();
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    isSolved ? challenge.correctOptionId : null
  );
  const [showHint, setShowHint] = useState(false);
  const [wrongAttemptCount, setWrongAttemptCount] = useState(0);

  // Reset local diagnosis state when switching incidents
  useEffect(() => {
    setSelectedOptionId(isSolved ? challenge.correctOptionId : null);
    setShowHint(false);
    setWrongAttemptCount(0);
  }, [challenge.id, challenge.correctOptionId, isSolved]);

  const handleSubmit = () => {
    if (!selectedOptionId) return;
    if (selectedOptionId === challenge.correctOptionId) {
      telemetrySynth.playWinnerChime();
      onMarkSolved(challenge.id);
      setWrongAttemptCount(0);
    } else {
      telemetrySynth.playTone('ERROR', 0.06, 0);
      setWrongAttemptCount((c) => c + 1);
    }
  };

  return (
    <aside className="w-[320px] max-w-[88vw] h-full shrink-0 bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] flex flex-col min-h-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-red-400">
          <Bug className="w-3.5 h-3.5" />
          <span>{t('incidentTicket')}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {isSolved ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-400/15 border border-emerald-400/50 text-emerald-300">
              <CheckCircle2 className="w-3 h-3" />
              {t('resolved')}
            </span>
          ) : (
            <span
              dir="ltr"
              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                challenge.severity === 'P1'
                  ? 'bg-red-500/20 text-red-300 border-red-400/50'
                  : 'bg-amber-400/20 text-amber-300 border-amber-400/50'
              }`}
            >
              {challenge.severity} OPEN
            </span>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close outage inspector"
              className="lg:hidden w-6 h-6 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Forensic Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Ticket Card */}
        <div className="rounded-lg bg-[var(--bg-canvas)] border border-red-400/35 p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>{challenge.title}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            {challenge.ticket}
          </p>
        </div>

        {/* Collapsible Forensic Hint */}
        <div>
          <button
            type="button"
            onClick={() => {
              setShowHint((prev) => !prev);
              telemetrySynth.playUiClick();
            }}
            className="w-full px-3 py-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-amber-400/40 text-amber-300 text-[11px] font-mono flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{showHint ? t('hideHint') : t('showHint')}</span>
            </span>
            <span className="text-[10px] text-slate-500">X-Ray</span>
          </button>

          {showHint && (
            <div className="mt-2 rounded-md bg-amber-400/10 border border-amber-400/30 p-2.5 text-[11px] text-amber-200 leading-relaxed">
              {challenge.hint}
            </div>
          )}
        </div>

        {/* Root Cause Multiple Choice */}
        <div className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-400">
            {t('rootCauseTitle')}
          </div>

          <motion.div
            key={wrongAttemptCount}
            animate={
              wrongAttemptCount > 0 ? { x: [0, -6, 6, -4, 4, 0] } : undefined
            }
            transition={{ duration: 0.32 }}
            className="space-y-1.5"
          >
            {challenge.options.map((opt) => {
              const isSelected = selectedOptionId === opt.id;
              const isCorrectOption = isSolved && opt.id === challenge.correctOptionId;
              const isWrongSelected =
                !isSolved && wrongAttemptCount > 0 && isSelected;

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isSolved}
                  onClick={() => {
                    setSelectedOptionId(opt.id);
                    setWrongAttemptCount(0);
                  }}
                  className={`w-full text-start p-2.5 rounded-lg border text-xs leading-snug transition-all cursor-pointer disabled:cursor-default flex items-start gap-2 ${
                    isCorrectOption
                      ? 'bg-emerald-400/15 border-emerald-400/50 text-emerald-200 font-medium'
                      : isWrongSelected
                      ? 'bg-red-500/15 border-red-400/50 text-red-200'
                      : isSelected
                      ? 'bg-[var(--bg-elevated)] border-sky-400/60 text-slate-100'
                      : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-300'
                  }`}
                >
                  <span
                    dir="ltr"
                    className={`w-4 h-4 rounded-full font-mono text-[9.5px] font-bold flex items-center justify-center shrink-0 mt-0.5 border ${
                      isCorrectOption
                        ? 'bg-emerald-400/20 border-emerald-400 text-emerald-300'
                        : isSelected
                        ? 'bg-sky-400/20 border-sky-400 text-sky-300'
                        : 'border-[var(--border-strong)] text-slate-500'
                    }`}
                  >
                    {opt.id.toUpperCase()}
                  </span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </motion.div>

          {/* Wrong attempt prompt */}
          {wrongAttemptCount > 0 && !isSolved && (
            <div className="rounded-md bg-red-500/12 border border-red-400/40 px-2.5 py-2 flex items-start gap-2 text-[11px] text-red-300">
              <AlertOctagon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{t('wrongDiagnosis')}</span>
            </div>
          )}

          {/* Submit Button */}
          {!isSolved && (
            <button
              type="button"
              disabled={!selectedOptionId}
              onClick={handleSubmit}
              className="w-full py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-300 font-mono text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {t('submitDiagnosis')}
            </button>
          )}
        </div>

        {/* Engineering Post-Mortem (Revealed when Solved) */}
        {isSolved && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-lg bg-emerald-400/10 border border-emerald-400/40 p-3 space-y-1.5"
          >
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-emerald-400 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('postmortemTitle')}</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              {challenge.postmortem}
            </p>
          </motion.div>
        )}
      </div>
    </aside>
  );
}
