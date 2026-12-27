export class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private _muted = false;

  // Ambient crowd loop nodes
  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdActive = false;

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = val;
    if (this.crowdGain && this.ctx) {
      const target = val || !this.crowdActive ? 0.0001 : 0.048;
      this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): void {
    if (this.unlocked) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
    this.ensureCrowdLoop();
  }

  private ensureCtx(): AudioContext | null {
    if (this._muted) return null;
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx || this.ctx.state !== 'running') return null;
    this.ensureCrowdLoop();
    return this.ctx;
  }

  private ensureCrowdLoop(): void {
    if (!this.ctx || this.crowdSource) return;
    const dur = 3.0;
    const size = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Warm pink-ish noise for realistic stadium crowd bed
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < size; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.16) * 0.55;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.45;

    const gain = this.ctx.createGain();
    gain.gain.value = this._muted || !this.crowdActive ? 0.0001 : 0.048;

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start();
    this.crowdSource = src;
    this.crowdGain = gain;
  }

  public setCrowdActive(active: boolean): void {
    this.crowdActive = active;
    if (this.crowdGain && this.ctx) {
      const target = this._muted || !active ? 0.0001 : 0.048;
      this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
    } else if (active && !this._muted) {
      this.unlock();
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

  public playCatch(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + 0.075);
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.085);
  }

  public playPass(): void {
    this.playKick(0.42);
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

    // Crowd "ooh!" gasp swell on near-miss
    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(ctx.currentTime);
      this.crowdGain.gain.setValueAtTime(0.12, ctx.currentTime);
      this.crowdGain.gain.exponentialRampToValueAtTime(0.048, ctx.currentTime + 0.55);
    }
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

    // Swell ambient crowd bed loudly
    if (this.crowdGain) {
      this.crowdGain.gain.cancelScheduledValues(ctx.currentTime);
      this.crowdGain.gain.setTargetAtTime(0.19, ctx.currentTime, 0.08);
      this.crowdGain.gain.setTargetAtTime(0.048, ctx.currentTime + 1.8, 0.55);
    }

    // Layered roaring stadium cheer burst
    const dur = 1.9;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = Math.sin(Math.pow(t, 0.45) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 980;
    filter.Q.value = 0.65;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.002, ctx.currentTime + dur);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();

    // Retro stadium brass fanfare ("GOOOAL!" horn triad)
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const ng = ctx.createGain();
      osc.type = 'sawtooth';
      const t0 = ctx.currentTime + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t0);
      ng.gain.setValueAtTime(0.001, t0);
      ng.gain.linearRampToValueAtTime(0.055, t0 + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
      osc.connect(ng).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.5);
    });
  }
}
