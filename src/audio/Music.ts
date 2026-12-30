/**
 * Dosyasız müzik: ud benzeri tel, davul, bas ve hafif synth katmanı anlık çalınır.
 * Her parça kısa bir motif + akor yürüyüşü; döngü boyunca katmanlar girip çıkar ki bıktırmasın.
 */
interface Song { bpm: number; root: number; scale: number[]; chords: number[]; lead: (number | null)[]; drive: number; synth: number; drum: string; bass: string }
const DOR = [0, 2, 3, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 4, 5, 7, 8, 10], MIX = [0, 2, 4, 5, 7, 9, 10], _ = null;
const SONGS: Song[] = [
  { bpm: 104, root: 50, scale: DOR, chords: [0, 0, 6, 0, 3, 3, 6, 0], lead: [0, _, 2, 4, 3, _, 2, _, 1, _, 2, 3, 2, _, 0, _], drive: 0.55, synth: 0.3, drum: 'x..x..x.x..x.x..', bass: 'x...x...x...x.x.' },
  { bpm: 116, root: 48, scale: MIX, chords: [0, 3, 0, 4, 0, 3, 6, 4], lead: [4, _, 5, 4, 2, _, 0, 2, 4, _, 2, 1, 0, _, _, _], drive: 0.6, synth: 0.35, drum: 'x.x.x..xx.x.x.xx', bass: 'x..x..x.x..x..x.' },
  { bpm: 126, root: 52, scale: DOR, chords: [0, 0, 3, 4, 0, 0, 6, 4], lead: [0, 2, 4, _, 4, 5, 4, 2, 3, _, 5, 3, 2, 1, 0, _], drive: 0.8, synth: 0.5, drum: 'x..xx.x.x..xx.xx', bass: 'x.xxx.x.x.xxx.x.' },
  { bpm: 98, root: 47, scale: AEO, chords: [0, 5, 3, 4, 0, 5, 6, 0], lead: [7, _, 6, _, 4, _, 5, 4, 2, _, _, 1, 2, _, 0, _], drive: 0.45, synth: 0.55, drum: 'x.......x..x....', bass: 'x.....x.x.......' },
  { bpm: 132, root: 45, scale: AEO, chords: [0, 0, 5, 6, 0, 0, 3, 4], lead: [0, _, 0, 2, _, 3, 2, _, 4, _, 3, 2, _, 0, 1, _], drive: 0.9, synth: 0.7, drum: 'x.xxx.xxx.xxx.xx', bass: 'xxx.xxx.xxx.xx.x' },
  { bpm: 112, root: 50, scale: PHR, chords: [0, 1, 0, 6, 0, 1, 3, 1], lead: [4, _, 5, 4, 3, 2, 1, _, 2, 3, 1, _, 0, _, 1, 0], drive: 0.6, synth: 0.6, drum: 'x..x..x...x.x...', bass: 'x..x....x..x..x.' },
  { bpm: 144, root: 45, scale: PHR, chords: [0, 0, 1, 0, 3, 3, 1, 0], lead: [0, 1, 2, _, 4, _, 2, 1, 0, _, 4, 5, 4, 2, 1, 2], drive: 1, synth: 0.85, drum: 'x.xxx.x.x.xxx.xx', bass: 'x.xxx.xxx.xxx.xx' },
  { bpm: 84, root: 50, scale: DOR, chords: [0, 3, 6, 0, 5, 3, 4, 0], lead: [4, _, _, 2, 3, _, 4, _, 7, _, 6, 4, 5, _, 4, _], drive: 0.15, synth: 0.3, drum: '........x.......', bass: 'x.......x.......' },
];
export class Music {
  private out: GainNode | null = null; private noise: AudioBuffer | null = null; private song = -1; private step = 0; private at = 0; private timer = 0; private vol = 0.5; private duck = 1;
  constructor(private ctx: () => AudioContext | null) {}
  setVolume(v: number) { this.vol = v; this.gain(); if (v > 0 && this.song >= 0 && !this.timer) this.begin(); }
  /** Duraklatınca müzik kısılır. */
  setDuck(on: boolean) { this.duck = on ? 0.35 : 1; this.gain(); }
  private gain() { const c = this.ctx(); if (c && this.out) this.out.gain.setTargetAtTime(this.vol * 0.42 * this.duck, c.currentTime, 0.12); }
  play(i: number) { if (i === this.song && this.timer) return; this.song = i; this.step = 0; this.begin(); }
  stop() { clearInterval(this.timer); this.timer = 0; }
  private begin() {
    const c = this.ctx(); this.stop(); if (!c || this.vol <= 0 || this.song < 0) return;
    if (!this.out) { this.out = c.createGain(); this.out.gain.value = 0; const f = c.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 5200; f.gain.value = -5; this.out.connect(f).connect(c.destination); this.noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate); const d = this.noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; }
    this.gain(); this.at = c.currentTime + 0.08; this.timer = window.setInterval(() => this.fill(), 60);
  }
  private fill() { const c = this.ctx(); if (!c || c.state !== 'running') return; if (this.at < c.currentTime - 0.3) this.at = c.currentTime + 0.05; while (this.at < c.currentTime + 0.24) { this.tick(this.at); this.at += 60 / SONGS[this.song].bpm / 4; this.step++; } }
  private hz(deg: number, oct = 0) { const s = SONGS[this.song], n = s.scale.length, o = Math.floor(deg / n); return 440 * Math.pow(2, (s.root + s.scale[((deg % n) + n) % n] + 12 * (o + oct) - 69) / 12); }
  private tick(t: number) {
    const s = SONGS[this.song], i = this.step % 16, bar = Math.floor(this.step / 16), ch = s.chords[bar % s.chords.length], part = Math.floor(bar / 8) % 4;
    // 4 bölüm: tel + bas, + davul, + synth, sakin ara
    const drums = part !== 0 || bar > 7 || s.drive > 0.7, synth = part === 2 || s.synth > 0.6, lead = part !== 3;
    if (s.bass[i] === 'x') this.bass(t, this.hz(ch, -1), 0.5);
    if (drums && s.drum[i] === 'x') this.kick(t, i % 8 === 0 ? 0.9 : 0.55); if (drums && s.drive > 0.4 && i % 8 === 4) this.snare(t, 0.4 * s.drive); if (drums && s.drive > 0.5 && i % 2 === 0) this.hat(t, i % 4 === 2 ? 0.13 : 0.07);
    const arp = [0, 2, 4, 7, 4, 2, 4, 2]; if (i % 2 === 0) this.pluck(t, this.hz(ch + arp[i / 2], 0), 0.2, 0.7);
    const n = s.lead[(i + (bar % 2 ? 0 : 0)) % 16]; if (lead && n !== null && (bar % 4 !== 3 || i < 12)) { const d = bar % 4 === 2 ? n + 2 : n; this.pluck(t, this.hz(ch + d, 1), 0.34, 1.1); if (synth && i % 2 === 0) this.saw(t, this.hz(ch + d, 1), 0.07 * s.synth, 0.22); }
    if (i === 0) { this.pad(t, [this.hz(ch, 0), this.hz(ch + 2, 0), this.hz(ch + 4, 0)], 0.05 + s.synth * 0.05, (60 / s.bpm) * 4); if (synth && s.drive > 0.6) for (let k = 0; k < 8; k++) this.saw(t + (k * 60) / s.bpm / 2, this.hz(ch, -1), 0.09 * s.synth, 0.13); }
  }
  private env(t: number, v: number, a: number, d: number) { const g = this.ctx()!.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(this.out!); return g; }
  private osc(type: OscillatorType, f: number, t: number, len: number, to: AudioNode, det = 0) { const o = this.ctx()!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(t + len); return o; }
  private pluck(t: number, f: number, v: number, d: number) { const c = this.ctx()!, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4; lp.frequency.setValueAtTime(Math.min(7000, f * 9), t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + d * 0.6); lp.connect(this.env(t, v, 0.003, d)); this.osc('triangle', f, t, d + 0.05, lp); this.osc('sawtooth', f, t, d * 0.5, lp, 5); }
  private bass(t: number, f: number, v: number) { const lp = this.ctx()!.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(this.env(t, v, 0.008, 0.3)); this.osc('sawtooth', f, t, 0.4, lp); this.osc('sine', f, t, 0.4, lp); }
  private saw(t: number, f: number, v: number, d: number) { const lp = this.ctx()!.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2100; lp.connect(this.env(t, v, 0.01, d)); this.osc('sawtooth', f, t, d + 0.05, lp, -7); this.osc('sawtooth', f, t, d + 0.05, lp, 7); }
  private pad(t: number, fs: number[], v: number, d: number) { const lp = this.ctx()!.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(this.env(t, v, d * 0.3, d * 0.8)); for (const f of fs) this.osc('sawtooth', f, t, d * 1.15, lp, 4); }
  private kick(t: number, v: number) { const g = this.env(t, v, 0.002, 0.2), o = this.osc('sine', 128, t, 0.26, g); o.frequency.exponentialRampToValueAtTime(44, t + 0.12); }
  private burst(t: number, v: number, d: number, type: BiquadFilterType, f: number) { const c = this.ctx()!, s = c.createBufferSource(), q = c.createBiquadFilter(); s.buffer = this.noise; q.type = type; q.frequency.value = f; s.connect(q).connect(this.env(t, v, 0.001, d)); s.start(t, Math.random() * 0.2); s.stop(t + d + 0.02); }
  private snare(t: number, v: number) { this.burst(t, v, 0.13, 'bandpass', 1800); this.osc('triangle', 190, t, 0.1, this.env(t, v * 0.6, 0.002, 0.08)); }
  private hat(t: number, v: number) { this.burst(t, v, 0.04, 'highpass', 6500); }
}
