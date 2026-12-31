import type { HazardDef } from '../data';
import type { Fighter } from '../entities/Fighter';
import type { World } from './World';
import { clamp, pointSeg2, segSeg2 } from './math';

/** Yerde duran alan: ateş yakar, boya kaydırır, dalga ilerler. */
export interface Zone { kind: 'fire' | 'slip' | 'wave'; x: number; y: number; w: number; t: number; life: number; by: Fighter | null; tint: number; vx: number; hit: Set<Fighter>; tick: number }
export interface Roller { x: number; y: number; vx: number; vy: number; a: number; age: number; wait: number; dir: number; by: Fighter; hit: Set<Fighter>; look: string }
export const DYES = [0x7a3f6d, 0x3c8f8a, 0xc1974a, 0xa63a31, 0x3b6592];

/** Arenadaki tek bir düzenek. state: hazır, tetiklendi, bozuldu (bir süre sonra yenilenir). */
export class Hazard {
  state: 'ready' | 'live' | 'gone' = 'ready'; t = 0; y: number; vy = 0; by: Fighter | null = null; private hit = new Set<Fighter>();
  constructor(readonly def: HazardDef, readonly i: number) { this.y = def.y; this.t = def.t === 'vent' ? i * 1.7 : 1; }
  /** Bacanın çevrimi: 5 saniyede bir önce tüter, sonra alev püskürtür. */
  get heat(): 'cold' | 'smoke' | 'fire' { const q = this.t % 5.2; return q > 4 ? 'fire' : q > 3 ? 'smoke' : 'cold'; }
  /** Bir vuruş ya da ok düzeneğe değdi mi? Asılı olanların ipi de vurulabilir. */
  touches(ax: number, ay: number, bx: number, by: number) {
    const d = this.def; if (this.state !== 'ready' || d.t === 'vent') return false;
    if (d.t === 'drop') return segSeg2(ax, ay, bx, by, d.x, d.from!, d.x, d.y) < 90 || pointSeg2(d.x, d.y + 26, ax, ay, bx, by) < 34 * 34;
    return pointSeg2(d.x, d.y - (d.t === 'brazier' ? 62 : 30), ax, ay, bx, by) < 36 * 36;
  }
  trigger(w: World, f: Fighter) {
    const d = this.def; this.by = f; this.state = 'live'; this.t = 0; this.vy = 0; this.hit.clear(); w.bus.emit('trap', { h: this, what: 'start' });
    if (d.t === 'logs') { for (let k = 0; k < 3; k++) w.rollers.push({ x: d.x, y: d.y - 20 - k * 6, vx: 0, vy: 0, a: 0, age: 0, wait: k * 0.24, dir: d.dir!, by: f, hit: new Set(), look: d.look! }); this.gone(); }
    else if (d.t === 'brazier') { const s = f.x < d.x ? 1 : -1; w.addZone('fire', d.x + s * 70, d.y, 150, 5, f, 0xff8a3c); this.gone(); }
    else if (d.t === 'vat') { w.addZone('slip', d.x, d.y, 330, 9, f, DYES[this.i % DYES.length]); this.gone(); }
  }
  private gone() { this.state = 'gone'; this.t = 0; }
  step(w: World, dt: number) {
    const d = this.def; this.t += dt;
    if (d.t === 'vent') { if (this.heat === 'fire') w.burn(d.x, d.y, d.w ?? 90, 190, this.by, dt); return; }
    if (this.state === 'gone') { if (this.t > (d.t === 'drop' ? 16 : 13)) { this.state = 'ready'; this.y = d.y; this.t = 0; w.bus.emit('trap', { h: this, what: 'back' }); } return; }
    if (this.state !== 'live' || d.t !== 'drop') return;
    const old = this.y; this.vy += 2100 * dt; this.y += this.vy * dt; const floor = w.terrain.floorUnder(d.x, d.y + 10, false), r = d.look === 'chandelier' ? 92 : d.look === 'ice' ? 30 : 56;
    for (const f of w.fighters) if (f.alive && f.guard <= 0 && f.team !== this.by!.team && !this.hit.has(f) && Math.abs(f.x - d.x) < r + 14 && this.y + 44 > f.y - 185 && old < f.y) { this.hit.add(f); w.harm(f, this.by, d.look === 'ice' ? 38 : 62, Math.sign(f.x - d.x) || 1, 1.6, 0.8); }
    if (this.y >= floor - 40) { this.y = floor - 40; if (d.fire) w.addZone('fire', d.x, floor, 210, 5, this.by, 0xff8a3c); w.bus.emit('trap', { h: this, what: 'crash' }); this.gone(); }
  }
}

export function stepRollers(w: World, dt: number) {
  const T = w.terrain;
  for (let i = w.rollers.length - 1; i >= 0; i--) {
    const r = w.rollers[i]; if (r.wait > 0) { r.wait -= dt; continue; } r.age += dt;
    const fl = T.floorUnder(r.x, r.y - 6, false), air = r.y < fl - 23, k = air ? 0 : T.slope(T.ground, r.x) * r.dir; // yokuş aşağı hızlanır
    r.vx = clamp(r.vx + (air ? 0 : 420 + k * 900 - r.vx * 1.1) * dt, 60, 640); r.x += r.vx * r.dir * dt; r.a += (r.vx * r.dir * dt) / 22;
    if (air) { r.vy += 2300 * dt; r.y = Math.min(fl - 22, r.y + r.vy * dt); } else { if (r.vy > 260) w.bus.emit('thud', { x: r.x, y: r.y + 20, what: 'arrow' }); r.vy = 0; r.y = fl - 22; }
    for (const f of w.fighters) if (f.alive && f.guard <= 0 && f.team !== r.by.team && !r.hit.has(f) && Math.abs(f.x - r.x) < 36 && f.y > r.y - 26 && f.y < r.y + 130) { r.hit.add(f); w.harm(f, r.by, 28, r.dir, 2.4, 0.75); r.vx *= 0.86; }
    if (r.age > 7 || r.x < 24 || r.x > T.width - 24 || T.inside(r.x + r.dir * 24, r.y - 8)) { w.bus.emit('smash', { x: r.x, y: r.y, look: r.look }); w.rollers.splice(i, 1); }
  }
}
export function stepZones(w: World, dt: number) {
  for (let i = w.zones.length - 1; i >= 0; i--) {
    const z = w.zones[i]; z.t += dt; if (z.t > z.life) { w.zones.splice(i, 1); continue; }
    if (z.kind === 'fire') w.burn(z.x, z.y, z.w, 96, z.by, dt);
    else if (z.kind === 'wave') {
      const nx = z.x + z.vx * dt, y = w.terrain.floorUnder(nx, z.y - 40); if (Math.abs(y - z.y) > 60 || nx < 30 || nx > w.arena.width - 30) { z.t = z.life; continue; } z.x = nx; z.y = y;
      for (const f of w.fighters) if (f.alive && f.guard <= 0 && f.team !== z.by!.team && !z.hit.has(f) && Math.abs(f.x - z.x) < z.w / 2 && f.y > z.y - 62 && f.y < z.y + 40) { z.hit.add(f); w.harm(f, z.by, 26, Math.sign(z.vx), 1.8, 0.6); }
    }
  }
}
