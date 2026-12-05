import {
  Activity,
  Check,
  FileText,
  HelpCircle,
  Layers,
  Moon,
  Search,
  Share2,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  OSI_LAYERS,
  PROTOCOL_ACCENTS,
  type ProtocolDefinition,
} from '../data/protocols';

export type AppTheme = 'dark' | 'night' | 'light';

interface TopBarProps {
  protocol: ProtocolDefinition;
  audioEnabled: boolean;
  showShortcuts: boolean;
  linkCopied: boolean;
  theme: AppTheme;
  onCycleTheme: () => void;
  onToggleAudio: () => void;
  onOpenSearch: () => void;
  onCopyLink: () => void;
  onToggleShortcuts: () => void;
  onOpenProtocolsDrawer: () => void;
  onOpenInspectorDrawer: () => void;
}

export function TopBar({
  protocol,
  audioEnabled,
  showShortcuts,
  linkCopied,
  theme,
  onCycleTheme,
  onToggleAudio,
  onOpenSearch,
  onCopyLink,
  onToggleShortcuts,
  onOpenProtocolsDrawer,
  onOpenInspectorDrawer,
}: TopBarProps) {
  const accent = PROTOCOL_ACCENTS[protocol.accent];

  return (
    <header className="h-13 shrink-0 bg-[var(--bg-panel)] border-b border-[var(--border-subtle)] px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-4 select-none relative z-30">
      {/* Left: Mobile Protocols Drawer Trigger + Brand Mark */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenProtocolsDrawer}
          title="Open Protocols list"
          aria-label="Open Protocols drawer"
          className="lg:hidden h-8 w-8 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-300 hover:text-sky-400 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
        >
          <Layers className="w-4 h-4" />
        </button>

        <div
          className="w-8 h-8 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center relative shrink-0"
          style={{ boxShadow: `0 0 14px ${accent.color}22` }}
        >
          <Activity className="w-4 h-4 text-sky-400" strokeWidth={2.2} />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[var(--bg-panel)]" />
        </div>
        <div className="leading-tight truncate">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="font-semibold tracking-tight text-slate-100 text-sm">
              SynAck
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400">
              v1.0
            </span>
          </div>
          <p className="hidden sm:block text-[10px] font-mono tracking-[0.16em] text-slate-500 uppercase">
            NETWORK TELEMETRY CONSOLE
          </p>
        </div>
      </div>

      {/* Center: OSI Layer 1-7 Indicator Strip (Desktop) */}
      <div
        className="hidden xl:flex items-center gap-1 bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-lg p-1"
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
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Compact active OSI badge on <xl screens */}
        <span
          className={`xl:hidden text-[10px] font-mono font-semibold px-1.5 py-1 rounded border ${accent.bgClass} ${accent.textClass} ${accent.borderClass}`}
          title={`OSI Layer ${protocol.osiLayer}`}
        >
          L{protocol.osiLayer}
        </span>

        {/* Search / Command Palette */}
        <button
          type="button"
          onClick={onOpenSearch}
          title="Open Command Palette (Ctrl+K)"
          className="h-8 px-2 sm:px-2.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1.5 text-xs cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden md:inline text-slate-400">Search</span>
          <kbd className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-slate-400">
            Ctrl+K
          </kbd>
        </button>

        {/* Share / Copy Deep-Link */}
        <button
          type="button"
          onClick={onCopyLink}
          title="Copy shareable telemetry link"
          aria-label="Copy shareable link"
          className={`h-8 px-2 sm:px-2.5 rounded-md border transition-all flex items-center gap-1.5 text-[11px] font-mono cursor-pointer ${
            linkCopied
              ? 'bg-emerald-400/15 border-emerald-400/50 text-emerald-300 font-semibold'
              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200'
          }`}
        >
          {linkCopied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>COPIED</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden md:inline">Share</span>
            </>
          )}
        </button>

        {/* 3-Mode Theme Switcher (DARK -> NIGHT -> DAY) */}
        <button
          type="button"
          onClick={onCycleTheme}
          title={`Theme: ${theme === 'light' ? 'Blueprint Day' : theme === 'night' ? 'Midnight OLED' : 'Telemetry Dark'} (click to cycle)`}
          aria-label="Cycle color theme"
          className="h-8 px-2 sm:px-2.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1.5 text-[11px] font-mono cursor-pointer"
        >
          {theme === 'light' ? (
            <Sun className="w-3.5 h-3.5 text-amber-500" />
          ) : theme === 'night' ? (
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-sky-400" />
          )}
          <span className="hidden lg:inline">
            {theme === 'light' ? 'DAY' : theme === 'night' ? 'NIGHT' : 'DARK'}
          </span>
        </button>

        {/* Audio Mute Toggle */}
        <button
          type="button"
          onClick={onToggleAudio}
          title={
            audioEnabled
              ? 'Mute telemetry audio synth (M)'
              : 'Enable telemetry audio synth (M)'
          }
          aria-label={audioEnabled ? 'Mute audio' : 'Unmute audio'}
          className={`h-8 px-2 sm:px-2.5 rounded-md border transition-all flex items-center gap-1.5 text-[11px] font-mono cursor-pointer ${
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

        {/* Keyboard Shortcuts Hint Button */}
        <button
          type="button"
          onClick={onToggleShortcuts}
          title="Keyboard shortcuts (?)"
          aria-label="Keyboard shortcuts"
          className={`hidden sm:flex h-8 w-8 rounded-md border transition-colors items-center justify-center cursor-pointer ${
            showShortcuts
              ? 'bg-sky-400/15 border-sky-400/40 text-sky-300'
              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-400 hover:text-slate-200'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Mobile Step Details Drawer Trigger */}
        <button
          type="button"
          onClick={onOpenInspectorDrawer}
          title="Open Step Details inspector"
          aria-label="Open Step Details drawer"
          className="lg:hidden h-8 w-8 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-slate-300 hover:text-sky-400 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
