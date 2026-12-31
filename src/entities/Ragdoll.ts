import { balance } from '../data';
import type { Vec } from '../core/math';
import { RIG, type Bones } from './Skeleton';

/** Ölen savaşçı önceden çizilmiş bir animasyonla değil, aldığı darbenin yönüne göre düşer. */
const NAMES = ['hip', 'neck', 'head', 'elbowN', 'handN', 'elbowF', 'handF', 'kneeN', 'ankleN', 'kneeF', 'ankleF'] as const;
type Name = (typeof NAMES)[number];
const I = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<Name, number>;
const HEAD = Math.hypot(RIG.head.x, RIG.head.y);
/** [a, b, uzunluk, esneklik, en az mı?] */
const LINKS: [number, number, number, number, boolean][] = [
  [I.hip, I.neck, RIG.torso, 1, false], [I.neck, I.head, HEAD, 1, false], [I.hip, I.head, 70, 0.6, true],
  [I.neck, I.elbowN, RIG.upper + 3, 1, false], [I.elbowN, I.handN, RIG.fore, 1, false], [I.neck, I.elbowF, RIG.upper + 3, 1, false], [I.elbowF, I.handF, RIG.fore, 1, false],
  [I.hip, I.kneeN, RIG.thigh, 1, false], [I.kneeN, I.ankleN, RIG.shin, 1, false], [I.hip, I.kneeF, RIG.thigh, 1, false], [I.kneeF, I.ankleF, RIG.shin, 1, false],
  [I.hip, I.ankleN, 52, 0.5, true], [I.hip, I.ankleF, 60, 0.5, true], [I.neck, I.kneeN, 62, 0.5, true], [I.neck, I.kneeF, 62, 0.5, true],
  [I.kneeN, I.kneeF, 13, 0.4, true], [I.neck, I.handN, 24, 0.3, true],
];
const RADIUS = NAMES.map((n) => (n === 'head' ? 15 : n === 'hip' ? 12 : n === 'neck' ? 12 : n.startsWith('ankle') ? 9 : 6));

export class Ragdoll {
  private p = NAMES.map(() => ({ x: 0, y: 0, ox: 0, oy: 0 }));
  active = false;

  start(b: Bones, vx: number, vy: number, zone: string, push: number, dt: number) {
    this.active = true;
    NAMES.forEach((n, i) => {
      const q = this.p[i], s = b[n] as Vec;
      q.x = s.x; q.y = s.y;
      // Darbe geldiği yerden iter: kafaya gelen ok başı geriye savurur, bacağa gelen altından alır.
      const hit = (zone === 'head' && i === I.head) || (zone === 'head' && i === I.neck) ? 1.25
        : zone === 'torso' && (i === I.neck || i === I.hip) ? 0.9
        : zone === 'legs' && n.match(/knee|ankle/) ? 1 : 0.32;
      q.ox = q.x - (vx * 0.6 + push * hit) * dt; q.oy = q.y - (vy * 0.5 - Math.abs(push) * hit * 0.28) * dt;
    });
  }
  private lim = NAMES.map(() => 0);
  /** floor: yerel (x, y) noktasının altındaki zemin; beden yokuşa ve basamağa göre yatar. */
  step(dt: number, floor: (x: number, y: number) => number) {
    this.p.forEach((q, i) => (this.lim[i] = floor(q.x, q.y - 14) - RADIUS[i]));
    const g = balance.physics.gravity * 0.8 * dt * dt;
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i], vx = (q.x - q.ox) * 0.996, vy = (q.y - q.oy) * 0.996;
      q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + g;
    }
    for (let k = 0; k < 7; k++) {
      for (const [a, b, len, st, min] of LINKS) {
        const A = this.p[a], B = this.p[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.01;
        if (min && d >= len) continue;
        const m = ((d - len) / d) * 0.5 * st;
        A.x += dx * m; A.y += dy * m; B.x -= dx * m; B.y -= dy * m;
      }
      // Geriye düşerken bel ters katlanmasın: gövde uzanır, köprü kurmaz.
      if (this.p[I.neck].x < this.p[I.hip].x) for (const n of [I.kneeN, I.kneeF, I.ankleN, I.ankleF]) {
        const A = this.p[I.neck], B = this.p[n], len = n === I.kneeN || n === I.kneeF ? 88 : 108, dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.01;
        if (d < len) { const m = ((d - len) / d) * 0.25; A.x += dx * m; A.y += dy * m; B.x -= dx * m; B.y -= dy * m; }
      }
      this.bend(I.hip, I.kneeN, I.ankleN, -1); this.bend(I.hip, I.kneeF, I.ankleF, -1);
      this.bend(I.neck, I.elbowN, I.handN, 1); this.bend(I.neck, I.elbowF, I.handF, 1);
      for (let i = 0; i < this.p.length; i++) {
        const q = this.p[i], lim = this.lim[i];
        if (q.y > lim) { q.y = lim; q.ox += (q.x - q.ox) * 0.13; if (q.oy < q.y) q.oy = q.y; }
      }
    }
  }
  /** Diz ve dirsek ters yöne kırılmasın. */
  private bend(a: number, m: number, e: number, sign: number) {
    const A = this.p[a], M = this.p[m], E = this.p[e];
    const dx = E.x - A.x, dy = E.y - A.y, l = Math.hypot(dx, dy) || 1;
    const side = (dx * (M.y - A.y) - dy * (M.x - A.x)) / l; // işaretli uzaklık
    if (side * sign >= 0) return;
    const nx = -dy / l, ny = dx / l, k = -side * 0.5;
    M.x += nx * k; M.y += ny * k; A.x -= nx * k * 0.3; A.y -= ny * k * 0.3; E.x -= nx * k * 0.3; E.y -= ny * k * 0.3;
  }
  write(b: Bones) {
    NAMES.forEach((n, i) => { const s = b[n] as Vec; s.x = this.p[i].x; s.y = this.p[i].y; });
    b.torso = Math.atan2(b.neck.x - b.hip.x, -(b.neck.y - b.hip.y));
    b.headA = Math.atan2(b.head.x - b.neck.x, -(b.head.y - b.neck.y)) - 0.14;
    const c = Math.cos(b.torso), s = Math.sin(b.torso);
    const at = (o: { x: number; y: number }, out: Vec) => { out.x = b.hip.x + o.x * c - o.y * s; out.y = b.hip.y + o.x * s + o.y * c; };
    at(RIG.shoulderN, b.shoulderN); at(RIG.shoulderF, b.shoulderF);
    b.hipN.x = b.hip.x - 3 * c; b.hipN.y = b.hip.y - 3 * s; b.hipF.x = b.hip.x + 3 * c; b.hipF.y = b.hip.y + 3 * s;
    b.footN = Math.atan2(b.kneeN.x - b.ankleN.x, -(b.kneeN.y - b.ankleN.y)); b.footF = Math.atan2(b.kneeF.x - b.ankleF.x, -(b.kneeF.y - b.ankleF.y));
    b.shield.x = b.handF.x; b.shield.y = b.handF.y;
    // Elden kayan silah ve kalkan yere yatar
    const flat = Math.cos(b.weapon) < 0 ? Math.PI : 0, w = Math.atan2(Math.sin(b.weapon - flat), Math.cos(b.weapon - flat));
    b.weapon = flat + w * 0.965; b.shieldA += (1.15 - b.shieldA) * 0.02;
  }
}
