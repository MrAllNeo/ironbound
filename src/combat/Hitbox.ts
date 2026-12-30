import type { Zone } from '../data';
import { pointSeg2, segCross, segSeg2 } from '../core/math';
import { RIG, type Bones } from '../entities/Skeleton';

const R = { head: RIG.headR + 1, torso: 16, legs: 9 };
/** Zırhlı bir savaşçının üç bölgesi iskelete yapışıktır: eğilince kafa gerçekten aşağı iner. */
export interface Contact { zone: Zone; x: number; y: number }

/**
 * Yerel koordinatta (sağa bakan) bir parça hangi bölgeye değiyor?
 * Birden fazla bölgeye değerse parçanın başına en yakın olan kazanır.
 */
export function zoneAt(b: Bones, ax: number, ay: number, bx: number, by: number, pad: number, preferEnd = false): Zone | null {
  const px = preferEnd ? bx : ax, py = preferEnd ? by : ay;
  let best: Zone | null = null, bd = Infinity;
  const test = (z: Zone, d2: number, r: number, ref: number) => { if (d2 <= (r + pad) ** 2 && ref < bd) { bd = ref; best = z; } };
  test('head', pointSeg2(b.head.x, b.head.y, ax, ay, bx, by), R.head, Math.max(0, Math.hypot(px - b.head.x, py - b.head.y) - R.head));
  test('torso', segSeg2(ax, ay, bx, by, b.hip.x, b.hip.y, b.neck.x, b.neck.y + 8), R.torso, Math.max(0, Math.sqrt(pointSeg2(px, py, b.hip.x, b.hip.y, b.neck.x, b.neck.y + 8)) - R.torso));
  for (const s of ['N', 'F'] as const) {
    const k = b[`knee${s}`], h = b[`hip${s}`], n = b[`ankle${s}`];
    test('legs', segSeg2(ax, ay, bx, by, h.x, h.y, k.x, k.y), R.legs, Math.max(0, Math.sqrt(pointSeg2(px, py, h.x, h.y, k.x, k.y)) - R.legs));
    test('legs', segSeg2(ax, ay, bx, by, k.x, k.y, n.x, n.y + 8), R.legs, Math.max(0, Math.sqrt(pointSeg2(px, py, k.x, k.y, n.x, n.y + 8)) - R.legs));
  }
  return best;
}
/** Kalkanın önünden geçen parça kalkana nerede çarpar (0..1), değmezse -1. */
export function shieldCross(b: Bones, half: number, ax: number, ay: number, bx: number, by: number): number {
  const s = Math.sin(b.shieldA) * half, c = Math.cos(b.shieldA) * half;
  return segCross(ax, ay, bx, by, b.shield.x + 5 + s, b.shield.y - c, b.shield.x + 5 - s, b.shield.y + c);
}
