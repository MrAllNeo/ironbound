import Phaser from 'phaser';
import type { Arena } from '../data';
import { rng } from '../core/math';
import { Pen } from './art/Pen';
import { CHIPS, CLOUD, CROWD, SKY, arenaLayers, type Layer } from './art/arenaArt';
import { buildAtlas, manifest } from './art/Atlas';

type Img = Phaser.GameObjects.Image;
const DEPTH: Record<string, number> = { far: 1, town: 2, wall: 3, fence: 4, yard: 6, front: 20 };
/** Paralaks arena: katmanlar kameraya göre farklı hızda kayar. */
export class ArenaView {
  private layers: { l: Layer; img: Img }[] = []; private sky: Img; private clouds: Img[] = []; private flames: Img[] = []; private glow: Img;
  private crowd: { img: Img; x: number; p: number; s: number }[] = []; excite = 0;
  private forge: number;
  static list(a: Arena) { return arenaLayers(a, 1500); }

  constructor(scene: Phaser.Scene, arena: Arena, quality: number) {
    const g = scene.textures.createCanvas('sky', 16, 512)!, c = g.getContext(), k = c.createLinearGradient(0, 0, 0, 512);
    k.addColorStop(0, SKY.top); k.addColorStop(0.55, SKY.mid); k.addColorStop(1, SKY.low); c.fillStyle = k; c.fillRect(0, 0, 16, 512); g.refresh();
    this.sky = scene.add.image(0, 0, 'sky').setDepth(0);
    const parts: Record<string, { box: [number, number, number, number]; draw: (p: Pen) => void }> = { cloud: CLOUD, ...CHIPS };
    CROWD.forEach((q, i) => (parts[`man${i}`] = q));
    buildAtlas(scene, 'scenery', 'scenery', parts, 2);
    for (const l of ArenaView.list(arena)) {
      const key = `arena-${arena.id}-${l.key}`, res = Math.min(l.res * quality, 4096 / l.w), t = scene.textures.createCanvas(key, Math.ceil(l.w * res), Math.ceil(l.h * res))!, q = t.getContext();
      const own = manifest.images.get(`arena/${arena.id}/${l.key}`);
      if (own) q.drawImage(own, 0, 0, t.width, t.height); else { q.scale(res, res); q.translate(-l.x, -l.y); l.draw(new Pen(q)); }
      t.refresh(); this.layers.push({ l, img: scene.add.image(0, 0, key).setOrigin(0, 0).setScale(1 / res).setDepth(DEPTH[l.key]) });
    }
    for (let i = 0; i < 5; i++) this.clouds.push(scene.add.image(0, 0, 'scenery', 'cloud').setDepth(0.5).setAlpha(0.8).setScale((0.7 + (i % 3) * 0.35) / 1.4));
    const r = rng(6), f = this.layers.find((q) => q.l.key === 'fence')!.l;
    for (let x = f.x + 40; x < f.x + f.w; x += 44 + r() * 60) { const i = Math.floor(r() * CROWD.length); this.crowd.push({ img: scene.add.image(0, 0, 'scenery', `man${i}`).setScale(0.5 * (0.94 + r() * 0.12)).setDepth(3.5).setFlipX(r() < 0.5), x, p: r() * 6, s: 0.8 + r() * 0.5 }); }
    const roof = arena.platforms.find((p) => p.look === 'roof'); this.forge = roof ? roof.x + 96 : -999;
    this.glow = scene.add.image(this.forge, -84, 'scenery', 'puff').setTint(0xff8a3c).setBlendMode(Phaser.BlendModes.ADD).setDepth(7);
    for (let i = 0; i < 4; i++) this.flames.push(scene.add.image(this.forge - 20 + i * 13, -66, 'scenery', 'flame').setDepth(7));
  }
  /** cx, cy: kamera merkezi (dünya birimi). */
  update(cx: number, cy: number, vw: number, vh: number, base: number, time: number, dt: number) {
    this.sky.setPosition(cx, cy).setDisplaySize(vw + 40, vh + 40);
    const lift = cy - base; // kamera yükseldikçe uzak katmanlar az kayar
    const at = (l: Layer) => ({ x: cx * (1 - l.f), y: lift * (1 - Math.min(1, l.f * 1.25)) });
    let fence = { x: 0, y: 0 };
    for (const { l, img } of this.layers) { const o = l.f === 1 ? { x: 0, y: 0 } : l.f > 1 ? { x: cx * (1 - l.f), y: 0 } : at(l); img.setPosition(l.x + o.x, l.y + o.y); if (l.key === 'fence') fence = o; }
    this.clouds.forEach((c, i) => { const w = vw + 420, u = (((i * 0.23 * w + time * (5 + i * 1.6) - cx * 0.05) % w) + w) % w; c.setPosition(cx - vw / 2 - 210 + u, cy - vh * 0.4 + (i % 3) * 46 + lift * -0.05); });
    this.excite = Math.max(0, this.excite - dt * 0.9);
    for (const m of this.crowd) { const e = this.excite; m.img.setPosition(m.x + fence.x, -58 + fence.y - Math.abs(Math.sin(time * (1.1 + e * 7) * m.s + m.p)) * (1.4 + e * 13)); }
    const fl = 0.8 + Math.sin(time * 11) * 0.09 + Math.sin(time * 23.7) * 0.07;
    this.glow.setScale(5.4 * fl).setAlpha(0.5 * fl);
    this.flames.forEach((f, i) => { const s = 0.5 * (0.72 + 0.3 * Math.sin(time * (9 + i * 2.3) + i * 2)); f.setScale(0.5 * (0.85 + i % 2 * 0.2), s + 0.16).setRotation(Math.sin(time * 6 + i) * 0.1); });
  }
  get forgeX() { return this.forge; }
}
