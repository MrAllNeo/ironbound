/** Geliştirme aracı: `npm run dev` ile /galeri.html. Bütün zırh ve pozları yan yana gösterir; üretim derlemesine girmez. */
import Phaser from 'phaser';
import { arenas, armors, loadouts } from './data';
import { World } from './core/World';
import { Fighter } from './entities/Fighter';
import { RigRenderer } from './entities/RigRenderer';

const q = new URLSearchParams(location.search), zoom = +(q.get('z') ?? 1.5), mode = q.get('m') ?? 'armor';
class Gallery extends Phaser.Scene {
  rigs: RigRenderer[] = []; w = new World({ ...arenas[0], platforms: [] });
  create() {
    const list: [string, string, string, string, number, (f: Fighter) => void][] = [];
    const none = () => {};
    if (mode === 'armor') for (const a of armors) for (const t of ['blue', 'red']) list.push([a.id, 'sword', 'shortbow', t, 0.5, none]);
    if (mode === 'swing') for (const [i, m] of (['sword', 'axe', 'spear'] as const).entries()) for (const t of [0.1, 0.17, 0.22, 0.27, 0.33]) list.push([armors[i + 1].id, m, 'shortbow', 'blue', t, (f) => { f.cmd.attackHit = true; }]);
    if (mode === 'combo') for (let i = 0; i < 3; i++) for (const t of [0.12, 0.2, 0.25, 0.3, 0.36]) list.push([armors[i].id, 'sword', 'shortbow', 'blue', t, (f) => { f.melee = { ...f.melee, combo: [f.melee.combo[i]] }; f.cmd.attackHit = true; }]);
    if (mode === 'move') { for (let i = 0; i < 6; i++) list.push(['apprentice', 'sword', 'shortbow', 'blue', 0.6 + i * 0.085, (f) => { f.cmd.move = 1; }]); for (let i = 0; i < 6; i++) list.push(['mail', 'sword', 'shortbow', 'red', 0.6 + i * 0.11, (f) => { f.cmd.move = 1; }]); }
    if (mode === 'bow') for (const [i, a] of [0, -0.5, 0.4, -1, 0].entries()) for (const t of [0.5, 0.95]) list.push([armors[i % 4].id, 'sword', i % 2 ? 'longbow' : 'shortbow', 'blue', t, (f) => { f.mode = 'bow'; f.bowT = 1; f.cmd.aim = a; f.cmd.attack = true; }]);
    if (mode === 'misc') for (const a of ['apprentice', 'plate']) list.push([a, 'sword', 'shortbow', 'blue', 0.5, (f) => { f.cmd.crouch = true; }], [a, 'axe', 'longbow', 'blue', 0.22, (f) => { f.cmd.jump = true; f.cmd.move = 1; }], [a, 'sword', 'shortbow', 'red', 0.5, (f) => f.die(1 / 120, 'head', -1, 420)], [a, 'sword', 'shortbow', 'red', 1.6, (f) => f.die(1 / 120, 'torso', -1, 420)], [a, 'sword', 'shortbow', 'red', 1.6, (f) => f.die(1 / 120, 'legs', 1, 420)], [a, 'sword', 'shortbow', 'blue', 0.14, (f) => { f.cmd.throw = true; }]);
    const cols = Math.ceil(list.length / 2), dx = 1600 / zoom / cols, cam = this.cameras.main; cam.setZoom(zoom).setOrigin(0, 0).setScroll(0, 0);
    list.forEach(([a, m, b, t, time, set], i) => {
      const f = new Fighter('x', t as 'blue', { ...loadouts.player, armor: a, melee: m, bow: b }), w = new World({ ...arenas[0], width: 9e4, platforms: [] }); w.add(f); f.guard = 0; f.time = 0; f.dir = 1; f.x = 20000; f.cmd.face = 1; set(f);
      const r = new RigRenderer(this, f, t === 'red'); r.setTagVisible(q.has('tag'));
      for (let k = 0; k < time * 120; k++) { f.step(1 / 120, w); r.update(1, 1 / 120, k / 120); }
      const gx = dx * ((i % cols) + 0.45), gy = (i < cols ? 440 : 880) / zoom;
      const X = f.x, G = f.y; f.x = f.px = X; r.update(1, 0.0001, time); r.root.setPosition(gx, gy + G); (r as unknown as { shadow: Phaser.GameObjects.Image }).shadow.setPosition(gx, gy);
    });
    document.title = 'hazir';
  }
}
new Phaser.Game({ type: Phaser.WEBGL, width: 1600, height: 900, transparent: true, antialias: true, render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR', preserveDrawingBuffer: true }, scene: Gallery, banner: false, audio: { noAudio: true } });
