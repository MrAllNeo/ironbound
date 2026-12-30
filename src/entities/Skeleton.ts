import { clamp, type Vec } from '../core/math';

/** Vücut ölçüleri (dünya birimi). Çizimler de çarpışma da aynı ölçüyü kullanır. */
export const RIG = {
  ankle: 12, shin: 43, thigh: 44, torso: 56, upper: 31, fore: 30, headR: 17,
  shoulderN: { x: -5, y: -50 }, shoulderF: { x: 8, y: -49 }, head: { x: 3, y: -21 },
};
const v = (): Vec => ({ x: 0, y: 0 });

/**
 * Sağa bakan yerel koordinatta iskelet. (0,0) = ayak hizası, y yukarı doğru eksi.
 * N = izleyiciye yakın taraf (silah eli), F = uzak taraf (kalkan / yay eli).
 */
export class Bones {
  hip = v(); neck = v(); head = v();
  shoulderN = v(); elbowN = v(); handN = v();
  shoulderF = v(); elbowF = v(); handF = v();
  hipN = v(); kneeN = v(); ankleN = v();
  hipF = v(); kneeF = v(); ankleF = v();
  shield = v();
  torso = 0; headA = 0; weapon = 0; shieldA = 0; footN = 0; footF = 0; bow = 0;
}

/** İki kemikli kol/bacak çözümü: uç hedefe uzanır, dirsek/diz `bend` yönüne kırılır. */
export function ik(a: Vec, tx: number, ty: number, l1: number, l2: number, bend: number, mid: Vec, end: Vec) {
  let dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 0.001;
  const m = clamp(d, Math.abs(l1 - l2) + 1, l1 + l2 - 0.5);
  dx *= m / d; dy *= m / d; d = m;
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const ang = Math.atan2(dy, dx) + Math.acos(c) * bend;
  mid.x = a.x + Math.cos(ang) * l1; mid.y = a.y + Math.sin(ang) * l1;
  end.x = a.x + dx; end.y = a.y + dy;
}
/** Yerel noktayı açıyla döndürüp başka bir noktaya ekler. */
export function attach(o: Vec, x: number, y: number, a: number, out: Vec) {
  const c = Math.cos(a), s = Math.sin(a);
  out.x = o.x + x * c - y * s; out.y = o.y + x * s + y * c;
}
