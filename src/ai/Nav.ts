import { balance } from '../data';
import { Terrain, type Body, type Surface } from '../core/Terrain';
import { clamp, moveTo } from '../core/math';

const P = balance.physics, GAP = 38, DT = 1 / 60;
export interface Node { i: number; x: number; y: number; s: Surface; comp: number }
/** tx: havadayken yönelinecek yer. */
export interface Edge { to: number; kind: 'walk' | 'jump' | 'fall' | 'drop'; tx: number; cost: number }
/** Havada nişan alınan noktaya süzülme: hem hesapta hem oyunda aynı kural. */
export const steer = (x: number, tx: number) => (Math.abs(tx - x) > 9 ? Math.sign(tx - x) : 0);

/**
 * Arenanın yol haritası. Noktalar arası her sıçrayış, oyunun kendi fiziğiyle denenerek bulunur;
 * böylece botlar yalnız gerçekten yapabilecekleri atlayışları dener. Koşu hızına göre ayrı harita çıkar.
 */
export class Nav {
  readonly nodes: Node[] = []; private out: Edge[][] = []; private into: { from: number; cost: number; e: Edge }[][] = []; private routes = new Map<string, (Edge | null)[]>(); private bySurf: Node[][] = [];
  constructor(private t: Terrain, private speed: number) { this.sample(); this.link(); }

