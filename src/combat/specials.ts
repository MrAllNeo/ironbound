import { throwns, type Thrown } from '../data';
import type { Fighter } from '../entities/Fighter';
import type { World } from '../core/World';
import { clamp } from '../core/math';

/** Boya şişesi: yalnız Lord Elvan atar, dükkânda yoktur. */
export const FLASK: Thrown = { ...throwns[0], id: 'flask', kind: 'arc', damage: 14, hit: 100, speed: 560, gravity: 1300, spin: 9, radius: 8, price: 0, tier: 99 };

/** Boss hareketlerinin oyuna etkisi. Zamanlama `motions.json` içindeki hareketin 0..1 ilerleyişine bağlıdır. */
export function stepSpecial(w: World, f: Fighter, dt: number) {
  const s = f.swing!, foe = w.nearestEnemy(f), once = (at: number) => { if (s.done || s.t < at) return false; return (s.done = true); };
  switch (s.move) {
    case 'charge': { // Kalkanla koşu: duvara çarparsa kendisi sersemler
      if (s.t < 0.36 || s.t > 0.82) return; f.vx = f.dir * 760;
      if (w.terrain.wall(f.x + f.dir * 8, f.y, f.dir)) { f.swing = null; f.stun = 1.3; f.vx = -f.dir * 200; f.flinch(-f.dir, 1.4, 1.3); w.quake(f, f.x + f.dir * 30, 90, 0.3); return; }
      for (const o of w.enemiesOf(f)) if (o.guard <= 0 && !s.hit.has(o) && Math.abs(o.y - f.y) < 80 && (o.x - f.x) * f.dir > -20 && (o.x - f.x) * f.dir < 66) { s.hit.add(o); w.harm(o, f, 34, f.dir, 3.2, 0.9); o.vy = -240; o.grounded = false; o.on = null; }
      return;
    }
    case 'spin': { if (s.t > 0.24 && s.t < 0.86) { s.beat += dt; if (s.beat > 0.075) { s.beat = 0; f.dir = -f.dir; s.fresh = true; } } if (s.t >= 0.97) { f.swing = null; f.stun = 0.75; } return; }
    case 'leap': {
      if (s.beat === 0 && s.t >= 0.3) { s.beat = 1; const dx = foe ? clamp(foe.x - f.x, -420, 420) : f.dir * 200; f.vy = -1080; f.vx = dx / 0.8; f.grounded = false; f.on = null; }
      if (s.beat === 1) { if (!f.grounded) s.t = Math.min(s.t, 0.5); else { s.beat = 2; s.t = 0.57; f.vx = 0; w.quake(f, f.x + f.dir * 40, 250, 1); } }
      return;
    }
    case 'dye': if (once(0.52)) for (let k = 0; k < (f.hp < f.maxHp * 0.5 ? 3 : 2); k++) w.lob(f, FLASK, -0.35 - k * 0.24, 0.75 + k * 0.28); return;
    case 'storm': if (once(0.52)) for (const a of [-0.34, 0, 0.26]) w.lob(f, f.thrown.kind === 'return' ? f.thrown : throwns.find((t) => t.id === 'warboomerang')!, a, 1); return;
    case 'wave': if (once(0.56)) w.addZone('wave', f.x + f.dir * 50, f.y, 60, 1.5, f, 0xd9c2ff, f.dir * 600); return;
    case 'vanish': if (once(0.4) && foe) { // Perdenin arkasından çıkar gibi, rakibin sırtında belirir
      const side = -foe.dir, y = foe.grounded ? foe.y : w.terrain.floorUnder(foe.x, foe.y - 5); w.bus.emit('vanish', { who: f });
      for (const x of [foe.x + side * 74, foe.x - side * 74]) { const h = w.terrain.floorUnder(x, y - 30); if (x > 60 && x < w.arena.width - 60 && Math.abs(h - y) < 40 && !w.terrain.wall(x, h, side)) { f.x = f.px = x; f.y = f.py = h; f.vx = f.vy = 0; f.grounded = false; f.on = null; f.dir = Math.sign(foe.x - x) || 1; break; } }
      f.swing = null; f.stun = 0; w.bus.emit('spawn', { who: f }); f.rush = 0.24;
    } return;
  }
}
