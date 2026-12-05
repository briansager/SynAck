import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bug, GitCommitHorizontal, Keyboard, Network, Trophy, X } from 'lucide-react';
import { TopBar, type AppTheme } from './components/TopBar';
import { ProtocolSidebar } from './components/ProtocolSidebar';
import { NetworkTopology } from './components/NetworkTopology';
import { SequenceDiagram } from './components/SequenceDiagram';
import { RaceView } from './components/RaceView';
import {
  IncidentSelectorBar,
  OutageInspector,
} from './components/OutagePanel';
import {
  LabTogglesStrip,
  RequestComposerBar,
} from './components/LabControlBar';
import { NetworkConditionsPopover } from './components/NetworkConditionsPopover';
import { PacketFlowPanel } from './components/PacketFlowPanel';
import { StepInspector } from './components/StepInspector';
import { PacketXRayModal } from './components/PacketXRayModal';
import { CommandPalette } from './components/CommandPalette';
import { LanguageModal } from './components/LanguageModal';
import { useI18n } from './i18n/I18nContext';
import {
  PROTOCOL_ACCENTS,
  type PacketDefinition,
} from './data/protocols';
import {
  useSimulation,
  type FlatPacketEntry,
} from './hooks/useSimulation';
import { useCompletedProtocols } from './hooks/useCompletedProtocols';
import { useSolvedChallenges } from './hooks/useSolvedChallenges';
import { OUTAGE_CHALLENGES } from './data/challenges';
import {
  parseUrlHashState,
  syncUrlHash,
  type StageViewMode,
} from './utils/urlState';
import { telemetrySynth } from './audio/telemetrySynth';

const THEME_STORAGE_KEY = 'synack-theme';
const THEME_CYCLE: AppTheme[] = ['dark', 'night', 'light'];

function getStoredTheme(): AppTheme | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'night' || stored === 'light') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function getSystemTheme(): AppTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function getInitialTheme(): AppTheme {
  return getStoredTheme() ?? getSystemTheme();
}

const SHORTCUTS = [
  { keys: 'Space', desc: 'Play / Pause simulation' },
  { keys: '→', desc: 'Step forward one packet' },
  { keys: '←', desc: 'Step backward one packet' },
  { keys: 'R', desc: 'Reset simulation' },
  { keys: 'M', desc: 'Toggle Web Audio synth' },
  { keys: 'Ctrl + K', desc: 'Open Command Palette' },
  { keys: 'Esc', desc: 'Close modal or drawer' },
];

