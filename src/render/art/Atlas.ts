import type Phaser from 'phaser';
import type { PartSet } from './fighterArt';
import { Pen } from './Pen';

export interface Override { file: string; box?: [number, number, number, number] }
/** public/assets/manifest.json: kendi çizdiğin PNG'yi bir parçaya bağlarsan elle çizimin yerine o kullanılır. */
export class AssetManifest {
  images = new Map<string, HTMLImageElement>();
  async load(base: string) {
    try {
      const m = (await (await fetch(base + 'assets/manifest.json')).json()) as { parts: Record<string, Override> };
      await Promise.all(Object.entries(m.parts ?? {}).map(async ([k, v]) => {
        const im = new Image(); im.src = base + 'assets/' + v.file;
        try { await im.decode(); this.images.set(k, im); } catch { console.warn(`Asset yüklenemedi: ${k} -> ${v.file}`); }
      }));
    } catch { /* Manifest yoksa oyun kendi çizimleriyle açılır. */ }
  }
}
export const manifest = new AssetManifest();

/** Parçaları tek dokuya dizer; bir savaşçının tamamı tek çizim çağrısında gider. */
export function buildAtlas(scene: Phaser.Scene, key: string, prefix: string, parts: PartSet, scale: number, size = 1024, sizeH = size): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, size, sizeH)!, c = tex.getContext(), pen = new Pen(c), pad = 3;
  const list = Object.entries(parts).sort((a, b) => b[1].box[3] - a[1].box[3]);
  let x = pad, y = pad, row = 0;
  for (const [name, p] of list) {
    const [l, t, w, h] = p.box, W = Math.ceil(w * scale), H = Math.ceil(h * scale);
    if (x + W + pad > size) { x = pad; y += row + pad; row = 0; }
    if (y + H > sizeH) throw new Error(`Atlas doldu: ${key}/${name}`);
    const own = manifest.images.get(`${prefix}/${name}`);
    if (own) c.drawImage(own, x, y, W, H);
    else { c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.translate(x - l * scale, y - t * scale); c.scale(scale, scale); p.draw(pen); c.restore(); }
    const f = tex.add(name, 0, x, y, W, H)!;
    f.customPivot = true; f.pivotX = -l / w; f.pivotY = -t / h;
    x += W + pad; row = Math.max(row, H);
  }
  tex.refresh();
  return key;
}
