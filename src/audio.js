// Tiny synthesized sound effects. No audio files needed.
export class SoundFx {
  constructor() {
    let saved = null;
    try {
      saved = localStorage.getItem('parkpilot.sound');
    } catch (err) {
      saved = null;
    }
    this.enabled = saved !== 'off';
    this.ctx = null;
    this.master = null;
    this.last = {};
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.2;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem('parkpilot.sound', this.enabled ? 'on' : 'off');
    } catch (err) {
      /* ignore */
    }
    if (this.enabled) this.ensure();
    return this.enabled;
  }

  tone(freq, dur, type = 'sine', vol = 0.4, delay = 0, slideTo = null) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  play(name) {
    if (!this.enabled) return;
    const now = performance.now();
    const gaps = { coin: 380, tick: 45, path: 55, click: 35, remove: 80, nope: 320, error: 500 };
    const gap = gaps[name] ?? 0;
    if (gap && now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;

    switch (name) {
      case 'click':
        this.tone(620, 0.055, 'sine', 0.16);
        break;
      case 'tick':
        this.tone(860, 0.045, 'triangle', 0.18);
        break;
      case 'place':
        this.tone(392, 0.1, 'triangle', 0.34);
        this.tone(587, 0.16, 'triangle', 0.3, 0.07);
        break;
      case 'path':
        this.tone(330 + Math.random() * 55, 0.055, 'triangle', 0.15);
        break;
      case 'sell':
        this.tone(523, 0.09, 'triangle', 0.3);
        this.tone(392, 0.14, 'triangle', 0.25, 0.07);
        break;
      case 'remove':
        this.tone(250, 0.06, 'triangle', 0.14);
        break;
      case 'coin':
        this.tone(1320, 0.06, 'sine', 0.2);
        this.tone(1760, 0.1, 'sine', 0.18, 0.045);
        break;
      case 'nope':
        this.tone(220, 0.11, 'triangle', 0.22);
        this.tone(175, 0.14, 'triangle', 0.18, 0.09);
        break;
      case 'error':
        this.tone(170, 0.18, 'sawtooth', 0.12, 0, 130);
        break;
      case 'goal':
        this.tone(523, 0.12, 'triangle', 0.32);
        this.tone(659, 0.12, 'triangle', 0.32, 0.1);
        this.tone(784, 0.2, 'triangle', 0.32, 0.2);
        break;
      case 'unlock':
        this.tone(587, 0.12, 'triangle', 0.3);
        this.tone(784, 0.12, 'triangle', 0.3, 0.1);
        this.tone(988, 0.24, 'triangle', 0.32, 0.2);
        break;
      case 'ding':
        this.tone(880, 0.25, 'sine', 0.26);
        this.tone(1320, 0.4, 'sine', 0.2, 0.12);
        break;
      case 'fanfare':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.28, i * 0.11));
        this.tone(1319, 0.5, 'sine', 0.26, 0.44);
        break;
      default:
        break;
    }
  }
}
