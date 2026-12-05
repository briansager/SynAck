import type { PacketProtocol } from '../data/protocols';

const AUDIO_STORAGE_KEY = 'synack-audio';

class TelemetrySynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;
  private unlockBound = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(AUDIO_STORAGE_KEY);
        if (stored === 'muted') {
          this.enabled = false;
        }
      } catch {
        // ignore storage errors
      }
      this.bindFirstGestureUnlock();
    }
  }

  private bindFirstGestureUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (this.enabled) {
        this.ensureGraph();
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureGraph(): { ctx: AudioContext; destination: AudioNode } | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master soft-limiter so rapid 2x playback or Race Mode never clips
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.limiter.knee.setValueAtTime(18, this.ctx.currentTime);
      this.limiter.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.limiter.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.limiter.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.75, this.ctx.currentTime);

      this.limiter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    return {
      ctx: this.ctx,
      destination: this.limiter ?? this.ctx.destination,
    };
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private createPanner(ctx: AudioContext, pan: number, dest: AudioNode): AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.6, Math.min(0.6, pan)), ctx.currentTime);
      panner.connect(dest);
      return panner;
    }
    return dest;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUDIO_STORAGE_KEY, next ? 'on' : 'muted');
      } catch {
        // ignore storage errors
      }
    }
    if (next) {
      this.playUiClick();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Subtle tactile hardware click for Step / Reset / Toggle controls.
   */
  public playUiClick(): void {
    if (!this.enabled) return;
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, destination } = graph;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.02);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(750, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    osc.start(now);
    osc.stop(now + 0.028);
  }

  /**
   * 2-oscillator detuned sine/triangle pluck through a low-pass filter envelope
   * and subtle stereo panner. Pentatonic pitch-mapped per protocol.
   * @param pan -0.4 (client left) to +0.4 (server right)
   */
  public playTone(protocol: PacketProtocol, volume = 0.065, pan = 0): void {
    if (!this.enabled) return;
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, destination } = graph;
    const now = ctx.currentTime;

    const out = this.createPanner(ctx, pan, destination);

    if (protocol === 'ERROR') {
      // Damped low thud + short filtered static burst for DROP faults
      const thudOsc = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thudOsc.type = 'sine';
      thudOsc.frequency.setValueAtTime(125, now);
      thudOsc.frequency.exponentialRampToValueAtTime(44, now + 0.16);

      thudGain.gain.setValueAtTime(0.0001, now);
      thudGain.gain.linearRampToValueAtTime(volume * 1.6, now + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      thudOsc.connect(thudGain);
      thudGain.connect(out);
      thudOsc.start(now);
      thudOsc.stop(now + 0.19);

      // Filtered static burst
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, now);
      bp.Q.setValueAtTime(2.2, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(volume * 0.55, now + 0.005);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + 0.08);
      return;
    }

    // Musical C-major pentatonic scale mapping
    const pentatonicMap: Record<Exclude<PacketProtocol, 'ERROR'>, number> = {
      SSH: 392.0,       // G4
      TCP: 523.25,      // C5
      HTTP: 587.33,     // D5
      QUIC: 659.25,     // E5
      DNS: 783.99,      // G5
      WS: 880.0,        // A5
      WEBRTC: 1046.5,   // C6
      TLS: 1174.66,     // D6
      RESPONSE: 1318.51,// E6
    };

    const baseFreq = pentatonicMap[protocol] ?? 587.33;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const env = ctx.createGain();

    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(baseFreq, now);

    // Subtle +7 cents detuned triangle for warm hardware pluck shimmer
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(baseFreq * 1.004, now);

    lpf.type = 'lowpass';
    lpf.Q.setValueAtTime(1.4, now);
    lpf.frequency.setValueAtTime(Math.min(6200, baseFreq * 4.5), now);
    lpf.frequency.exponentialRampToValueAtTime(baseFreq * 1.25, now + 0.12);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.135);

    oscA.connect(lpf);
    oscB.connect(lpf);
    lpf.connect(env);
    env.connect(out);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 0.145);
    oscB.stop(now + 0.145);
  }

  /**
   * Crisp ascending 3-note studio chord for Race Mode winners.
   */
  public playWinnerChime(volume = 0.065): void {
    if (!this.enabled) return;
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, destination } = graph;
    const now = ctx.currentTime;

    const chord = [
      { freq: 523.25, pan: -0.25 }, // C5
      { freq: 659.25, pan: 0.0 },   // E5
      { freq: 1046.5, pan: 0.25 },  // C6
    ];

    chord.forEach((note, idx) => {
      const start = now + idx * 0.075;
      const out = this.createPanner(ctx, note.pan, destination);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lpf = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(note.freq, start);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(note.freq * 1.003, start);

      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(note.freq * 4, start);
      lpf.frequency.exponentialRampToValueAtTime(note.freq * 1.4, start + 0.28);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);

      osc1.connect(lpf);
      osc2.connect(lpf);
      lpf.connect(gain);
      gain.connect(out);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.32);
      osc2.stop(start + 0.32);
    });
  }
}

export const telemetrySynth = new TelemetrySynth();