  private sample() {
    for (const s of this.t.list) {
      const l: Node[] = []; this.bySurf.push(l); const n = Math.max(1, Math.round((s.x1 - s.x0 - 36) / GAP));
      for (let k = 0; k <= n; k++) {
        const x = clamp(s.x0 + 18 + ((s.x1 - s.x0 - 36) * k) / n, 46, this.t.width - 46), y = this.t.h(s, x);
        // Kayanın içinde kalan ya da başı tavana değen yerde durulmaz.
        if (this.t.solids.some((q) => q !== s && (q.kind === 'ground' ? this.t.h(q, x) < y - 1 : x > q.x0 - HEAD && x < q.x1 + HEAD && y > this.t.h(q, x) + 1 && y - 176 < this.t.bottom(q, x)))) continue;
        if (this.t.wall(x, y, 1) && this.t.wall(x, y, -1)) continue;
        l.push({ i: this.nodes.length, x, y, s, comp: -1 }); this.nodes.push(l[l.length - 1]);
      }
    }
    // Yürüyerek gidilen komşular
    this.out = this.nodes.map(() => []);
    const walk = (a: Node, b: Node) => { const dx = b.x - a.x, d = Math.sign(dx), dist = Math.abs(dx), body: Body = { x: a.x, y: a.y, vx: 0, vy: 0, grounded: true, on: a.s, drop: 0 }; for (let k = 0; k < 40; k++) { body.vx = d * 240; this.t.move(body, DT); if (!body.grounded) return; if ((body.x - b.x) * d >= -3) { if (Math.abs(body.y - b.y) < 8) this.out[a.i].push({ to: b.i, kind: 'walk', tx: b.x, cost: Math.max(0.01, dist / this.speed) }); return; } } };
    for (const l of this.bySurf) for (let k = 1; k < l.length; k++) { walk(l[k - 1], l[k]); walk(l[k], l[k - 1]); }
    for (const a of this.nodes) for (const b of this.nodes) if (a.s !== b.s && Math.abs(a.x - b.x) < GAP * 1.4 && Math.abs(a.x - b.x) > 2 && Math.abs(a.y - b.y) < 44) walk(a, b);
    let c = 0; for (const a of this.nodes) { if (a.comp >= 0) continue; const q = [a]; a.comp = c; while (q.length) for (const e of this.out[q.pop()!.i]) { const b = this.nodes[e.to]; if (b.comp < 0) { b.comp = c; q.push(b); } } c++; }
  }
  private fly(a: Node, kind: Edge['kind'], tx: number): { n: Node; time: number } | null {
    const b: Body = { x: a.x, y: a.y, vx: 0, vy: 0, grounded: true, on: a.s, drop: 0 }; if (kind === 'jump') { b.vy = -P.jump; b.grounded = false; b.on = null; } if (kind === 'drop') { b.drop = P.dropTime; b.grounded = false; b.on = null; }
    let left = kind !== 'fall';
    for (let t = 0; t < 1.7; t += DT) {
      const m = kind === 'fall' && !left ? Math.sign(tx - a.x) : steer(b.x, tx); b.vx = moveTo(b.vx, m * this.speed, (b.grounded ? P.accel : P.airAccel) * DT); b.drop = Math.max(0, b.drop - DT);
      this.t.move(b, DT); if (!b.grounded) left = true; else if (!left && t > 0.45) return null; else if (left) { const n = this.near(b.x, b.y, b.on!); return n && Math.abs(n.x - b.x) < GAP ? { n, time: t } : null; }
    }
    return null;
  }
  private link() {
    for (const a of this.nodes) {
      const best = new Map<number, Node[]>();
      for (const b of this.nodes) { if (b.comp === a.comp && Math.abs(b.y - a.y) < 60) continue; const dx = Math.abs(b.x - a.x), rise = a.y - b.y; if (dx > 340 || rise > 160 || rise < -700 || (b.comp === a.comp && dx > 200)) continue; const key = b.comp * 100 + b.s.i, l = best.get(key) ?? []; l.push(b); best.set(key, l); }
      const got = new Map<string, Edge>();
      const put = (kind: Edge['kind'], tx: number) => { const r = this.fly(a, kind, tx); if (!r || r.n.i === a.i) return false; if (r.n.comp === a.comp && Math.abs(r.n.x - a.x) < 60) return false; const e: Edge = { to: r.n.i, kind, tx, cost: r.time + (kind === 'jump' ? 0.22 : 0.12) }, k = `${r.n.i}`, o = got.get(k); if (!o || o.cost > e.cost) got.set(k, e); return true; };
      for (const l of best.values()) {
        l.sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x)); const rise = a.y - l[0].y;
        for (const b of [l[0], l[2] ?? l[1], l[4] ?? l[3]]) { if (!b) continue; if (rise > -90) put('jump', b.x); else { if (a.s.kind === 'plank') put('drop', b.x); put('fall', b.x); if (Math.abs(b.x - a.x) > 60) put('jump', b.x); } }
        if (rise <= 0 && a.s.kind === 'plank') put('drop', l[0].x);
      }
      this.out[a.i].push(...got.values());
    }
    this.into = this.nodes.map(() => []); this.out.forEach((l, i) => l.forEach((e) => this.into[e.to].push({ from: i, cost: e.cost, e })));
  }
  /** Verilen yere en yakın düğüm (aynı yüzeyde). */
  near(x: number, y: number, s: Surface | null): Node | null {
    let best: Node | null = null, d = Infinity;
    for (const n of s && this.bySurf[s.i].length ? this.bySurf[s.i] : this.nodes) { const k = Math.abs(n.x - x) + Math.abs(n.y - y) * 2; if (k < d) { d = k; best = n; } }
    return best;
  }
  /** Hedefe giden yolda bu düğümden sonraki adım. Bir hedefin bütün yolları bir kez hesaplanıp saklanır. */
  next(from: Node, goal: Node): Edge | null {
    const key = `${goal.i}:${this.t.version}`; let r = this.routes.get(key);
    if (!r) {
      r = this.nodes.map(() => null); const dist = this.nodes.map(() => Infinity), heap: [number, number][] = [[0, goal.i]]; dist[goal.i] = 0;
      while (heap.length) {
        const [d, i] = pop(heap); if (d > dist[i]) continue;
        for (const q of this.into[i]) { if (this.nodes[q.from].s.off || this.nodes[i].s.off) continue; const k = d + q.cost; if (k < dist[q.from] - 1e-9) { dist[q.from] = k; r[q.from] = q.e; push(heap, [k, q.from]); } }
      }
      if (this.routes.size > 220) this.routes.clear(); this.routes.set(key, r);
    }
    return r[from.i];
  }
  reachable(a: Node, b: Node) { return a === b || this.next(a, b) !== null; }
}
const HEAD = 10;
function push(h: [number, number][], v: [number, number]) { let i = h.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
function pop(h: [number, number][]) { const t = h[0], l = h.pop()!; if (h.length) { h[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[i][0] <= h[c][0]) break; [h[c], h[i]] = [h[i], h[c]]; i = c; } } return t; }

const cache = new WeakMap<object, Map<number, Nav>>();
/** Aynı arena ve hız için harita bir kez çıkarılır, sonraki maçlarda da kullanılır. */
export function navOf(key: object, t: Terrain, speed: number): Nav { let m = cache.get(key); if (!m) cache.set(key, (m = new Map())); let n = m.get(speed); if (!n) m.set(speed, (n = new Nav(t, speed))); return n; }
