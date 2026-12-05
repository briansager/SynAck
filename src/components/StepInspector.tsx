import { ArrowRight, Cpu, FileText, Radio, X } from 'lucide-react';
import {
  PROTOCOL_ACCENTS,
  type PacketDefinition,
  type ProtocolDefinition,
  type ProtocolStep,
  type StepBadge,
} from '../data/protocols';
import { useI18n } from '../i18n/I18nContext';

const BADGE_STYLES: Record<StepBadge['tone'], string> = {
  emerald: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40',
  violet: 'bg-violet-400/15 text-violet-300 border-violet-400/40',
  amber: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
  red: 'bg-red-500/15 text-red-300 border-red-400/40',
};

interface StepInspectorProps {
  protocol: ProtocolDefinition;
  step: ProtocolStep;
  stepIndex: number;
  totalSteps: number;
  activePacket: PacketDefinition | null;
  currentPacketIndexInStep: number;
  onCloseMobile?: () => void;
}

export function StepInspector({
  protocol,
  step,
  stepIndex,
  totalSteps,
  activePacket,
  currentPacketIndexInStep,
  onCloseMobile,
}: StepInspectorProps) {
  const { t } = useI18n();
  const nodeMap = new Map(protocol.nodes.map((n) => [n.id, n]));
  const activeAccent = activePacket
    ? PROTOCOL_ACCENTS[activePacket.protocol]
    : PROTOCOL_ACCENTS[protocol.accent];

  const fromNode = activePacket ? nodeMap.get(activePacket.from) : null;
  const toNode = activePacket ? nodeMap.get(activePacket.to) : null;

  return (
    <aside className="w-[310px] max-w-[88vw] h-full shrink-0 bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] flex flex-col min-h-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-400">
          <FileText className="w-3.5 h-3.5 text-sky-400" />
          <span>{t('stepDetails')}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono font-semibold text-slate-200 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 rounded">
            {t('stepOf', { x: stepIndex + 1, y: totalSteps })}
          </span>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close step details drawer"
              className="lg:hidden w-6 h-6 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Segmented Step Progress Bar */}
        <div className="flex items-center gap-1">
          {Array.from({ length: totalSteps }).map((_, idx) => (
            <div
              key={idx}
              className="h-1 flex-1 rounded-full transition-colors duration-200"
              style={{
                backgroundColor:
                  idx < stepIndex
                    ? '#34D399'
                    : idx === stepIndex
                    ? activeAccent.color
                    : '#232B3E',
              }}
            />
          ))}
        </div>

        {/* Step Title & Plain-English Explanation */}
        <div>
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100 tracking-tight leading-snug">
              {step.title}
            </h2>
            {step.badge && (
              <span
                className={`text-[9.5px] font-mono font-semibold px-1.5 py-0.5 rounded border shrink-0 ${BADGE_STYLES[step.badge.tone]}`}
              >
                {step.badge.text}
              </span>
            )}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {step.description}
          </p>
        </div>

        {/* Active Packet Badge Card */}
        {activePacket && (
          <div
            className="rounded-lg bg-[var(--bg-canvas)] border p-3 space-y-2.5"
            style={{
              borderColor: `${activeAccent.color}44`,
              boxShadow: `inset 0 1px 0 ${activeAccent.color}18`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                <Radio
                  className="w-3 h-3"
                  style={{ color: activeAccent.color }}
                />
                <span>{t('activePacket')}</span>
              </div>
              <span
                className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${activeAccent.bgClass} ${activeAccent.textClass} ${activeAccent.borderClass}`}
              >
                {activePacket.protocol}
              </span>
            </div>

            <div className="font-mono text-xs font-semibold text-slate-100">
              {activePacket.label}
            </div>

            {/* Route Row */}
            <div className="flex items-center gap-1.5 text-[11px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded px-2 py-1.5">
              <span className="text-slate-200 truncate">
                {fromNode?.label ?? activePacket.from}
              </span>
              <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
              <span className="text-slate-200 truncate">
                {toNode?.label ?? activePacket.to}
              </span>
              <span className="ml-auto text-[10px] text-slate-500 shrink-0">
                {activePacket.sizeBytes} B
              </span>
            </div>

            <p className="text-[11px] font-mono text-slate-400 leading-relaxed break-words">
              {activePacket.info}
            </p>
          </div>
        )}

        {/* Key-Value Metadata Readout */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500">
            <Cpu className="w-3 h-3" />
            <span>{t('telemetryMetadata')}</span>
          </div>

          <div className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
            {Object.entries(step.metadata).map(([key, value]) => (
              <div
                key={key}
                className="px-3 py-2 flex items-baseline justify-between gap-3"
              >
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 shrink-0">
                  {key.replace(/_/g, ' ')}
                </span>
                <span className="text-[11px] font-mono text-slate-200 text-right break-all">
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Packets in this Step */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500">
            {t('stepFrames')} ({currentPacketIndexInStep + 1}/{step.packets.length})
          </div>
          <div className="space-y-1">
            {step.packets.map((pkt, idx) => {
              const pktAccent = PROTOCOL_ACCENTS[pkt.protocol];
              const isCurrent = idx === currentPacketIndexInStep;
              return (
                <div
                  key={pkt.id}
                  className={`px-2.5 py-1.5 rounded-md border flex items-center justify-between gap-2 text-[11px] font-mono ${
                    isCurrent
                      ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)] text-slate-100'
                      : 'bg-[var(--bg-canvas)]/50 border-[var(--border-subtle)] text-slate-500'
                  }`}
                >
                  <span className="truncate">{pkt.label}</span>
                  <span
                    className="text-[10px] shrink-0"
                    style={{ color: pktAccent.color }}
                  >
                    +{pkt.timeOffsetMs}ms
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