export default function App() {
  const { t } = useI18n();
  const initialUrlState = useMemo(() => parseUrlHashState(), []);
  const [viewMode, setViewMode] = useState<StageViewMode>(
    initialUrlState.viewMode
  );
  const [activeChallengeId, setActiveChallengeId] = useState<string>(
    OUTAGE_CHALLENGES[0].id
  );
  const activeChallenge = useMemo(
    () =>
      OUTAGE_CHALLENGES.find((c) => c.id === activeChallengeId) ??
      OUTAGE_CHALLENGES[0],
    [activeChallengeId]
  );

  const sim = useSimulation(
    {
      protocolId: initialUrlState.protocolId,
      faultMode: initialUrlState.faultMode,
      labConfig: initialUrlState.labConfig,
      networkConditions: initialUrlState.networkConditions,
    },
    viewMode === 'debug' ? activeChallenge.protocol : null
  );
  const { solvedIds, solvedCount, markSolved } = useSolvedChallenges();
  const [inspectedPacket, setInspectedPacket] =
    useState<PacketDefinition | null>(null);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [mobileProtocolsOpen, setMobileProtocolsOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [theme, setTheme] = useState<AppTheme>(() => getInitialTheme());
  const hasManualThemeRef = useRef<boolean>(getStoredTheme() !== null);
  const copyTimerRef = useRef<number | null>(null);
  const { completedIds, markCompleted, resetCompleted } = useCompletedProtocols();

  // Automatically mark the active protocol completed once playback/stepping reaches its final frame
  useEffect(() => {
    if (viewMode !== 'debug' && sim.hasStarted && sim.isComplete && sim.totalPackets > 0) {
      markCompleted(sim.selectedProtocolId);
    }
  }, [viewMode, sim.hasStarted, sim.isComplete, sim.totalPackets, sim.selectedProtocolId, markCompleted]);

  // Apply theme to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Live-sync with OS dark/light preference unless user manually overrode theme
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (!hasManualThemeRef.current) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const handleCycleTheme = useCallback(() => {
    hasManualThemeRef.current = true;
    setTheme((prev) => {
      const idx = THEME_CYCLE.indexOf(prev);
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
    telemetrySynth.playUiClick();
  }, []);

  // Sync active telemetry state to URL hash cleanly
  useEffect(() => {
    syncUrlHash({
      protocolId: sim.selectedProtocolId,
      viewMode,
      faultMode: sim.faultMode,
      labConfig: sim.labConfig,
      networkConditions: sim.networkConditions,
    });
  }, [
    sim.selectedProtocolId,
    viewMode,
    sim.faultMode,
    sim.labConfig,
    sim.networkConditions,
  ]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyLink = useCallback(() => {
    const shareUrl = window.location.href;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(shareUrl);
    }
    setLinkCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setLinkCopied(false);
      copyTimerRef.current = null;
    }, 1500);
  }, []);

  // Global keyboard shortcuts (disabled when typing in inputs or Command Palette is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K / Cmd+K always toggles Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen((prev) => !prev);
        return;
      }

      // Escape closes any open overlay / drawer
      if (e.key === 'Escape') {
        if (isPaletteOpen) setIsPaletteOpen(false);
        if (isLanguageOpen) setIsLanguageOpen(false);
        if (inspectedPacket) setInspectedPacket(null);
        if (showShortcuts) setShowShortcuts(false);
        if (mobileProtocolsOpen) setMobileProtocolsOpen(false);
        if (mobileInspectorOpen) setMobileInspectorOpen(false);
        return;
      }

      // Ignore shortcuts while Command Palette or Language Modal is open
      if (isPaletteOpen || isLanguageOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        sim.togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        sim.stepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        sim.stepBack();
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        sim.reset();
      } else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        sim.toggleAudio();
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isPaletteOpen,
    isLanguageOpen,
    inspectedPacket,
    showShortcuts,
    mobileProtocolsOpen,
    mobileInspectorOpen,
    sim,
  ]);

  const handleInspectEntry = useCallback(
    (entry: FlatPacketEntry) => {
      sim.pause();
      if (!entry.isDropEvent) {
        sim.jumpToPacket(entry.index);
      }
      setInspectedPacket(entry.packet);
    },
    [sim]
  );

  const handleInspectActivePacket = useCallback(() => {
    if (!sim.activePacket) return;
    sim.pause();
    setInspectedPacket(sim.activePacket);
  }, [sim]);

  const handleJumpToProtocolStep = useCallback(
    (protocolId: string, stepIndex: number) => {
      sim.selectProtocolAndStep(protocolId, stepIndex);
    },
    [sim]
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* 1. Top Bar */}
      <TopBar
        protocol={sim.protocol}
        audioEnabled={sim.audioEnabled}
        showShortcuts={showShortcuts}
        linkCopied={linkCopied}
        theme={theme}
        onCycleTheme={handleCycleTheme}
        onToggleAudio={sim.toggleAudio}
        onOpenSearch={() => setIsPaletteOpen(true)}
        onOpenLanguage={() => setIsLanguageOpen(true)}
        onCopyLink={handleCopyLink}
        onToggleShortcuts={() => setShowShortcuts((prev) => !prev)}
        onOpenProtocolsDrawer={() => {
          setMobileInspectorOpen(false);
          setMobileProtocolsOpen(true);
        }}
        onOpenInspectorDrawer={() => {
          setMobileProtocolsOpen(false);
          setMobileInspectorOpen(true);
        }}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* 2. Desktop Left Sidebar (Protocols) */}
        <div className="hidden lg:flex h-full shrink-0">
          <ProtocolSidebar
            activeProtocol={sim.protocol}
            selectedProtocolId={sim.selectedProtocolId}
            currentStepIndex={sim.currentStepIndex}
            completedIds={completedIds}
            onResetCompleted={() => {
              resetCompleted();
              telemetrySynth.playUiClick();
            }}
            onSelectProtocol={sim.selectProtocol}
            onJumpToStep={sim.jumpToStep}
          />
        </div>

        {/* Center Column: Topology/Sequence Stage + Bottom Packet Flow */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* 3. Center Stage */}
          <section className="flex-1 min-h-0 relative telemetry-grid flex flex-col overflow-hidden">
            {/* Stage Header: View Toggle + Status + Legend */}
            <div className="px-3 sm:px-4 pt-2.5 sm:pt-3 pb-1.5 flex items-center justify-between gap-2 sm:gap-3 z-10 shrink-0 select-none">
              <div className="flex items-center gap-2">
                {/* NETWORK | SEQUENCE Segmented Toggle */}
                <div className="flex items-center bg-[var(--bg-panel)]/95 border border-[var(--border-subtle)] rounded-lg p-0.5 backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={() => setViewMode('network')}
                    className={`px-2 sm:px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === 'network'
                        ? 'bg-[var(--bg-elevated)] text-sky-400 border border-[var(--border-strong)]'
                        : 'text-slate-500 hover:text-slate-300 border border-transparent'
                    }`}
                  >
                    <Network className="w-3.5 h-3.5" />
                    <span>{t('viewNetwork')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('sequence')}
                    className={`px-2 sm:px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === 'sequence'
                        ? 'bg-[var(--bg-elevated)] text-sky-400 border border-[var(--border-strong)]'
                        : 'text-slate-500 hover:text-slate-300 border border-transparent'
                    }`}
                  >
                    <GitCommitHorizontal className="w-3.5 h-3.5" />
                    <span>{t('viewSequence')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('race')}
                    className={`px-2 sm:px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === 'race'
                        ? 'bg-[var(--bg-elevated)] text-emerald-400 border border-emerald-400/40'
                        : 'text-slate-500 hover:text-slate-300 border border-transparent'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>{t('viewRace')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('debug')}
                    className={`px-2 sm:px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === 'debug'
                        ? 'bg-red-500/15 text-red-300 border border-red-400/50'
                        : 'text-slate-500 hover:text-slate-300 border border-transparent'
                    }`}
                  >
                    <Bug className="w-3.5 h-3.5" />
                    <span>{t('viewDebug')}</span>
                    <span
                      dir="ltr"
                      className={`text-[9px] px-1 py-0.2 rounded ${
                        solvedCount === OUTAGE_CHALLENGES.length
                          ? 'bg-emerald-400/20 text-emerald-300'
                          : 'bg-[var(--bg-canvas)] text-slate-400'
                      }`}
                    >
                      {solvedCount}/{OUTAGE_CHALLENGES.length}
                    </span>
                  </button>
                </div>

                {/* Live / Fault Status Pill */}
                <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] backdrop-blur-sm">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      sim.dropPhase === 'dropped'
                        ? 'bg-red-400 animate-ping'
                        : sim.isPlaying
                        ? 'bg-emerald-400 animate-pulse'
                        : sim.isComplete
                        ? 'bg-sky-400'
                        : 'bg-amber-400'
                    }`}
                  />
                  <span className="text-[10.5px] font-mono uppercase tracking-wider text-slate-300">
                    {sim.dropPhase === 'dropped'
                      ? t('statusDrop')
                      : sim.dropPhase === 'retransmitting'
                      ? t('statusRetx')
                      : sim.isPlaying
                      ? t('statusLive')
                      : sim.isComplete
                      ? t('statusComplete')
                      : t('statusStandby')}
                  </span>
                </div>
              </div>

              {/* Lab Controls Strip (DNS Cache, TLS 0-RTT & Network Conditions) + Legend */}
              <div className="flex items-center gap-2">
                {viewMode !== 'race' && viewMode !== 'debug' && (
                  <>
                    <LabTogglesStrip
                      protocolId={sim.protocol.id}
                      labConfig={sim.labConfig}
                      onUpdateLabConfig={sim.updateLabConfig}
                    />
                    <NetworkConditionsPopover
                      conditions={sim.networkConditions}
                      onUpdate={sim.updateNetworkConditions}
                      onReset={sim.resetNetworkConditions}
                    />
                  </>
                )}

                <div className="hidden 2xl:flex items-center gap-2.5 px-2.5 py-1 rounded-md bg-[var(--bg-panel)]/85 border border-[var(--border-subtle)] text-[10px] font-mono text-slate-400">
                  {(['DNS', 'TCP', 'TLS', 'HTTP', 'WS', 'QUIC', 'RESPONSE'] as const).map(
                    (proto) => (
                      <div key={proto} className="flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: PROTOCOL_ACCENTS[proto].color }}
                        />
                        <span>{proto === 'RESPONSE' ? 'RESP' : proto}</span>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Interactive URL / Request Composer Bar OR Debug Incident Selector */}
            {viewMode === 'debug' ? (
              <IncidentSelectorBar
                activeChallengeId={activeChallengeId}
                solvedIds={solvedIds}
                onSelectChallenge={setActiveChallengeId}
              />
            ) : (
              viewMode !== 'race' && (
                <RequestComposerBar
                  protocol={sim.protocol}
                  labConfig={sim.labConfig}
                  onUpdateLabConfig={sim.updateLabConfig}
                />
              )
            )}

            {/* Active Stage View */}
            {viewMode === 'network' || viewMode === 'debug' ? (
              <NetworkTopology
                protocol={sim.protocol}
                packetLog={sim.packetLog}
                activePacket={sim.activePacket}
                currentGlobalPacketIndex={sim.currentGlobalPacketIndex}
                hasStarted={sim.hasStarted}
                speed={sim.speed}
                faultMode={sim.faultMode}
                dropPhase={sim.dropPhase}
                extraDelayMs={sim.activeHopDelayMs}
                onInspectActivePacket={handleInspectActivePacket}
              />
            ) : viewMode === 'sequence' ? (
              <SequenceDiagram
                protocol={sim.protocol}
                packetLog={sim.packetLog}
                currentGlobalPacketIndex={sim.currentGlobalPacketIndex}
                onInspectPacket={handleInspectEntry}
              />
            ) : (
              <RaceView
                speed={sim.speed}
                faultMode={sim.faultMode}
                onInspectPacket={(pkt) => {
                  sim.pause();
                  setInspectedPacket(pkt);
                }}
              />
            )}
          </section>

          {/* 4. Bottom Panel (Packet Flow + Controls + Fault Injection) */}
          <PacketFlowPanel
            protocol={sim.protocol}
            packetLog={sim.packetLog}
            currentGlobalPacketIndex={sim.currentGlobalPacketIndex}
            totalPackets={sim.totalPackets}
            isPlaying={sim.isPlaying}
            speed={sim.speed}
            faultMode={sim.faultMode}
            labConfig={sim.labConfig}
            onSetSpeed={sim.setSpeed}
            onSetFaultMode={sim.setFaultMode}
            onTogglePlay={sim.togglePlay}
            onStepForward={sim.stepForward}
            onStepBack={sim.stepBack}
            onReset={sim.reset}
            onInspectPacket={handleInspectEntry}
          />
        </main>

        {/* 5. Desktop Right Sidebar (Step Details OR Forensic Outage Inspector) */}
        <div className="hidden lg:flex h-full shrink-0">
          {viewMode === 'debug' ? (
            <OutageInspector
              challenge={activeChallenge}
              isSolved={solvedIds.has(activeChallenge.id)}
              onMarkSolved={markSolved}
            />
          ) : (
            <StepInspector
              protocol={sim.protocol}
              step={sim.activeStep}
              stepIndex={sim.currentStepIndex}
              totalSteps={sim.totalSteps}
              activePacket={sim.activePacket}
              currentPacketIndexInStep={sim.currentPacketIndex}
            />
          )}
        </div>
      </div>

      {/* Mobile / Tablet Slide-Over Drawer: Left Protocols */}
      <AnimatePresence>
        {mobileProtocolsOpen && (
          <motion.div
            key="mobile-protocols-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileProtocolsOpen(false)}
            className="lg:hidden fixed inset-0 z-40 bg-black/65 backdrop-blur-xs flex justify-start"
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="h-full"
            >
              <ProtocolSidebar
                activeProtocol={sim.protocol}
                selectedProtocolId={sim.selectedProtocolId}
                currentStepIndex={sim.currentStepIndex}
                completedIds={completedIds}
                onResetCompleted={() => {
                  resetCompleted();
                  telemetrySynth.playUiClick();
                }}
                onSelectProtocol={sim.selectProtocol}
                onJumpToStep={sim.jumpToStep}
                onCloseMobile={() => setMobileProtocolsOpen(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile / Tablet Slide-Over Drawer: Right Step Details */}
      <AnimatePresence>
        {mobileInspectorOpen && (
          <motion.div
            key="mobile-inspector-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMobileInspectorOpen(false)}
            className="lg:hidden fixed inset-0 z-40 bg-black/65 backdrop-blur-xs flex justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="h-full"
            >
              {viewMode === 'debug' ? (
                <OutageInspector
                  challenge={activeChallenge}
                  isSolved={solvedIds.has(activeChallenge.id)}
                  onMarkSolved={markSolved}
                  onCloseMobile={() => setMobileInspectorOpen(false)}
                />
              ) : (
                <StepInspector
                  protocol={sim.protocol}
                  step={sim.activeStep}
                  stepIndex={sim.currentStepIndex}
                  totalSteps={sim.totalSteps}
                  activePacket={sim.activePacket}
                  currentPacketIndexInStep={sim.currentPacketIndex}
                  onCloseMobile={() => setMobileInspectorOpen(false)}
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Keyboard Shortcuts Floating Popover */}
      <AnimatePresence>
        {showShortcuts && (
          <motion.div
            key="shortcuts-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setShowShortcuts(false)}
            className="fixed inset-0 z-40"
          >
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="fixed top-14 right-4 w-[280px] rounded-xl bg-[var(--bg-panel)] border border-[var(--border-strong)] shadow-2xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-slate-300">
                  <Keyboard className="w-3.5 h-3.5 text-sky-400" />
                  <span>{t('shortcutsTitle')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShortcuts(false)}
                  className="text-slate-500 hover:text-slate-200 cursor-pointer"
                  aria-label="Close shortcuts"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-3 space-y-2">
                {SHORTCUTS.map((s) => (
                  <div
                    key={s.keys}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-400">{s.desc}</span>
                    <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-slate-200 shrink-0">
                      {s.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Click-to-X-Ray Packet Inspector Drawer */}
      <PacketXRayModal
        packet={inspectedPacket}
        onClose={() => setInspectedPacket(null)}
      />

      {/* Ctrl+K Command Palette */}
      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        onSelectProtocol={sim.selectProtocol}
        onJumpToProtocolStep={handleJumpToProtocolStep}
      />

      {/* 22-Language i18n Modal */}
      <LanguageModal
        isOpen={isLanguageOpen}
        onClose={() => setIsLanguageOpen(false)}
      />
    </div>
  );
}
