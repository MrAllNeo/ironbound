import Phaser from 'phaser';
import type { World } from '../core/World';
import { DYES } from '../core/Hazards';
import type { Platform } from '../data';
import { rng } from '../core/math';
import { weaponAtlas } from '../entities/RigRenderer';
import { hazardParts } from './art/hazardArt';
import { buildAtlas } from './art/Atlas';
import { Pen } from './art/Pen';
import { plank } from './art/arenaArt';
import type { Effects } from './Effects';

type Img = Phaser.GameObjects.Image;
const S = 1 / 2.5;
export const hazardAtlas = (s: Phaser.Scene) => buildAtlas(s, 'hazards', 'hazard', hazardParts, 2.5, 1536, 1024);
const STACK: Record<string, string> = { barrel: 'stack', log: 'stacklog', snow: 'stacksnow' };

/** Düzeneklerin, yuvarlanan şeylerin, yerdeki ateş ve boyanın görüntüsü. Oyun kuralı içermez, yalnız dünyaya bakar. */
export class HazardView {
  private items: { body: Img; rope?: Img; extra?: Img }[] = []; private rollers: Img[] = []; private pads: Img[] = []; private rot: { img: Img; id: string; y: number; key: string }[] = []; private fireT = 0; private clock = 0;
  constructor(private scene: Phaser.Scene, private w: World, private fx: Effects, quality: number) {
    hazardAtlas(scene); const a = w.arena, add = (f: string, d: number) => scene.add.image(0, 0, 'hazards', f).setScale(S).setDepth(d);
    for (const h of w.hazards) {
      const d = h.def;
      if (d.t === 'drop') { weaponAtlas(scene); const rope = scene.add.image(d.x, d.from!, 'weapons', 'px').setOrigin(0, 0.5).setRotation(Math.PI / 2).setTint(d.look === 'ice' ? 0xbfe0ee : ['gate', 'ladle', 'lamp', 'chandelier'].includes(d.look!) ? 0x4a4648 : 0x8a7448).setDepth(7.4); this.items.push({ body: add(d.look!, 7.5), rope }); }
      else if (d.t === 'logs') { const b = add(STACK[d.look!], 7.5); if (d.dir! < 0) b.setFlipX(true); this.items.push({ body: b }); }
      else if (d.t === 'vat') this.items.push({ body: add('vat', 7.5), extra: add('vattop', 7.6).setTint(DYES[h.i % DYES.length]) });
      else this.items.push({ body: add(d.t === 'vent' ? 'vent' : 'brz', 7.5) });
      this.items[this.items.length - 1].body.setPosition(d.x, d.y);
    }
    // Çürük kalaslar kendi dokusunda durur: çökünce kaybolur, onarılınca geri gelir.
    for (const r of w.rot) {
      const q = a.platforms.find((p) => p.id === r.id)! as Platform, key = `rot-${a.id}-${q.id}`, res = 1.4 * quality, m = 70, H = 170; if (scene.textures.exists(key)) scene.textures.remove(key);
      const t = scene.textures.createCanvas(key, Math.ceil((q.w + m * 2) * res), Math.ceil(H * res))!, c = t.getContext(); c.scale(res, res); c.translate(-(q.x - m), -(Math.min(q.y, q.y2 ?? q.y) - 60)); plank(new Pen(c), a, q, rng(11)); t.refresh();
      const y = Math.min(q.y, q.y2 ?? q.y) - 60; this.rot.push({ img: scene.add.image(q.x - m, y, key).setOrigin(0, 0).setScale(1 / res).setDepth(6.5), id: r.id, y, key });
    }
  }
  update(dt: number) {
    this.clock += dt; const w = this.w, T = this.clock; this.fireT -= dt; const flame = this.fireT <= 0; if (flame) this.fireT = 0.045;
    w.hazards.forEach((h, i) => {
      const it = this.items[i], d = h.def, b = it.body, ready = h.state === 'ready';
      if (d.t === 'drop') { const sway = ready ? Math.sin(T * 1.3 + i) * 0.03 : 0, grow = ready ? Math.min(1, h.t * 1.6) : 1; b.setVisible(h.state !== 'gone').setPosition(d.x, h.y).setRotation(sway).setAlpha(grow); it.rope!.setVisible(h.state !== 'gone' || h.t < 0).setDisplaySize(Math.max(1, (ready ? d.y : d.y) - d.from! - 4), d.look === 'ice' ? 0.01 : 3.4).setAlpha(ready ? grow : Math.max(0, 1 - h.t * 3)); }
      else if (d.t === 'vat') { const f = ready ? 'vat' : 'vatdown'; if (b.frame.name !== f) b.setTexture('hazards', f); it.extra!.setVisible(ready).y = d.y + Math.sin(T * 2 + i) * 0.6; it.extra!.x = d.x; }
      else if (d.t === 'brazier') { const f = ready ? 'brz' : 'brzdown'; if (b.frame.name !== f) b.setTexture('hazards', f); if (ready && flame && Math.random() < 0.6) this.flame(d.x + (Math.random() - 0.5) * 30, d.y - 78, 0.8); }
      else if (d.t === 'logs') b.setVisible(ready).setAlpha(Math.min(1, h.t * 2 + (w.time < 1 ? 1 : 0)));
      else if (flame) { if (h.heat === 'smoke') this.fx.spawn('puff', d.x + (Math.random() - 0.5) * 60, d.y - 6, { tint: 0x6a5a55, vy: -70, life: 0.7, s0: 0.5, s1: 1.6, a: 0.6, depth: 8 }); else if (h.heat === 'fire') for (let k = 0; k < 3; k++) this.flame(d.x + (Math.random() - 0.5) * (d.w ?? 90) * 0.8, d.y - Math.random() * 120, 1.5); }
    });
    w.rollers.forEach((r, i) => { const m = (this.rollers[i] ??= this.scene.add.image(0, 0, 'hazards', 'rlog').setScale(S).setDepth(10.8)); const f = 'r' + r.look; if (m.frame.name !== f) m.setTexture('hazards', f); m.setVisible(r.wait <= 0).setPosition(r.x, r.y).setRotation(r.a); if (flame && r.wait <= 0 && Math.random() < 0.5) this.fx.dust(r.x - r.dir * 14, r.y + 22, 1, 0.8); });
    for (let i = w.rollers.length; i < this.rollers.length; i++) this.rollers[i].setVisible(false);
    let n = 0;
    for (const z of w.zones) {
      if (z.kind === 'fire') { if (flame) for (let k = 0; k < z.w / 60; k++) this.flame(z.x + (Math.random() - 0.5) * z.w * 0.9, z.y - 4, 1.05 * Math.min(1, (z.life - z.t) * 2)); continue; }
      if (!Number.isFinite(z.life)) continue; const k = Math.min(1, z.t * 5), out = Math.min(1, (z.life - z.t) * 1.6), tr = w.terrain, pad = (f: string) => { const m = (this.pads[n] ??= this.scene.add.image(0, 0, 'hazards', 'puddle')); n++; if (m.frame.name !== f) m.setTexture('hazards', f); return m.setVisible(true).setTint(z.tint); };
      if (z.kind === 'wave') { pad('wavecrest').setPosition(z.x, z.y + 2).setRotation(0).setAlpha(0.9 * out).setScale(S * 1.1 * k).setFlipX(z.vx < 0).setDepth(11.5); if (flame) this.fx.dust(z.x, z.y, 2, 1.1); continue; }
      // Boya birikintisi zemine uyar: yokuşta kırılır, kalasın kenarından taşmaz.
      const c = Math.max(2, Math.round((z.w * k) / 46)); for (let q = 0; q < c; q++) { const x = z.x + ((q + 0.5) / c - 0.5) * z.w * k, y = tr.floorUnder(x, z.y - 60); if (Math.abs(y - z.y) > 90 || (Math.abs(y - z.y) > 30 && Math.abs(tr.floorUnder(x - 12, z.y - 60) - y) > 16)) continue; const sl = Math.atan((tr.floorUnder(x + 8, y - 24) - tr.floorUnder(x - 8, y - 24)) / 16); pad('puddle').setPosition(x, y + 3).setRotation(Math.abs(sl) < 0.9 ? sl : 0).setFlipX(q % 2 > 0).setDepth(7.8).setAlpha(out).setScale(S * 0.34, S * (q === 0 || q === c - 1 ? 0.6 : 0.95)); }
    }
    for (let i = n; i < this.pads.length; i++) this.pads[i].setVisible(false);
    for (const r of this.rot) { const q = w.rot.find((x) => x.id === r.id); if (!q) continue; const off = w.terrain.list[q.i].off; r.img.setVisible(!off || q.back > 7.3); r.img.y = r.y + (off ? (8 - q.back) ** 2 * 900 : q.cracked ? Math.sin(T * 60) * 1.6 : 0); r.img.setAlpha(off ? Math.max(0, 1 - (8 - q.back) * 1.5) : 1); }
  }
  private flame(x: number, y: number, s: number) { this.fx.spawn('flame', x, y, { vy: -60 - Math.random() * 80, vx: (Math.random() - 0.5) * 30, life: 0.3 + Math.random() * 0.2, s0: 0.8 * s, s1: 0.3 * s, a: 0.95, flat: true, depth: Math.random() < 0.3 ? 11.6 : 8.4 }); if (Math.random() < 0.25) this.fx.spawn('chip', x, y - 20, { tint: 0xffb35a, vy: -120 - Math.random() * 90, vx: (Math.random() - 0.5) * 60, life: 0.7, s0: 0.6, s1: 0.1, a: 0.9, aim: true, depth: 12 }); }
  destroy() { for (const i of this.items) { i.body.destroy(); i.rope?.destroy(); i.extra?.destroy(); } for (const m of [...this.rollers, ...this.pads]) m.destroy(); for (const r of this.rot) { r.img.destroy(); this.scene.textures.remove(r.key); } }
}
