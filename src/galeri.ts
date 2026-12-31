/** Geliştirme aracı: `npm run dev` ile /galeri.html?m=armor|swing|weapon|bow|face|arena&id=... Üretim derlemesine girmez. */
import Phaser from 'phaser';
import { TEAMS, arenas, armors, bows, faces, melees, startKit } from './data';
import { World } from './core/World';
import { Fighter } from './entities/Fighter';
import { RigRenderer, weaponAtlas } from './entities/RigRenderer';
import { ArenaView } from './render/ArenaView';
import { HazardView } from './render/HazardView';
import { Effects } from './render/Effects';

const q = new URLSearchParams(location.search), mode = q.get('m') ?? 'armor';
class Gallery extends Phaser.Scene {
  create() {
    const cam = this.cameras.main; weaponAtlas(this);
    if (mode === 'arena') { // bütün arena tek karede (z ile yakınlaştırılır)
      const a = arenas.find((x) => x.id === q.get('id'))!, z = +(q.get('z') ?? 0) || 1600 / (a.width + 60), x = +(q.get('x') ?? a.width / 2), y = +(q.get('y') ?? 60 - 450 / z); this.add.image(0, 0, '__WHITE').setVisible(false);
      const w = new World(a), v = new ArenaView(this, a, 1), fx = new Effects(this, 200), h = new HazardView(this, w, fx, 1);
      const spots: [number, number][] = [...Object.values(a.spawns), ...a.platforms.filter((_, i) => i % 3 === 0).map((p) => [p.x + p.w / 2, p.y] as [number, number])];
      spots.forEach(([sx, sy], i) => { const f = w.add(new Fighter('x', TEAMS[i % 4], { ...startKit.hero, armor: armors[(i * 3 + 1) % 14].id, melee: melees[i % 14].id }, { face: ['hero', 'foe0', 'foe1', 'foe2'][i % 4] })); f.spawn(sx, i % 2 ? -1 : 1, w.terrain.floorUnder(sx, sy - 10)); const r = new RigRenderer(this, f); for (let k = 0; k < 30; k++) { f.step(1 / 120, w); r.update(1, 1 / 120, k / 120); } });
      if (q.get('on')) { for (const k of w.hazards) k.trigger(w, w.fighters[0]); }
      for (let k = 0; k < 60; k++) { w.step(1 / 120); h.update(1 / 60); fx.update(1 / 60); }
      cam.setZoom(z).centerOn(x, y); v.update(x, y, 1600 / z, 900 / z, y, 3, 0.01); document.title = 'hazir'; return;
    }
    const zoom = +(q.get('z') ?? 1.5), list: [Partial<typeof startKit.hero>, string, string, number, (f: Fighter) => void][] = [], none = () => {};
    if (mode === 'armor') armors.forEach((a, i) => list.push([{ armor: a.id, melee: melees[i].id }, i % 2 ? 'red' : 'blue', 'hero', 0.5, none]));
    if (mode === 'weapon') melees.forEach((m, i) => list.push([{ armor: armors[i].id, melee: m.id }, 'blue', 'foe0', m.time * 0.5, (f) => { f.cmd.attackHit = true; }]));
    if (mode === 'swing') for (const [id, w] of (q.get('id') ?? '').split(',').map((x) => x.split(':'))) for (const t of [0.24, 0.42, 0.56, 0.7]) list.push([{ armor: 'leather', melee: w }, 'blue', 'hero', 0.3, (f) => { f.melee = { ...f.melee, combo: [id] }; (f as unknown as { until: [string, number] }).until = [id, t]; }]);
    if (mode === 'bow') bows.forEach((b, i) => list.push([{ armor: armors[i + 2].id, bow: b.id, melee: melees[i + 3].id }, i % 2 ? 'red' : 'blue', 'mira', 0.95, (f) => { f.mode = 'bow'; f.bowT = 1; f.cmd.aim = -0.2; f.cmd.attack = true; }]));
    if (mode === 'face') Object.keys(faces).forEach((k, i) => list.push([{ armor: ['apprentice', 'leather'][i % 2] }, i % 2 ? 'red' : 'blue', k, 0.5, (f) => { if (i % 2) f.armor = { ...f.armor, look: { ...f.armor.look, helm: 'none' } }; }]));
    const rows = mode === 'swing' ? 3 : 2, cols = Math.ceil(list.length / rows), dx = 1600 / zoom / cols; cam.setZoom(zoom).setOrigin(0, 0).setScroll(0, 0);
    list.forEach(([g, t, face, time, set], i) => {
      const f = new Fighter('x', t as 'blue', { ...startKit.hero, ...g }, { face }), w = new World({ ...arenas[0], width: 9e4, ground: [[0, 0], [9e4, 0]], masses: [], platforms: [], hazards: [] }); w.add(f); f.time = 0; f.dir = 1; f.x = 20000; f.cmd.face = 1; set(f);
      const r = new RigRenderer(this, f); r.setTagVisible(false); for (let k = 0; k < time * 120; k++) { f.step(1 / 120, w); r.update(1, 1 / 120, k / 120); }
      const u = (f as unknown as { until?: [string, number] }).until; if (u) { f.begin(u[0], 0.6); while (f.swing && f.swing.t < u[1]) { f.step(1 / 240, w); r.update(1, 1 / 240, 0); } }
      const gx = dx * ((i % cols) + 0.45), gy = ((Math.floor(i / cols) + 1) * (rows === 3 ? 296 : 440)) / zoom; f.px = f.x; r.update(1, 0.0001, time); r.root.setPosition(gx, gy + f.y); (r as unknown as { shadow: Phaser.GameObjects.Image }).shadow.setPosition(gx, gy);
    });
    document.title = 'hazir';
  }
}
new Phaser.Game({ type: Phaser.WEBGL, width: 1600, height: 900, backgroundColor: '#8f9a93', antialias: true, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', preserveDrawingBuffer: true }, scene: Gallery, banner: false, audio: { noAudio: true } });
