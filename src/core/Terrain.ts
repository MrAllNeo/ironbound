import { balance, type Arena } from '../data';
import { clamp } from './math';

const P = balance.physics;
/** Bir adımda çıkılabilen basamak, tavana değen boy, duvara değen boy, gövdenin yarı genişliği. */
export const STEP = 22, TALL = 184, WALL = 150, HALF = 14;
export type Kind = 'ground' | 'mass' | 'plank';
export interface Surface { i: number; id: string; kind: Kind; look: string; xs: number[]; ys: number[]; ux: number[]; uy: number[]; x0: number; x1: number; off: boolean }
export interface Body { x: number; y: number; vx: number; vy: number; grounded: boolean; on: Surface | null; drop: number }

const at = (xs: number[], ys: number[], x: number) => {
  let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++;
  // Dik basamaklarda iki nokta aynı x'tedir; sağdaki parça kullanılır.
  while (i < xs.length - 2 && xs[i + 1] === xs[i]) i++;
  const d = xs[i + 1] - xs[i]; return d ? ys[i] + ((ys[i + 1] - ys[i]) * clamp((x - xs[i]) / d, 0, 1)) : ys[i + 1];
};

/**
 * Arenanın katı dünyası. Üç tür yüzey var: zemin (boydan boya tek çizgi, yokuş ve basamak olabilir),
 * kütle (altından geçilen, tavanı ve yanları olan kalın kat) ve kalas (alttan içinden geçilen ince kat).
 */
