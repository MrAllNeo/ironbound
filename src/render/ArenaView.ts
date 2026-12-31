import Phaser from 'phaser';
import { SCALE as S, type Arena } from '../data';
import { Pen, hex } from './art/Pen';
import { CHIPS, CLOUD, arenaLayers, arenaLights, type Layer } from './art/arenaArt';
import { buildAtlas, manifest } from './art/Atlas';

type Img = Phaser.GameObjects.Image;
const DEPTH: Record<string, number> = { far: 1, town: 2, wall: 3, fence: 4, yard: 6, front: 20 };
export const num = (c: string) => { const [r, g, b] = hex(c); return (r << 16) | (g << 8) | b; };

export function sceneryAtlas(scene: Phaser.Scene) {
  const parts: Record<string, { box: [number, number, number, number]; draw: (p: Pen) => void }> = { cloud: CLOUD, ...CHIPS };
  return buildAtlas(scene, 'scenery', 'scenery', parts, 2);
}
/** Paralaks arena: katmanlar kameraya göre farklı hızda kayar. Arena değişince dokular bellekten atılır. */
export class ArenaView {
  private layers: { l: Layer; tiles: { img: Img; x: number; y: number }[] }[] = []; private sky: Img; private clouds: Img[] = []; private fires: { x: number; y: number; s: number; glow: Img; tongues: Img[] }[] = [];
  private grade: Img | null = null; private moon: Img | null = null; private keys: string[] = []; excite = 0;

