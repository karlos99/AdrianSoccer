export class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  public muted = false;

  // Ambient crowd bed
  private crowdGain: GainNode | null = null;
  private crowdActive = false;
  private crowdDesiredVolume = 0;

  public unlock(): void {
    if (this.unlocked) return;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
    this.initCrowdBed();
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private initCrowdBed(): void {
    if (!this.ctx || this.crowdActive) return;
    const ctx = this.ctx;

    // 2.5s seamless brown/pink-ish noise loop for natural stadium murmur
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.6;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.7;

    // Subtle slow breathing LFO
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.22;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(filter.frequency);

    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : this.crowdDesiredVolume;

    source.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    source.start();
    lfo.start();
    this.crowdActive = true;
  }

  public setCrowdAmbience(level: number): void {
    this.crowdDesiredVolume = Math.max(0, Math.min(0.22, level));
    if (!this.ctx && level > 0) {
      this.unlock();
    }
    if (this.crowdGain && this.ctx) {
      const target = this.muted ? 0 : this.crowdDesiredVolume;
      this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  public syncMute(): void {
    if (this.crowdGain && this.ctx) {
      const target = this.muted ? 0 : this.crowdDesiredVolume;
      this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public playMenuBlip(pitch = 520): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(pitch, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.35, ctx.currentTime + 0.055);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.065);
  }

  public playKick(power = 0.7): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 130 + power * 60;
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(42, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.24 * Math.max(0.4, power), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.125);
  }

  public playPass(): void {
    this.playKick(0.42);
  }

  public playCatch(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  }

  public playTackle(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();
  }

  public playPostClang(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(510, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.27);
  }

  public playWhistle(long = false): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const dur = long ? 0.36 : 0.16;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2650, ctx.currentTime);
    lfo.frequency.value = 38;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain).connect(osc.frequency);

    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

    osc.connect(gain).connect(ctx.destination);
    lfo.start();
    osc.start();
    lfo.stop(ctx.currentTime + dur);
    osc.stop(ctx.currentTime + dur + 0.01);
  }

  public playNetSwish(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.18);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();
  }

  public playCheer(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // Swell ambient crowd bed temporarily
    if (this.crowdGain) {
      const now = ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(0.22, now, 0.12);
      this.crowdGain.gain.setTargetAtTime(this.crowdDesiredVolume, now + 1.5, 0.55);
    }

    // Roaring multi-band crowd cheer
    const dur = 1.65;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 1.3);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 0.65;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.26, ctx.currentTime);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();

    // Triumphant arcade brass chord burst
    [261.63, 329.63, 392.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1100;
      const start = ctx.currentTime + idx * 0.04;
      g.gain.setValueAtTime(0.055, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.58);
      osc.connect(f).connect(g).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }
}