export class Terrain {
  readonly list: Surface[] = []; readonly ground: Surface; readonly solids: Surface[]; readonly width: number;
  /** Çöken kalaslar değiştikçe artar: yol haritası kendini yeniler. */
  version = 0;
  constructor(a: Pick<Arena, 'width' | 'ground' | 'masses' | 'platforms'>) {
    this.width = a.width;
    const add = (id: string, kind: Kind, look: string, top: number[][], under: number[][] = []) => { const s: Surface = { i: this.list.length, id, kind, look, xs: top.map((p) => p[0]), ys: top.map((p) => p[1]), ux: under.map((p) => p[0]), uy: under.map((p) => p[1]), x0: top[0][0], x1: top[top.length - 1][0], off: false }; this.list.push(s); return s; };
    this.ground = add('ground', 'ground', '', a.ground);
    for (const m of a.masses) add(m.id, 'mass', m.look, m.top, m.under);
    for (const p of a.platforms) add(p.id, 'plank', p.look, [[p.x, p.y], [p.x + p.w, p.y2 ?? p.y]]);
    this.solids = this.list.filter((s) => s.kind !== 'plank');
  }
  /** Yüzeyin x noktasındaki yüksekliği; dışındaysa NaN. */
  h(s: Surface, x: number) { const m = s.kind === 'plank' ? 8 : 0; return x < s.x0 - m || x > s.x1 + m ? NaN : at(s.xs, s.ys, x); }
  bottom(s: Surface, x: number) { return at(s.ux, s.uy, x); }
  slope(s: Surface, x: number) { const a = this.h(s, x - 5), b = this.h(s, x + 5), k = (b - a) / 10; return Math.abs(k) < 1.4 ? k : 0; }
  /** (x, y) noktasının altındaki ilk zemin. */
  floorUnder(x: number, y: number, planks = true) {
    let best = this.h(this.ground, clamp(x, 0, this.width));
    for (const s of this.list) { if (s.off || (s.kind === 'plank' && !planks)) continue; const h = this.h(s, x); if (h >= y && h < best) best = h; }
    return best;
  }
  /** O noktada boyuyla durulabilir mi, yoksa duvarın içinde mi kalır? */
  wall(x: number, y: number, dir: number) {
    const q = x + dir * HALF; if (q < 16 || q > this.width - 16) return true;
    if (this.h(this.ground, q) < y - STEP) return true;
    for (const s of this.solids) if (s.kind === 'mass' && q >= s.x0 && q <= s.x1 && y - STEP > this.h(s, q) && y - WALL < this.bottom(s, q)) return true;
    return false;
  }
  inside(x: number, y: number) {
    if (y > this.h(this.ground, clamp(x, 0, this.width))) return true;
    for (const s of this.solids) if (s.kind === 'mass' && x >= s.x0 && x <= s.x1 && y > this.h(s, x) && y < this.bottom(s, x)) return true;
    return false;
  }
  /** Arada kaya, duvar ya da kat var mı? Kalaslar görüşü kesmez. */
  sees(x0: number, y0: number, x1: number, y1: number) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 26));
    for (let i = 1; i < n; i++) if (this.inside(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
    return true;
  }
  /** Uçan bir şeyin bu adımda saplandığı yer. */
  pierce(px: number, py: number, x: number, y: number): { x: number; y: number } | null {
    if (this.inside(x, y)) { let a = 0, b = 1; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (this.inside(px + (x - px) * m, py + (y - py) * m)) b = m; else a = m; } return { x: px + (x - px) * b, y: py + (y - py) * b }; }
    if (y > py) for (const s of this.list) if (s.kind === 'plank' && !s.off && x > s.x0 && x < s.x1) { const h = this.h(s, x); if (py <= this.h(s, clamp(px, s.x0, s.x1)) && y >= h) return { x, y: h }; }
    return null;
  }

  /** Bir gövdeyi bir adım ilerletir. Yere değdiyse iniş hızını, değmediyse -1 döndürür. Botların yol hesabı da bunu kullanır. */
  move(b: Body, dt: number): number {
    const dir = Math.sign(b.vx), ox = b.x; let nx = b.x;
    if (dir) {
      const k = b.grounded && b.on ? this.slope(b.on, b.x) * dir : 0; // yokuş yukarı biraz yavaş, aşağı biraz hızlı
      nx = clamp(b.x + b.vx * dt * (k < 0 ? 1 + k * 0.28 : 1 + k * 0.1), 30, this.width - 30);
      if (this.wall(nx, b.y, dir)) { nx = b.x; b.vx = 0; }
    }
    b.x = nx;
    if (b.grounded) {
      const s = b.on; let hy = s && !s.off && !(b.drop > 0 && s.kind === 'plank') ? this.h(s, nx) : NaN, on = s;
      if (!(Math.abs(hy - b.y) <= STEP)) { hy = NaN; on = null; }
      for (const q of this.list) {
        if (q === s || q.off || (q.kind === 'plank' && (on || b.drop > 0))) continue; const h = this.h(q, nx);
        if (Math.abs(h - b.y) <= STEP && (!on || h < hy - 0.01)) { hy = h; on = q; }
      }
      if (on) { b.y = hy; b.on = on; b.vy = 0; return -1; }
      b.grounded = false; b.on = null;
    }
    b.vy = Math.min(P.maxFall, b.vy + P.gravity * dt); const oy = b.y; let ny = oy + b.vy * dt;
    if (b.vy < 0) { for (const s of this.solids) if (s.kind === 'mass' && nx > s.x0 && nx < s.x1) { const c = this.bottom(s, nx); if (oy - TALL >= c - 2 && ny - TALL < c) { ny = c + TALL; b.vy = 0; } } b.y = ny; if (!(ny > this.h(this.ground, nx))) return -1; }
    let best = Infinity, on: Surface | null = null;
    for (const s of this.list) {
      if (s.off || (s.kind === 'plank' && b.drop > 0)) continue; const h = this.h(s, nx); if (!(ny >= h) || h >= best) continue;
      const from = this.h(s, clamp(ox, s.x0, s.x1)); if (s.kind === 'ground' || oy <= Math.max(from, h) + 1.5 || (s.kind === 'mass' && ny < this.bottom(s, nx) && oy < h + STEP + 4)) { best = h; on = s; }
    }
    b.y = ny; if (!on) return -1;
    const v = Math.max(0, b.vy); b.y = best; b.vy = 0; b.grounded = true; b.on = on; return v;
  }
}