  constructor(private scene: Phaser.Scene, readonly arena: Arena, quality: number) {
    const T = arena.theme, plan = arena.plan ?? arena, tag = `arena-${arena.id}`; sceneryAtlas(scene);
    const g = scene.textures.createCanvas(`${tag}-sky`, 16, 512)!, c = g.getContext(), k = c.createLinearGradient(0, 0, 0, 512);
    k.addColorStop(0, T.sky[0]); k.addColorStop(0.55, T.sky[1]); k.addColorStop(1, T.sky[2]); c.fillStyle = k; c.fillRect(0, 0, 16, 512); g.refresh(); this.keys.push(`${tag}-sky`);
    this.sky = scene.add.image(0, 0, `${tag}-sky`).setDepth(0);
    if (T.moon) this.moon = scene.add.image(0, 0, 'scenery', 'moon').setDepth(0.4).setScale(0.9);
    for (const l of arenaLayers(plan, 1500)) {
      const key = `${tag}-${l.key}`, res = Math.min(l.res * quality, 8192 / l.w), t = document.createElement('canvas'); t.width = Math.ceil(l.w * res); t.height = Math.ceil(l.h * res); const q = t.getContext('2d')!;
      const own = manifest.images.get(`arena/${arena.id}/${l.key}`);
      if (own) q.drawImage(own, 0, 0, t.width, t.height); else { q.scale(res, res); q.translate(-l.x, -l.y); l.draw(new Pen(q)); }
      this.layers.push({ l, tiles: this.slice(key, t, l, res) });
    }
    if (!['hall', 'rock'].includes(T.wall)) for (let i = 0; i < 5; i++) this.clouds.push(scene.add.image(0, 0, 'scenery', 'cloud').setDepth(0.5).setAlpha(T.moon ? 0.16 : 0.8).setScale((0.7 + (i % 3) * 0.35) / 1.4));
    for (const p of arenaLights(plan)) { const q = { x: p.x * S, y: p.y * S, s: p.s * S }; this.fires.push({ ...q, glow: scene.add.image(q.x, q.y - 18, 'scenery', 'puff').setTint(0xff8a3c).setBlendMode(Phaser.BlendModes.ADD).setDepth(18.5), tongues: Array.from({ length: q.s > 0.6 ? 2 : 1 }, (_, i) => scene.add.image(q.x + (i ? 7 : -5) * (q.s > 0.6 ? 1 : 0), q.y, 'scenery', 'flame').setDepth(7)) }); }
    // Bütün sahneyi (savaşçılar dahil) mekânın ışığına boyar.
    if (T.grade) this.grade = scene.add.image(0, 0, 'weapons', 'px').setTint(num(T.grade[0])).setAlpha(T.grade[1]).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(18);
  }
  /** Büyük katmanı ekran kartının kaldıracağı karolara böler; boş kalan karolar hiç yüklenmez. Karolar bir piksel üst üste biner ve ikinin kuvveti boyda olmaz (öyle dokular kenardan tekrarlanıp ince çizgi bırakır). */
  private slice(key: string, big: HTMLCanvasElement, l: Layer, res: number) {
    const N = 1022, m = 32, mw = Math.ceil(big.width / m), mh = Math.ceil(big.height / m), mini = document.createElement('canvas'); mini.width = mw; mini.height = mh; const g = mini.getContext('2d', { willReadFrequently: true })!; g.drawImage(big, 0, 0, mw, mh); const a = g.getImageData(0, 0, mw, mh).data, out: { img: Img; x: number; y: number }[] = [];
    for (let y = 0; y < big.height; y += N) for (let x = 0; x < big.width; x += N) {
      let full = false; for (let j = Math.floor(y / m); !full && j < Math.min(mh, (y + N) / m); j++) for (let i = Math.floor(x / m); i < Math.min(mw, (x + N) / m); i++) if (a[(j * mw + i) * 4 + 3] > 0) { full = true; break; } if (!full) continue;
      const odd = (n: number) => (n & (n - 1) ? n : n + 1), w = odd(Math.min(N + 1, big.width - x)), h = odd(Math.min(N + 1, big.height - y)), k = `${key}-${x}-${y}`, t = this.scene.textures.createCanvas(k, w, h)!; t.getContext().drawImage(big, x, y, w, h, 0, 0, w, h); t.refresh(); this.keys.push(k);
      out.push({ img: this.scene.add.image(0, 0, k).setOrigin(0, 0).setScale(S / res).setDepth(DEPTH[l.key]), x: (l.x + x / res) * S, y: (l.y + y / res) * S });
    }
    big.width = big.height = 0; return out;
  }
  /** cx, cy: kamera merkezi (dünya birimi). */
  update(cx: number, cy: number, vw: number, vh: number, base: number, time: number, dt: number) {
    this.sky.setPosition(cx, cy).setDisplaySize(vw + 40, vh + 40); this.grade?.setPosition(cx - vw / 2 - 20, cy).setDisplaySize(vw + 60, vh + 60);
    this.moon?.setPosition(cx + vw * 0.24 - cx * 0.02, cy - vh * 0.33);
    const lift = cy - base; // kamera yükseldikçe uzak katmanlar az kayar
    for (const { l, tiles } of this.layers) { const o = l.f === 1 ? { x: 0, y: 0 } : l.f > 1 ? { x: cx * (1 - l.f), y: 0 } : { x: cx * (1 - l.f), y: lift * (1 - Math.min(1, l.f * 1.25)) }; for (const q of tiles) q.img.setPosition(q.x + o.x, q.y + o.y); }
    this.clouds.forEach((c, i) => { const w = vw + 420, u = (((i * 0.23 * w + time * (5 + i * 1.6) - cx * 0.05) % w) + w) % w; c.setPosition(cx - vw / 2 - 210 + u, cy - vh * 0.4 + (i % 3) * 46 + lift * -0.05); });
    this.excite = Math.max(0, this.excite - dt * 0.9);
    this.fires.forEach((f, j) => {
      const fl = 0.8 + Math.sin(time * 11 + j * 2) * 0.09 + Math.sin(time * 23.7 + j) * 0.07; f.glow.setScale((this.arena.theme.moon ? 6.4 : 4.4) * fl * f.s).setAlpha((this.arena.theme.moon ? 0.5 : 0.3) * fl);
      f.tongues.forEach((t, i) => t.setScale(0.5 * (0.85 + (i % 2) * 0.2) * f.s, (0.5 * (0.72 + 0.3 * Math.sin(time * (9 + i * 2.3) + i * 2 + j)) + 0.16) * f.s).setRotation(Math.sin(time * 6 + i + j) * 0.1));
    });
  }
  destroy() {
    for (const o of [this.sky, this.grade, this.moon, ...this.clouds, ...this.layers.flatMap((l) => l.tiles.map((q) => q.img)), ...this.fires.flatMap((f) => [f.glow, ...f.tongues])]) o?.destroy();
    for (const k of this.keys) this.scene.textures.remove(k);
  }
}
