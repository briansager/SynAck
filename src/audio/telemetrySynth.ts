import type { PacketProtocol } from '../data/protocols';

class TelemetrySynth {
  private ctx: AudioContext | null = null;
  private enabled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      const ctx = this.ensureContext();
      if (ctx) {
        this.playTone('TCP', 0.04);
      }
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public playTone(protocol: PacketProtocol, volume = 0.06): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (protocol === 'ERROR') {
      // Distinct low hardware buzz for packet drop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.16);

      gain.gain.setValueAtTime(volume * 1.15, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    const freqMap: Record<Exclude<PacketProtocol, 'ERROR'>, number> = {
      DNS: 660,
      TCP: 523.25,
      TLS: 783.99,
      HTTP: 587.33,
      RESPONSE: 880,
      WS: 739.99,
      QUIC: 622.25,
    };

    const freq = freqMap[protocol] ?? 587.33;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = protocol === 'TLS' || protocol === 'WS' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + 0.065);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

export const telemetrySynth = new TelemetrySynth();
