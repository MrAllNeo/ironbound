/** Geliştirme aracı: `npm run dev` ile /galeri.html?m=armor|swing|weapon|bow|face|arena&id=... Üretim derlemesine girmez. */
import Phaser from 'phaser';
import { arenas, armors, bows, faces, melees, startKit } from './data';
import { World } from './core/World';
import { Fighter } from './entities/Fighter';
import { RigRenderer } from './entities/RigRenderer';
import { ArenaView } from './render/ArenaView';

const q = new URLSearchParams(location.search), mode = q.get('m') ?? 'armor';
class Gallery extends Phaser.Scene {
  create() {
    const cam = this.cameras.main;
    if (mode === 'arena') { const a = arenas.find((x) => x.id === q.get('id'))!, x = +(q.get('x') ?? 800); this.add.image(0, 0, '__WHITE').setVisible(false); const w = new World(a), f = new Fighter('x', 'blue', { ...startKit.hero, armor: 'mail' }, { face: 'hero' }); w.add(f); f.x = f.px = x; f.guard = 0; const r = new RigRenderer(this, f), v = new ArenaView(this, a, 1); for (let i = 0; i < 40; i++) { f.step(1 / 120, w); r.update(1, 1 / 120, i / 120); } const z = 900 / 700; cam.setZoom(z).centerOn(x, -234); v.update(x, -234, 1600 / z, 700, -234, 3, 0.01); document.title = 'hazir'; return; }
    const zoom = +(q.get('z') ?? 1.5), list: [Partial<typeof startKit.hero>, string, string, number, (f: Fighter) => void][] = [], none = () => {};
    if (mode === 'armor') armors.forEach((a, i) => list.push([{ armor: a.id, melee: melees[i].id }, i % 2 ? 'red' : 'blue', 'hero', 0.5, none]));
    if (mode === 'weapon') melees.forEach((m, i) => list.push([{ armor: armors[i].id, melee: m.id }, 'blue', 'foe0', m.time * 0.5, (f) => { f.cmd.attackHit = true; }]));
    if (mode === 'bow') bows.forEach((b, i) => list.push([{ armor: armors[i + 2].id, bow: b.id, melee: melees[i + 3].id }, i % 2 ? 'red' : 'blue', 'mira', 0.95, (f) => { f.mode = 'bow'; f.bowT = 1; f.cmd.aim = -0.2; f.cmd.attack = true; }]));
    if (mode === 'face') Object.keys(faces).forEach((k, i) => list.push([{ armor: ['apprentice', 'leather'][i % 2] }, i % 2 ? 'red' : 'blue', k, 0.5, (f) => { if (i % 2) f.armor = { ...f.armor, look: { ...f.armor.look, helm: 'none' } }; }]));
    const cols = Math.ceil(list.length / 2), dx = 1600 / zoom / cols; cam.setZoom(zoom).setOrigin(0, 0).setScroll(0, 0);
    list.forEach(([g, t, face, time, set], i) => {
      const f = new Fighter('x', t as 'blue', { ...startKit.hero, ...g }, { face }), w = new World({ ...arenas[0], width: 9e4, platforms: [] }); w.add(f); f.time = 0; f.dir = 1; f.x = 20000; f.cmd.face = 1; set(f);
      const r = new RigRenderer(this, f); r.setTagVisible(false); for (let k = 0; k < time * 120; k++) { f.step(1 / 120, w); r.update(1, 1 / 120, k / 120); }
      const gx = dx * ((i % cols) + 0.45), gy = (i < cols ? 440 : 880) / zoom; f.px = f.x; r.update(1, 0.0001, time); r.root.setPosition(gx, gy + f.y); (r as unknown as { shadow: Phaser.GameObjects.Image }).shadow.setPosition(gx, gy);
    });
    document.title = 'hazir';
  }
}
new Phaser.Game({ type: Phaser.WEBGL, width: 1600, height: 900, backgroundColor: '#8f9a93', antialias: true, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', preserveDrawingBuffer: true }, scene: Gallery, banner: false, audio: { noAudio: true } });
