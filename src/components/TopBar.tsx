import { Activity, Search, Volume2, VolumeX } from 'lucide-react';
import {
  OSI_LAYERS,
  PROTOCOL_ACCENTS,
  type ProtocolDefinition,
} from '../data/protocols';

interface TopBarProps {
  protocol: ProtocolDefinition;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onOpenSearch: () => void;
}

export function TopBar({
  protocol,
  audioEnabled,
  onToggleAudio,
  onOpenSearch,
}: TopBarProps) {
  const accent = PROTOCOL_ACCENTS[protocol.accent];

  return (
    <header className="h-13 shrink-0 bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] px-4 flex items-center justify-between gap-4 select-none">
      {/* Brand Mark */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center relative shrink-0"
          style={{ boxShadow: `0 0 14px ${accent.color}22` }}
        >
          <Activity className="w-4 h-4 text-sky-400" strokeWidth={2.2} />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[var(--bg-panel)]" />
        </div>
        <div className="leading-tight truncate">
          <div className="flex items-center gap-2">
            <span className="font-semibold tracking-tight text-slate-100 text-sm">
              SynAck
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400">
              v0.2
            </span>
          </div>
          <p className="text-[10px] font-mono tracking-[0.16em] text-slate-500 uppercase">
            NETWORK TELEMETRY CONSOLE
          </p>
        </div>
      </div>

      {/* OSI Layer 1-7 Indicator Strip */}
      <div
        className="hidden lg:flex items-center gap-1 bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-lg p-1"
        aria-label="OSI Model Layers 1 to 7"
      >
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-2">
          OSI
        </span>
        {OSI_LAYERS.map((item) => {
          const isActive = item.layer === protocol.osiLayer;
          return (
            <div
              key={item.layer}
              title={`Layer ${item.layer}: ${item.name}`}
              className={`px-2 py-1 rounded-md text-[11px] font-mono transition-all duration-200 flex items-center gap-1.5 ${
                isActive
                  ? `${accent.bgClass} ${accent.textClass} border ${accent.borderClass} font-semibold`
                  : 'text-slate-500 hover:text-slate-300 border border-transparent'
              }`}
              style={isActive ? { boxShadow: accent.glow } : undefined}
            >
              <span>{item.short}</span>
              {isActive && (
                <span className="text-[10px] font-sans font-medium tracking-normal">
                  {item.name}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Right Interactive Triggers */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          title="Open Command Palette (Ctrl+K)"
          className="h-8 px-2.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-2 text-xs cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden sm:inline text-slate-400">Search</span>
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onToggleAudio}
          title={
            audioEnabled
              ? 'Mute telemetry audio synth'
              : 'Enable telemetry audio synth'
          }
          aria-label={audioEnabled ? 'Mute audio' : 'Unmute audio'}
          className={`h-8 px-2.5 rounded-md border transition-all flex items-center gap-1.5 text-[11px] font-mono cursor-pointer ${
            audioEnabled
              ? 'bg-emerald-400/15 border-emerald-400/40 text-emerald-300'
              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200'
          }`}
        >
          {audioEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
          <span className="hidden md:inline">
            {audioEnabled ? 'SFX ON' : 'MUTED'}
          </span>
        </button>
      </div>
    </header>
  );
}
