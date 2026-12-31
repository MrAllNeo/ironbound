import Phaser from 'phaser';
import { clamp, type Vec } from '../core/math';

type Img = Phaser.GameObjects.Image;
interface Bit { img: Img; on: boolean; vx: number; vy: number; g: number; drag: number; spin: number; age: number; life: number; s0: number; s1: number; a: number; floor: number; aim: boolean }
interface Note { t: Phaser.GameObjects.Text; age: number; on: boolean; big: boolean; vx: number }
interface Opt { tint?: number; vx?: number; vy?: number; g?: number; drag?: number; spin?: number; life?: number; s0?: number; s1?: number; a?: number; add?: boolean; aim?: boolean; floor?: number; depth?: number; flat?: boolean }

/** Parçacık ve hasar yazısı havuzu. Maç sırasında yeni nesne yaratılmaz. */
export class Effects {
  private bits: Bit[] = []; private next = 0; private notes: Note[] = []; private noteI = 0;
  private trails: Phaser.GameObjects.Graphics; private leafT = 0;
  showNumbers = true;
  /** Grafik ayarı değişince havuz yeniden boyutlanır. */
  resize(scene: Phaser.Scene, n: number) {
    while (this.bits.length > n) this.bits.pop()!.img.destroy(); this.next = 0;
    while (this.bits.length < n) this.bits.push({ img: scene.add.image(0, 0, 'scenery', 'chip').setVisible(false).setDepth(15), on: false, vx: 0, vy: 0, g: 0, drag: 0, spin: 0, age: 0, life: 1, s0: 1, s1: 1, a: 1, floor: 0, aim: false });
  }
  clear() { for (const b of this.bits) { b.on = false; b.img.setVisible(false); } for (const n of this.notes) { n.on = false; n.t.setVisible(false); } }
  constructor(scene: Phaser.Scene, n: number) {
    this.resize(scene, n);
    for (let i = 0; i < 14; i++) this.notes.push({ t: scene.add.text(0, 0, '', { fontFamily: 'Grenze', fontStyle: '600', fontSize: '60px', color: '#fff', stroke: '#231914', strokeThickness: 11 }).setOrigin(0.5).setDepth(22).setVisible(false), age: 0, on: false, big: false, vx: 0 });
    this.trails = scene.add.graphics().setDepth(12);
  }
  spawn(frame: string, x: number, y: number, o: Opt = {}) {
    const b = this.bits[this.next]; this.next = (this.next + 1) % this.bits.length;
    b.on = true; b.age = 0; b.vx = o.vx ?? 0; b.vy = o.vy ?? 0; b.g = o.g ?? 0; b.drag = o.drag ?? 0; b.spin = o.spin ?? 0; b.life = o.life ?? 0.4; b.s0 = o.s0 ?? 1; b.s1 = o.s1 ?? 0; b.a = o.a ?? 1; b.floor = o.floor ?? 1e4; b.aim = o.aim ?? false;
    b.img.setTexture('scenery', frame).setPosition(x, y).setVisible(true).setTint(o.tint ?? 0xffffff).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setRotation(b.aim ? Math.atan2(b.vy, b.vx) : o.flat ? 0 : Math.random() * 6).setScale(b.s0 / 2).setAlpha(b.a).setDepth(o.depth ?? 15);
  }
  sparks(x: number, y: number, dir: number, n: number, metal: boolean) {
    this.spawn('burst', x, y, { tint: 0xfff3cf, life: 0.09, s0: metal ? 0.9 : 0.6, s1: 1.3 });
    for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 2.4 + (dir > 0 ? 0 : Math.PI), v = 160 + Math.random() * 420; this.spawn('chip', x, y, { tint: metal ? (i % 3 ? 0xffd27a : 0xfff4d8) : i % 2 ? 0x9a6b42 : 0xd9b27c, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 1100, life: 0.22 + Math.random() * 0.24, s0: 0.9, s1: 0.2, aim: true }); }
  }
  impact(x: number, y: number, dir: number, heavy: boolean) {
    this.spawn('burst', x, y, { tint: 0xfff6e2, life: 0.1, s0: heavy ? 1.3 : 0.8, s1: heavy ? 1.8 : 1.1 });
    for (let i = 0; i < (heavy ? 11 : 6); i++) { const a = (Math.random() - 0.5) * 1.5, v = 130 + Math.random() * (heavy ? 420 : 260); this.spawn('chip', x, y, { tint: i % 3 ? 0x9c3127 : 0xe9d9b4, vx: Math.cos(a) * v * dir, vy: Math.sin(a) * v - 110, g: 1300, life: 0.3 + Math.random() * 0.2, s0: 1, s1: 0.3, aim: true }); }
  }
  dust(x: number, y: number, n: number, power = 1) { for (let i = 0; i < n; i++) this.spawn('puff', x + (Math.random() - 0.5) * 26, y - 4, { tint: 0xcdb083, vx: (Math.random() - 0.5) * 150 * power, vy: -Math.random() * 46 * power, drag: 3, life: 0.4 + Math.random() * 0.25, s0: 0.5, s1: 1.4 * power, a: 0.55, depth: 8 }); }
  note(text: string, x: number, y: number, col: string, big: boolean) {
    if (!this.showNumbers) return;
    const n = this.notes[this.noteI]; this.noteI = (this.noteI + 1) % this.notes.length;
    n.on = true; n.age = 0; n.big = big; n.vx = (Math.random() - 0.5) * 40; n.t.setText(text).setColor(col).setPosition(x, y).setVisible(true).setAlpha(1);
  }
  /** Işınlanma: yerde rün halkası, yukarı süzülen soluk ışık. */
  teleport(x: number, y: number, tint: number, out: boolean) {
    this.spawn('ring', x, y - 2, { tint, life: out ? 0.5 : 0.75, s0: out ? 0.5 : 1.15, s1: out ? 1.2 : 0.7, a: 0.95, flat: true, depth: 9.5 }); this.spawn('beam', x, y - 98, { tint, life: 0.42, s0: 1, s1: 1.1, a: 0.55, flat: true, depth: 9.6 });
    for (let i = 0; i < 12; i++) this.spawn('chip', x + (Math.random() - 0.5) * 60, y - Math.random() * 130, { tint, vy: -70 - Math.random() * 90, life: 0.45 + Math.random() * 0.35, s0: 0.7, s1: 0.1, a: 0.85, aim: true });
  }
  /** Kırılan şeyden saçılan parçalar. */
  debris(x: number, y: number, tint: number, n: number, w = 60) { for (let i = 0; i < n; i++) this.spawn('leaf', x + (Math.random() - 0.5) * w, y, { tint, vx: (Math.random() - 0.5) * 420, vy: -120 - Math.random() * 320, g: 1300, spin: (Math.random() - 0.5) * 24, life: 0.7 + Math.random() * 0.4, s0: 1.7, s1: 1, a: 1 }); }
  burst(x: number, y: number, tint: number, n: number) { for (let i = 0; i < n; i++) this.spawn('puff', x, y, { tint, vx: (Math.random() - 0.5) * 380, vy: -80 - Math.random() * 240, g: 900, life: 0.5, s0: 0.5, s1: 0.2, a: 0.95 }); }
  /** Yerden iki yana yayılan sarsıntı. */
  shock(x: number, y: number, r: number) { this.spawn('ring', x, y - 2, { tint: 0xffe6bf, life: 0.4, s0: 0.5, s1: r / 24, a: 0.95, flat: true, depth: 9.5 }); for (let i = 0; i < 16; i++) { const d = i % 2 ? 1 : -1; this.spawn('puff', x + d * Math.random() * r * 0.4, y - 5, { tint: 0xcdb083, vx: d * (120 + Math.random() * r * 1.5), vy: -Math.random() * 110, drag: 2.6, life: 0.55 + Math.random() * 0.25, s0: 0.7, s1: 2, a: 0.6, depth: 8 }); } }
  aura(x: number, y: number, tint: number) { this.spawn('chip', x + (Math.random() - 0.5) * 46, y - 20 - Math.random() * 140, { tint, vy: -60 - Math.random() * 40, life: 0.5, s0: 0.6, s1: 0.1, a: 0.9, aim: true }); }
  /** Mekânın havası: yaprak, kar, kıvılcım, ateş böceği... */
  weather(kind: string, x: number, vw: number, y: number, vh: number, dt: number) {
    this.leafT -= dt; const R = Math.random, top = y - vh / 2 - 20, X = x + (R() - 0.5) * vw * 1.2;
    if (this.leafT <= 0) switch (kind) {
      case 'snow': this.leafT = 0.05; this.spawn('puff', X, top, { tint: 0xffffff, vx: -30 - R() * 40, vy: 70 + R() * 70, life: 7, s0: 0.14 + R() * 0.2, s1: 0.2, a: 0.95, depth: R() < 0.4 ? 19 : 7 }); break;
      case 'embers': this.leafT = 0.09; this.spawn('chip', X, y + vh / 2, { tint: R() < 0.5 ? 0xffa44a : 0xff7a3a, vx: (R() - 0.5) * 60, vy: -60 - R() * 90, life: 4, s0: 0.6, s1: 0.1, a: 0.9, depth: R() < 0.3 ? 19 : 7, aim: true }); break;
      case 'fireflies': this.leafT = 0.3; this.spawn('puff', X, -30 - R() * 220, { tint: 0xe8f08a, vx: (R() - 0.5) * 40, vy: (R() - 0.5) * 30, life: 2.6, s0: 0.26, s1: 0.1, a: 0.9, depth: 7 }); break;
      case 'motes': this.leafT = 0.18; this.spawn('puff', X, y + (R() - 0.5) * vh, { tint: 0xfff0c0, vx: 8 + R() * 14, vy: -4 - R() * 10, life: 4, s0: 0.16, s1: 0.1, a: 0.6, depth: R() < 0.3 ? 19 : 7 }); break;
      case 'wind': this.leafT = 0.5; this.spawn('chip', x - vw * 0.6, y + (R() - 0.7) * vh, { tint: 0xffffff, vx: 700 + R() * 300, life: 2, s0: 2.4, s1: 2.4, a: 0.22, depth: 7, aim: true }); break;
      default: this.leafT = 0.9 + R(); this.spawn('leaf', X, top, { tint: kind === 'pennant' ? [0xa63a31, 0xe2d4ae, 0x3b6592][Math.floor(R() * 3)] : [0xb98a3c, 0x8a9150, 0xa8623a][Math.floor(R() * 3)], vx: -36 - R() * 40, vy: 38 + R() * 26, spin: 1.4, life: 9, s0: 1, s1: 1, a: 0.9, depth: 7 });
    }
  }
  /** Silahın geçtiği yayı ince, soluk bir iz olarak çizer. */
  trail(clear: boolean, pts: Vec[], tint: number, a: number) {
    if (clear) this.trails.clear();
    for (let i = 2; i + 1 < pts.length; i += 2) { const k = i / pts.length; this.trails.fillStyle(tint, a * k * k); this.trails.fillPoints([pts[i - 2], pts[i - 1], pts[i + 1], pts[i]] as Phaser.Math.Vector2[], true); }
  }
  update(dt: number) {
    for (const b of this.bits) {
      if (!b.on) continue; b.age += dt; const t = b.age / b.life, i = b.img;
      if (t >= 1) { b.on = false; i.setVisible(false); continue; }
      const d = Math.exp(-b.drag * dt); b.vx *= d; b.vy = b.vy * d + b.g * dt; i.x += b.vx * dt; i.y += b.vy * dt;
      if (i.y > b.floor) { i.y = b.floor; b.vy *= -0.3; }
      i.rotation = b.aim ? Math.atan2(b.vy, b.vx) : i.rotation + b.spin * dt; i.setScale((b.s0 + (b.s1 - b.s0) * t) / 2).setAlpha(b.a * (1 - t * t));
    }
    for (const n of this.notes) {
      if (!n.on) continue; n.age += dt; const life = n.big ? 1 : 0.7;
      if (n.age > life) { n.on = false; n.t.setVisible(false); continue; }
      const pop = 1 + 0.5 * Math.exp(-n.age * 16); n.t.y -= dt * 74 * Math.exp(-n.age * 2.4); n.t.x += n.vx * dt; n.t.setScale((n.big ? 0.56 : 0.4) * pop).setAlpha(clamp((life - n.age) * 5, 0, 1));
    }
  }
}
