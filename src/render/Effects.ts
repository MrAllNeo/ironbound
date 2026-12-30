import Phaser from 'phaser';
import { clamp, type Vec } from '../core/math';

type Img = Phaser.GameObjects.Image;
interface Bit { img: Img; on: boolean; vx: number; vy: number; g: number; drag: number; spin: number; age: number; life: number; s0: number; s1: number; a: number; floor: number; aim: boolean }
interface Note { t: Phaser.GameObjects.Text; age: number; on: boolean; big: boolean; vx: number }
interface Opt { tint?: number; vx?: number; vy?: number; g?: number; drag?: number; spin?: number; life?: number; s0?: number; s1?: number; a?: number; add?: boolean; aim?: boolean; floor?: number; depth?: number }

/** Parçacık ve hasar yazısı havuzu. Maç sırasında yeni nesne yaratılmaz. */
export class Effects {
  private bits: Bit[] = []; private next = 0; private notes: Note[] = []; private noteI = 0;
  private trails: Phaser.GameObjects.Graphics; private puffT = 0; private leafT = 0;
  showNumbers = true;
  constructor(scene: Phaser.Scene, n: number) {
    for (let i = 0; i < n; i++) this.bits.push({ img: scene.add.image(0, 0, 'scenery', 'chip').setVisible(false).setDepth(15), on: false, vx: 0, vy: 0, g: 0, drag: 0, spin: 0, age: 0, life: 1, s0: 1, s1: 1, a: 1, floor: 0, aim: false });
    for (let i = 0; i < 14; i++) this.notes.push({ t: scene.add.text(0, 0, '', { fontFamily: 'Grenze', fontStyle: '600', fontSize: '60px', color: '#fff', stroke: '#231914', strokeThickness: 11 }).setOrigin(0.5).setDepth(22).setVisible(false), age: 0, on: false, big: false, vx: 0 });
    this.trails = scene.add.graphics().setDepth(12);
  }
  spawn(frame: string, x: number, y: number, o: Opt = {}) {
    const b = this.bits[this.next]; this.next = (this.next + 1) % this.bits.length;
    b.on = true; b.age = 0; b.vx = o.vx ?? 0; b.vy = o.vy ?? 0; b.g = o.g ?? 0; b.drag = o.drag ?? 0; b.spin = o.spin ?? 0; b.life = o.life ?? 0.4; b.s0 = o.s0 ?? 1; b.s1 = o.s1 ?? 0; b.a = o.a ?? 1; b.floor = o.floor ?? 1e4; b.aim = o.aim ?? false;
    b.img.setTexture('scenery', frame).setPosition(x, y).setVisible(true).setTint(o.tint ?? 0xffffff).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setRotation(b.aim ? Math.atan2(b.vy, b.vx) : Math.random() * 6).setScale(b.s0 / 2).setAlpha(b.a).setDepth(o.depth ?? 15);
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
  rune(x: number, y: number) { for (let i = 0; i < 14; i++) this.spawn('puff', x + (Math.random() - 0.5) * 50, y - Math.random() * 170, { tint: 0xf4ead0, vy: -60 - Math.random() * 60, life: 0.5 + Math.random() * 0.3, s0: 0.6, s1: 0.1, a: 0.7 }); }
  note(text: string, x: number, y: number, col: string, big: boolean) {
    if (!this.showNumbers) return;
    const n = this.notes[this.noteI]; this.noteI = (this.noteI + 1) % this.notes.length;
    n.on = true; n.age = 0; n.big = big; n.vx = (Math.random() - 0.5) * 40; n.t.setText(text).setColor(col).setPosition(x, y).setVisible(true).setAlpha(1);
  }
  ambient(x: number, vw: number, top: number, forge: number, dt: number) {
    this.leafT -= dt; this.puffT -= dt;
    if (this.leafT <= 0) { this.leafT = 0.9 + Math.random(); this.spawn('leaf', x + (Math.random() - 0.3) * vw, top, { tint: [0xb98a3c, 0x8a9150, 0xa8623a][Math.floor(Math.random() * 3)], vx: -36 - Math.random() * 40, vy: 38 + Math.random() * 26, spin: 1.4, life: 9, s0: 1, s1: 1, a: 0.9, depth: 7 }); }
    if (this.puffT <= 0) { this.puffT = 0.26; this.spawn('puff', forge, -388, { tint: 0x8d857c, vx: -14 - Math.random() * 14, vy: -40, life: 3.4, s0: 1, s1: 4.4, a: 0.3, depth: 5 }); if (Math.random() < 0.6) this.spawn('chip', forge + (Math.random() - 0.5) * 44, -74, { tint: 0xffa44a, vx: (Math.random() - 0.5) * 34, vy: -70 - Math.random() * 60, life: 0.7, s0: 0.45, s1: 0.1, depth: 7.5, aim: true }); }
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
