import type { ProtocolDefinition } from '../data/protocols';
import type { FaultMode, FlatPacketEntry } from '../hooks/useSimulation';
import type { LabConfig } from './applyLabConfig';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCaptureJson(
  protocol: ProtocolDefinition,
  packetLog: FlatPacketEntry[],
  faultMode: FaultMode,
  labConfig: LabConfig
): void {
  const nodeMap = new Map(protocol.nodes.map((n) => [n.id, n]));

  const payload = {
    exporter: 'SynAck Network Telemetry Console',
    exportedAt: new Date().toISOString(),
    protocol: {
      id: protocol.id,
      name: protocol.name,
      category: protocol.category,
      osiLayer: protocol.osiLayer,
    },
    simulationConfig: {
      faultMode: faultMode === 'none' ? 'normal' : faultMode,
      labConfig,
    },
    frameCount: packetLog.length,
    frames: packetLog.map((entry, idx) => ({
      no: idx + 1,
      timeSec: Number((entry.packet.timeOffsetMs / 1000).toFixed(3)),
      stepTitle: entry.stepTitle,
      source: nodeMap.get(entry.packet.from)?.label ?? entry.packet.from,
      destination: nodeMap.get(entry.packet.to)?.label ?? entry.packet.to,
      protocol: entry.packet.protocol,
      label: entry.packet.label,
      sizeBytes: entry.packet.sizeBytes,
      info: entry.packet.info,
      isDropEvent: Boolean(entry.isDropEvent),
      isRetransmit: Boolean(entry.isRetransmit),
      headers: entry.packet.headers,
      payload: entry.packet.payload,
    })),
  };

  triggerDownload(
    `synack-${protocol.id}-capture.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

function pad(text: string, width: number, rightAlign = false): string {
  const truncated =
    text.length > width ? `${text.slice(0, Math.max(1, width - 1))}…` : text;
  return rightAlign ? truncated.padStart(width, ' ') : truncated.padEnd(width, ' ');
}

export function exportCaptureTxt(
  protocol: ProtocolDefinition,
  packetLog: FlatPacketEntry[],
  faultMode: FaultMode,
  labConfig: LabConfig
): void {
  const nodeMap = new Map(protocol.nodes.map((n) => [n.id, n]));

  const headerLines = [
    `# SynAck Packet Trace — ${protocol.name} (OSI Layer ${protocol.osiLayer}, ${protocol.category})`,
    `# Exported: ${new Date().toISOString()}`,
    `# Fault Mode: ${faultMode === 'none' ? 'NORMAL' : faultMode.toUpperCase()} | DNS Cache: ${labConfig.dnsCache.toUpperCase()} | TLS: ${labConfig.tlsResumption.toUpperCase()}`,
    '',
    `${pad('NO', 4)} ${pad('TIME', 8)} ${pad('SRC', 15)} ${pad('DST', 15)} ${pad('PROTO', 9)} ${pad('SIZE', 8, true)}  INFO`,
    `${'-'.repeat(4)} ${'-'.repeat(8)} ${'-'.repeat(15)} ${'-'.repeat(15)} ${'-'.repeat(9)} ${'-'.repeat(8)}  ${'-'.repeat(48)}`,
  ];

  const rows = packetLog.map((entry, idx) => {
    const src = nodeMap.get(entry.packet.from)?.label ?? entry.packet.from;
    const dst = nodeMap.get(entry.packet.to)?.label ?? entry.packet.to;
    const timeStr = `${(entry.packet.timeOffsetMs / 1000).toFixed(3)}s`;
    const sizeStr = `${entry.packet.sizeBytes} B`;

    return `${pad(String(idx + 1).padStart(2, '0'), 4)} ${pad(timeStr, 8)} ${pad(src, 15)} ${pad(dst, 15)} ${pad(entry.packet.protocol, 9)} ${pad(sizeStr, 8, true)}  ${entry.packet.info}`;
  });

  triggerDownload(
    `synack-${protocol.id}-trace.txt`,
    [...headerLines, ...rows, ''].join('\n'),
    'text/plain;charset=utf-8'
  );
}
