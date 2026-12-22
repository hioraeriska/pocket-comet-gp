// Pocket Comet GP — tiny WebAudio synth: engine hum, item chimes,
// drift squeal, countdown beeps and a finish fanfare. No audio files.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }

  engine(speedRatio, boosting) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 190 + (boosting ? 45 : 0), t, 0.08);
    this.engineGain.gain.setTargetAtTime(speedRatio > 0.02 ? 0.028 : 0, t, 0.1);
  }

  tone(freq, dur = 0.14, type = 'square', vol = 0.06, when = 0, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  beep(final) { this.tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.07); }
  pickup() { this.tone(740, 0.1, 'triangle', 0.07); this.tone(1180, 0.16, 'triangle', 0.07, 0.08); }
  rouletteDone() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, 'square', 0.05, i * 0.07)); }
  boost() { this.tone(220, 0.5, 'sawtooth', 0.06, 0, 720); }
  shield() { this.tone(520, 0.3, 'sine', 0.08, 0, 380); }
  bump() { this.tone(120, 0.16, 'triangle', 0.09, 0, -60); }
  spin() { this.tone(900, 0.5, 'square', 0.05, 0, -700); }
  lap() { this.tone(784, 0.14, 'square', 0.06); this.tone(1046, 0.22, 'square', 0.06, 0.13); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      this.tone(f, i === 6 ? 0.7 : 0.18, 'square', 0.065, i * 0.16));
  }
}
