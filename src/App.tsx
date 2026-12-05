import { useCallback, useEffect, useState } from 'react';
import { GitCommitHorizontal, Network } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { ProtocolSidebar } from './components/ProtocolSidebar';
import { NetworkTopology } from './components/NetworkTopology';
import { SequenceDiagram } from './components/SequenceDiagram';
import { PacketFlowPanel } from './components/PacketFlowPanel';
import { StepInspector } from './components/StepInspector';
import { PacketXRayModal } from './components/PacketXRayModal';
import { CommandPalette } from './components/CommandPalette';
import {
  PROTOCOL_ACCENTS,
  type PacketDefinition,
} from './data/protocols';
import {
  useSimulation,
  type FlatPacketEntry,
} from './hooks/useSimulation';

type StageViewMode = 'network' | 'sequence';

export default function App() {
  const sim = useSimulation('http');
  const [viewMode, setViewMode] = useState<StageViewMode>('network');
  const [inspectedPacket, setInspectedPacket] =
    useState<PacketDefinition | null>(null);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
        onToggleAudio={sim.toggleAudio}
        onOpenSearch={() => setIsPaletteOpen(true)}
      />

      {/* Main 3-Column + Bottom Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* 2. Left Sidebar (Protocols) */}
        <ProtocolSidebar
          selectedProtocolId={sim.selectedProtocolId}
          currentStepIndex={sim.currentStepIndex}
          onSelectProtocol={sim.selectProtocol}
          onJumpToStep={sim.jumpToStep}
        />

        {/* Center Column: Topology/Sequence Stage + Bottom Packet Flow */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* 3. Center Stage */}
          <section className="flex-1 min-h-0 relative telemetry-grid flex flex-col overflow-hidden">
            {/* Stage Header: View Toggle + Status + Legend */}
            <div className="px-4 pt-3 pb-1.5 flex items-center justify-between gap-3 z-10 shrink-0 select-none">
              <div className="flex items-center gap-2.5">
                {/* NETWORK | SEQUENCE Segmented Toggle */}
                <div className="flex items-center bg-[var(--bg-panel)]/95 border border-[var(--border-subtle)] rounded-lg p-0.5 backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={() => setViewMode('network')}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === 'network'
                        ? 'bg-[var(--bg-elevated)] text-sky-400 border border-[var(--border-strong)]'
                        : 'text-slate-500 hover:text-slate-300 border border-transparent'
                    }`}
                  >
                    <Network className="w-3.5 h-3.5" />
                    <span>NETWORK</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('sequence')}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      viewMode === 'sequence'
                        ? 'bg-[var(--bg-elevated)] text-sky-400 border border-[var(--border-strong)]'
                        : 'text-slate-500 hover:text-slate-300 border border-transparent'
                    }`}
                  >
                    <GitCommitHorizontal className="w-3.5 h-3.5" />
                    <span>SEQUENCE</span>
                  </button>
                </div>

                {/* Live / Fault Status Pill */}
                <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--bg-panel)]/90 border border-[var(--border-subtle)] backdrop-blur-sm">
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
                      ? 'PACKET DROP'
                      : sim.dropPhase === 'retransmitting'
                      ? 'RETRANSMITTING'
                      : sim.isPlaying
                      ? 'LIVE TRACE'
                      : sim.isComplete
                      ? 'TRACE COMPLETE'
                      : 'STANDBY'}
                  </span>
                </div>
              </div>

              {/* Protocol Color Legend */}
              <div className="hidden xl:flex items-center gap-2.5 px-2.5 py-1 rounded-md bg-[var(--bg-panel)]/85 border border-[var(--border-subtle)] text-[10px] font-mono text-slate-400">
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

            {/* Active Stage View */}
            {viewMode === 'network' ? (
              <NetworkTopology
                protocol={sim.protocol}
                activePacket={sim.activePacket}
                currentGlobalPacketIndex={sim.currentGlobalPacketIndex}
                speed={sim.speed}
                faultMode={sim.faultMode}
                dropPhase={sim.dropPhase}
                onInspectActivePacket={handleInspectActivePacket}
              />
            ) : (
              <SequenceDiagram
                protocol={sim.protocol}
                packetLog={sim.packetLog}
                currentGlobalPacketIndex={sim.currentGlobalPacketIndex}
                onInspectPacket={handleInspectEntry}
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
            onSetSpeed={sim.setSpeed}
            onSetFaultMode={sim.setFaultMode}
            onTogglePlay={sim.togglePlay}
            onStepForward={sim.stepForward}
            onStepBack={sim.stepBack}
            onReset={sim.reset}
            onInspectPacket={handleInspectEntry}
          />
        </main>

        {/* 5. Right Sidebar (Step Details) */}
        <StepInspector
          protocol={sim.protocol}
          step={sim.activeStep}
          stepIndex={sim.currentStepIndex}
          totalSteps={sim.totalSteps}
          activePacket={sim.activePacket}
          currentPacketIndexInStep={sim.currentPacketIndex}
        />
      </div>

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
    </div>
  );
}
