// audio.js — every sound is synthesized with WebAudio: UI ticks, blade
// and bow strikes, spell chimes, phase horns, and a slow lantern-pad
// ambience. No audio files, nothing loaded. Starts on first gesture.
export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.padTimer = 0;
  }
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startPad();
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
  tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }
  noise(dur, { gain = 0.12, freq = 1800, delay = 0, q = 0.8 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }
  // A slow two-note pad under everything, like wind through lantern glass.
  startPad() {
    const chord = () => {
      if (!this.ctx) return;
      this.tone(196, 4.6, { type: 'triangle', gain: 0.028 });
      this.tone(294, 4.6, { type: 'sine', gain: 0.02, delay: 0.4 });
      this.tone(392, 4.2, { type: 'sine', gain: 0.012, delay: 1.1 });
      this.padTimer = window.setTimeout(chord, 4600);
    };
    chord();
  }
  select() { this.tone(660, 0.09, { type: 'triangle', gain: 0.1 }); }
  move() { this.noise(0.12, { gain: 0.05, freq: 700 }); }
  confirm() { this.tone(880, 0.12, { type: 'triangle', gain: 0.12 }); this.tone(1174, 0.16, { gain: 0.08, delay: 0.07 }); }
  cancel() { this.tone(440, 0.1, { type: 'triangle', gain: 0.08, slide: -120 }); }
  slash() { this.noise(0.16, { gain: 0.16, freq: 2600, q: 1.6 }); }
  bow() { this.tone(980, 0.14, { type: 'sawtooth', gain: 0.05, slide: -520 }); this.noise(0.1, { gain: 0.06, freq: 3200 }); }
  magic() { this.tone(523, 0.3, { gain: 0.1, slide: 420 }); this.tone(784, 0.34, { gain: 0.07, delay: 0.08, slide: 300 }); }
  hit() { this.noise(0.14, { gain: 0.18, freq: 420, q: 0.6 }); this.tone(140, 0.16, { type: 'triangle', gain: 0.14, slide: -60 }); }
  crit() { this.hit(); this.tone(1568, 0.22, { gain: 0.1, delay: 0.03 }); }
  miss() { this.noise(0.12, { gain: 0.07, freq: 2000, q: 2.2 }); }
  heal() { [659, 880, 1108].forEach((f, i) => this.tone(f, 0.28, { gain: 0.09, delay: i * 0.09 })); }
  death() { this.tone(392, 0.5, { type: 'triangle', gain: 0.12, slide: -260 }); this.noise(0.4, { gain: 0.08, freq: 500 }); }
  horn(enemy) {
    const base = enemy ? 174 : 261;
    this.tone(base, 0.5, { type: 'sawtooth', gain: 0.06 });
    this.tone(base * 1.5, 0.55, { type: 'sawtooth', gain: 0.045, delay: 0.12 });
  }
  victory() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, { type: 'triangle', gain: 0.13, delay: i * 0.16 })); }
  defeat() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.55, { type: 'triangle', gain: 0.12, delay: i * 0.2 })); }
}
