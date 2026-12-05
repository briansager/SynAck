import { TopBar } from './components/TopBar';
import { ProtocolSidebar } from './components/ProtocolSidebar';
import { NetworkTopology } from './components/NetworkTopology';
import { PacketFlowPanel } from './components/PacketFlowPanel';
import { StepInspector } from './components/StepInspector';
import { useSimulation } from './hooks/useSimulation';

export default function App() {
  const sim = useSimulation('http');

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* 1. Top Bar */}
      <TopBar protocol={sim.protocol} />

      {/* Main 3-Column + Bottom Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* 2. Left Sidebar (Protocols) */}
        <ProtocolSidebar
          selectedProtocolId={sim.selectedProtocolId}
          currentStepIndex={sim.currentStepIndex}
          onSelectProtocol={sim.selectProtocol}
          onJumpToStep={sim.jumpToStep}
        />

        {/* Center Column: Topology Stage + Bottom Packet Flow */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* 3. Center Stage (SVG Network Topology) */}
          <NetworkTopology
            protocol={sim.protocol}
            activePacket={sim.activePacket}
            currentGlobalPacketIndex={sim.currentGlobalPacketIndex}
            isPlaying={sim.isPlaying}
            isComplete={sim.isComplete}
            speed={sim.speed}
          />

          {/* 4. Bottom Panel (Packet Flow + Controls) */}
          <PacketFlowPanel
            protocol={sim.protocol}
            packetLog={sim.packetLog}
            currentGlobalPacketIndex={sim.currentGlobalPacketIndex}
            totalPackets={sim.totalPackets}
            isPlaying={sim.isPlaying}
            speed={sim.speed}
            onSetSpeed={sim.setSpeed}
            onTogglePlay={sim.togglePlay}
            onStepForward={sim.stepForward}
            onStepBack={sim.stepBack}
            onReset={sim.reset}
            onJumpToPacket={sim.jumpToPacket}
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
    </div>
  );
}
