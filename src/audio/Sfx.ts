/** Dosyasız ses: her efekt Web Audio ile anlık üretilir. */
type Osc = OscillatorType;
export class Sfx {
  private c: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private last = new Map<string, number>();
  private vol = 0.8;
  get context() { return this.c; }
  /** Tarayıcılar sesi ancak bir dokunuştan sonra açar. */
  unlock() {
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()), comp = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = this.vol * 0.7; this.out.connect(comp).connect(c.destination);
      const b = (this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.c = null; }
  }
  setVolume(v: number) { this.vol = v; if (this.c) this.out.gain.value = v * 0.7; }
  sleep(on: boolean) { if (this.c) void (on ? this.c.suspend() : this.c.resume()); }
  private env(v: number, at: number, a: number, d: number) { const c = this.c!, g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + a + d); return g; }
  private pan(x: number) { const p = this.c!.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, x)); p.connect(this.out); return p; }
  private hiss(v: number, a: number, d: number, f0: number, f1: number, q: number, x: number, type: BiquadFilterType = 'bandpass', delay = 0) {
    const c = this.c!, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = this.env(v, t, a, d); s.buffer = this.noise; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); s.connect(f).connect(g).connect(this.pan(x)); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
  }
  private tone(v: number, d: number, f0: number, f1: number, x: number, type: Osc = 'sine', delay = 0) {
    const c = this.c!, t = c.currentTime + delay, o = c.createOscillator(), g = this.env(v, t, 0.003, d); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(g).connect(this.pan(x)); o.start(t); o.stop(t + d + 0.05);
  }
  play(id: string, x = 0, k = 1) {
    if (!this.c || this.vol <= 0) return;
    const now = this.c.currentTime; if (now - (this.last.get(id) ?? -1) < 0.03) return; this.last.set(id, now);
    const r = 0.94 + Math.random() * 0.12;
    switch (id) {
      case 'swing': this.hiss(0.34 * k, 0.05, 0.13, 700 * r, 2600 * r, 1.4, x); break;
      case 'heavySwing': this.hiss(0.5, 0.08, 0.2, 340 * r, 1300 * r, 1.2, x); break;
      case 'hitCloth': this.tone(0.7, 0.13, 170 * r, 52, x); this.hiss(0.5, 0.002, 0.08, 1500 * r, 500, 0.8, x); break;
      case 'hitMetal': this.tone(0.6, 0.12, 190 * r, 60, x); this.hiss(0.4, 0.002, 0.07, 3400 * r, 1400, 1, x); for (const f of [1130, 1810, 2690]) this.tone(0.08, 0.2, f * r, f * r * 0.98, x, 'triangle'); break;
      case 'head': this.tone(0.9, 0.2, 230 * r, 44, x); this.hiss(0.6, 0.002, 0.11, 2600, 600, 0.8, x); this.tone(0.16, 0.32, 1480 * r, 1460 * r, x, 'triangle', 0.02); break;
      case 'clang': this.hiss(0.36, 0.001, 0.05, 5200, 2600, 1, x); for (const [f, d] of [[620, 0.34], [1370, 0.42], [2230, 0.3], [3460, 0.2]]) this.tone(0.13 * k, d, f * r, f * r * 0.985, x, 'triangle'); this.tone(0.4, 0.07, 160, 70, x); break;
      case 'knock': this.tone(0.7, 0.09, 330 * r, 120, x); this.hiss(0.4, 0.001, 0.05, 1300 * r, 500, 1.6, x); this.tone(0.1, 0.2, 980 * r, 940 * r, x, 'triangle'); break;
      case 'miss': this.hiss(0.2, 0.04, 0.12, 2400, 900, 1, x); break;
      case 'draw': for (let i = 0; i < 5; i++) this.hiss(0.07, 0.004, 0.03, (420 + i * 70) * r, 380 + i * 60, 7, x, 'bandpass', i * 0.07 * k); break;
      case 'shot': this.tone(0.5, 0.16, 210 * r, 96, x, 'triangle'); this.hiss(0.34 * k, 0.004, 0.16, 3200 * r, 900, 0.9, x); break;
      case 'thud': this.tone(0.42, 0.08, 260 * r, 90, x); this.hiss(0.2, 0.001, 0.05, 900, 400, 1, x); break;
      case 'throw': this.hiss(0.32, 0.03, 0.15, 900 * r, 2200 * r, 2.4, x); break;
      case 'caught': this.tone(0.4, 0.05, 380, 210, x); this.hiss(0.24, 0.001, 0.05, 1800, 900, 1, x); break;
      case 'empty': this.tone(0.2, 0.06, 190, 140, x, 'square'); break;
      case 'swap': this.hiss(0.2, 0.01, 0.07, 1400 * r, 3000, 1.2, x); this.tone(0.07, 0.16, 1900 * r, 1880, x, 'triangle', 0.04); break;
      case 'step': this.hiss(0.075 * k, 0.002, 0.05, 420 * r, 180, 1, x, 'lowpass'); break;
      case 'land': this.tone(0.34 * k, 0.09, 120, 46, x); this.hiss(0.2 * k, 0.002, 0.08, 700, 220, 0.8, x, 'lowpass'); break;
      case 'fall': this.tone(0.6, 0.18, 110, 38, x, 'sine', 0.35); this.hiss(0.3, 0.004, 0.16, 800, 200, 0.7, x, 'lowpass', 0.35); break;
      case 'cheer': this.hiss(0.16, 0.25, 0.9, 900, 1300, 0.6, 0); this.hiss(0.09, 0.3, 0.7, 1900, 2300, 1.2, 0.2); break;
      case 'horn': for (const [f, d] of [[196, 0], [294, 0.16], [392, 0.32]]) { this.tone(0.2, 0.42, f, f, 0, 'sawtooth', d); this.tone(0.14, 0.42, f * 1.004, f, 0, 'triangle', d); } break;
      case 'armor': this.hiss(0.3, 0.01, 0.12, 2200 * r, 3600, 1.2, x); for (const [f, dl] of [[840, 0], [1320, 0.05], [1980, 0.1]]) this.tone(0.14, 0.2, f * r, f * r * 0.98, x, 'triangle', dl); this.tone(0.4, 0.08, 150, 70, x, 'sine', 0.08); break;
      case 'boost': for (const [f, dl] of [[392, 0], [587, 0.07], [784, 0.14]]) this.tone(0.24, 0.3, f, f * 1.01, x, 'triangle', dl); this.hiss(0.16, 0.12, 0.3, 900, 4200, 1.4, x); break;
      case 'vanish': this.hiss(0.16, 0.08, 0.3, 700, 3600, 1.6, x); this.tone(0.12, 0.34, 420, 1250, x); break;
      case 'teleport': this.hiss(0.2, 0.05, 0.4, 3800, 600, 1.4, x); this.tone(0.16, 0.4, 1250, 330, x); this.tone(0.12, 0.5, 660, 655, x, 'triangle', 0.06); break;
      case 'snap': this.hiss(0.4, 0.002, 0.09, 2600 * r, 900, 1.4, x); this.tone(0.3, 0.1, 420 * r, 160, x, 'triangle'); break;
      case 'crack': for (let i = 0; i < 4; i++) this.hiss(0.3, 0.001, 0.035, (900 + i * 320) * r, 500, 2.4, x, 'bandpass', i * 0.045); break;
      case 'crash': this.tone(0.8, 0.26, 120 * r, 34, x); this.hiss(0.6, 0.002, 0.2, 1500 * r, 300, 0.7, x); for (const [f, dl] of [[540, 0.02], [860, 0.07], [390, 0.12]]) this.tone(0.14, 0.18, f * r, f * r * 0.9, x, 'triangle', dl); break;
      case 'shatter': this.hiss(0.5, 0.001, 0.16, 5200 * r, 2200, 0.9, x); for (const [f, dl] of [[2600, 0], [3400, 0.03], [2100, 0.07], [4100, 0.1]]) this.tone(0.1, 0.16, f * r, f * r * 0.97, x, 'triangle', dl); break;
      case 'splash': this.hiss(0.45, 0.01, 0.26, 1100 * r, 420, 0.8, x); this.tone(0.3, 0.16, 260 * r, 90, x); break;
      case 'fire': this.hiss(0.4, 0.08, 0.6, 700 * r, 260, 0.6, x, 'lowpass'); this.hiss(0.2, 0.04, 0.35, 2400 * r, 1200, 0.8, x); break;
      case 'quake': this.tone(0.95, 0.42, 84 * r, 28, x); this.hiss(0.5, 0.004, 0.36, 420, 90, 0.7, x, 'lowpass'); break;
      case 'omen': this.tone(0.3, 0.3, 196 * r, 262 * r, x, 'sawtooth'); this.tone(0.24, 0.34, 98, 131, x, 'triangle'); break;
      case 'roar': this.tone(0.5, 0.6, 150 * r, 70, x, 'sawtooth'); this.hiss(0.36, 0.05, 0.55, 520 * r, 200, 1.1, x); break;
      case 'coin': for (const [f, dl] of [[1870, 0], [2490, 0.05]]) this.tone(0.14, 0.16, f * r, f * r, x, 'triangle', dl); break;
      case 'win': for (const [f, dl] of [[294, 0], [392, 0.14], [494, 0.28], [587, 0.42], [784, 0.6]]) { this.tone(0.18, 0.5, f, f, 0, 'sawtooth', dl); this.tone(0.2, 0.5, f, f, 0, 'triangle', dl); } this.hiss(0.14, 0.4, 1.2, 900, 1400, 0.6, 0); break;
      case 'lose': for (const [f, dl] of [[330, 0], [294, 0.2], [262, 0.4], [196, 0.64]]) this.tone(0.22, 0.6, f, f * 0.99, 0, 'triangle', dl); break;
      case 'click': this.tone(0.24, 0.045, 520, 300, 0, 'triangle'); break;
    }
  }
}
