// Synthesised WebAudio sounds — no audio files, everything is an
// oscillator or a puff of filtered noise. Starts on first interaction.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastStepAt = 0;
    this.lastBatWarnAt = 0;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, duration, { type = "sine", volume = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  noise(duration, { volume = 0.12, filterFreq = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
  }

  step(sprinting) {
    const now = performance.now();
    if (now - this.lastStepAt < (sprinting ? 190 : 260)) return;
    this.lastStepAt = now;
    this.noise(0.07, { volume: 0.05, filterFreq: 620 });
  }

  firefly() {
    this.tone(1318, 0.16, { type: "sine", volume: 0.16 });
    this.tone(1975, 0.22, { type: "sine", volume: 0.12, delay: 0.07 });
  }

  oil() {
    this.tone(392, 0.18, { type: "triangle", volume: 0.18, slideTo: 587 });
  }

  key() {
    this.tone(988, 0.14, { type: "triangle", volume: 0.2 });
    this.tone(1319, 0.14, { type: "triangle", volume: 0.2, delay: 0.1 });
    this.tone(1760, 0.3, { type: "triangle", volume: 0.2, delay: 0.2 });
  }

  gateLocked() {
    this.noise(0.16, { volume: 0.16, filterFreq: 380 });
    this.tone(196, 0.2, { type: "square", volume: 0.06 });
  }

  batCatch() {
    this.tone(880, 0.35, { type: "sawtooth", volume: 0.12, slideTo: 220 });
    this.noise(0.3, { volume: 0.14, filterFreq: 2400 });
  }

  batNear() {
    const now = performance.now();
    if (now - this.lastBatWarnAt < 1400) return;
    this.lastBatWarnAt = now;
    this.tone(2349, 0.09, { type: "sine", volume: 0.045, slideTo: 3136 });
  }

  win() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((freq, i) =>
      this.tone(freq, 0.34, { type: "triangle", volume: 0.2, delay: i * 0.13 })
    );
  }

  lose() {
    this.tone(392, 0.5, { type: "triangle", volume: 0.18, slideTo: 196 });
    this.tone(262, 0.8, { type: "triangle", volume: 0.16, delay: 0.35, slideTo: 131 });
  }

  click() {
    this.tone(740, 0.07, { type: "triangle", volume: 0.12 });
  }
}
