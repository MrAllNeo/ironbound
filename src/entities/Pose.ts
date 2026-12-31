import { guards, swings, type Key } from '../data';
import { DEG, clamp, lerp, smooth } from '../core/math';
import { RIG, attach, ik } from './Skeleton';
import type { Fighter } from './Fighter';

interface Arm { hx: number; hy: number; wa: number; sx: number; sy: number; lean: number }
const arm: Arm = { hx: 0, hy: 0, wa: 0, sx: 0, sy: 0, lean: 0 };

/** motions.json içindeki anahtar pozlar arasında yumuşak geçiş. Eksik değerler duruş pozundan gelir. */
function sampleSwing(id: string, t: number, base: Arm, out: Arm) {
  const sw = swings[id], ks = sw.keys;
  let i = 0;
  while (i < ks.length - 2 && t > ks[i + 1].t) i++;
  const a = ks[i], b = ks[i + 1], u = smooth(clamp((t - a.t) / (b.t - a.t), 0, 1));
  const last = ks.length - 1;
  const get = (k: Key, n: number, p: keyof Arm) => k[p] ?? base[p] + (p === 'wa' && n === last ? sw.wrap ?? 0 : 0);
  for (const p of ['hx', 'hy', 'wa', 'sx', 'sy', 'lean'] as const) out[p] = lerp(get(a, i, p), get(b, i + 1, p), u);
}

/** Koşu adımı: ayağın bir çevrimdeki yeri. */
function foot(p: number, stride: number, lift: number, out: { x: number; y: number; a: number }) {
  p -= Math.floor(p);
  if (p < 0.46) { out.x = lerp(stride, -stride, p / 0.46); out.y = 0; out.a = lerp(-0.22, 0.42, (p / 0.46) ** 2); return; }
  const u = (p - 0.46) / 0.54;
  out.x = lerp(-stride, stride, smooth(u)); out.y = -lift * Math.sin(Math.PI * Math.pow(u, 0.8)); out.a = lerp(0.95, -0.22, smooth(u));
}
const fn = { x: 0, y: 0, a: 0 }, ff = { x: 0, y: 0, a: 0 };

/** Savaşçının o anki durumundan iskeleti kurar. Çizim de vuruş kutuları da bunu okur. */
export function solvePose(f: Fighter) {
  const b = f.bones, g = guards[f.melee.guard], run = f.runT, cr = f.crouchT, air = f.airT, bow = f.bowT;
  const base: Arm = { hx: g.hx, hy: g.hy, wa: g.wa, sx: g.sx, sy: g.sy, lean: 0 };
  const breath = Math.sin(f.time * 2.3) * (1 - run);
  base.hy += breath * 1.2 + run * Math.sin(f.phase * Math.PI * 4) * 2.5;
  base.hx += run * Math.sin(f.phase * Math.PI * 2) * 4;
  base.wa += breath * 1.5 - run * (f.melee.guard === 'high' ? 14 : 0);
  base.sy += breath * 0.8 - cr * 8;
  Object.assign(arm, base);
  if (f.swing) sampleSwing(f.swing.id, f.swing.t, base, arm);

  // --- Kalça ve gövde ---
  const stride = lerp(8, 35, run) * clamp(Math.abs(f.vx) / 300, 0.45, 1.12);
  const bob = run * Math.abs(Math.sin(f.phase * Math.PI * 2 + 0.6)) * 5;
  const back = f.vx * f.dir < -20 ? 1 : 0;
  b.hip.x = -cr * 5 - f.hurt * 5 + arm.lean * 0.18;
  b.hip.y = -(RIG.ankle + RIG.shin + RIG.thigh - 3) + breath * 0.7 - bob + cr * 37 + f.squash * 20 + run * 4 + Math.abs(f.tilt) * 12 * (1 - air);
  const aimLean = bow * -f.localAim * 0.2;
  b.torso = 0.05 + run * (back ? -0.05 : 0.2) + cr * 0.36 + arm.lean * DEG + aimLean * (1 - cr * 0.5) - f.hurt * 0.42 + air * 0.06;
  attach(b.hip, 0, -RIG.torso, b.torso, b.neck);
  const look = bow * f.localAim * 0.5 + (f.swing ? arm.lean * DEG * -0.4 : 0);
  b.headA = clamp(b.torso * 0.35 + look - f.hurt * 0.5 - cr * 0.12, -0.75, 0.75);
  attach(b.neck, RIG.head.x, RIG.head.y, b.headA, b.head);

  // --- Bacaklar ---
  attach(b.hip, -4, 1, 0, b.hipN); attach(b.hip, 4, 0, 0, b.hipF);
  const st = 13 + cr * 10 + (f.swing ? Math.max(0, arm.lean) * 0.5 : 0) + bow * 3;
  let nx = -st, ny = 0, na = 0.0, fx = st, fy = 0, fa = 0;
  if (run > 0.01) {
    foot(f.phase, stride, 21, fn); foot(f.phase + 0.5, stride, 21, ff);
    nx = lerp(nx, fn.x - 2, run); ny = fn.y * run; na = fn.a * run;
    fx = lerp(fx, ff.x + 2, run); fy = ff.y * run; fa = ff.a * run;
  }
  // Yokuşta her ayak kendi yerine basar, kalça alçak kalan ayağa yetişir.
  const tl = clamp(f.tilt, -1, 1) * (1 - air); ny += nx * tl; fy += fx * tl; na += Math.atan(tl); fa += Math.atan(tl);
  if (air > 0.01) {
    const up = clamp(-f.vy / 800, -1, 1);
    nx = lerp(nx, -16 - up * 8, air); ny = lerp(ny, -10 + up * 6, air); na = lerp(na, 0.55, air);
    fx = lerp(fx, 14 + up * 4, air); fy = lerp(fy, -20 - up * 12, air); fa = lerp(fa, 0.25, air);
  }
  ik(b.hipN, nx, ny - RIG.ankle, RIG.thigh, RIG.shin, -1, b.kneeN, b.ankleN);
  ik(b.hipF, fx, fy - RIG.ankle, RIG.thigh, RIG.shin, -1, b.kneeF, b.ankleF);
  b.footN = na; b.footF = fa;

  // --- Kollar ---
  attach(b.hip, RIG.shoulderN.x, RIG.shoulderN.y, b.torso, b.shoulderN);
  b.shoulderN.x -= f.drawT * bow * 8; b.shoulderN.y -= f.drawT * bow * 2; // yay gerilirken gövde açılır
  attach(b.hip, RIG.shoulderF.x, RIG.shoulderF.y, b.torso, b.shoulderF);
  // Vuruş nişana göre yukarı/aşağı kayar: kafaya ya da bacağa kasten vurulabilsin.
  let sa = 0;
  if (f.swing && f.swing.id !== 'throw') sa = clamp(f.localAim, -0.5, 0.5) * Math.sin(Math.PI * clamp(f.swing.t, 0, 1));
  const c = Math.cos(sa), s = Math.sin(sa);
  let hx = b.shoulderN.x + arm.hx * c - arm.hy * s, hy = b.shoulderN.y + arm.hx * s + arm.hy * c;
  let sx = b.shoulderF.x + arm.sx, sy = b.shoulderF.y + arm.sy;
  b.weapon = arm.wa * DEG + sa;
  if (bow > 0.001) {
    // Yay eli nişan yönünde, öbür el kirişi çekiyor.
    const a = f.localAim, ca = Math.cos(a), si = Math.sin(a), rest = 1 - f.aimRaise;
    const reach = 54 - rest * 16, ax = b.shoulderF.x + ca * reach, ay = b.shoulderF.y + si * reach + rest * 26;
    sx = lerp(sx, ax, bow); sy = lerp(sy, ay, bow);
    b.bow = a + rest * 0.75;
    const pull = 13 + f.drawT * 33, na2 = b.bow;
    const nxh = ax - Math.cos(na2) * pull, nyh = ay - Math.sin(na2) * pull;
    const re = f.reach; // ok almak için sadağa uzanma
    hx = lerp(hx, lerp(nxh, b.shoulderN.x - 14, re), bow); hy = lerp(hy, lerp(nyh, b.shoulderN.y - 16, re), bow);
  }
  ik(b.shoulderN, hx, hy, RIG.upper, RIG.fore, 1, b.elbowN, b.handN);
  ik(b.shoulderF, sx, sy, RIG.upper, RIG.fore, 1, b.elbowF, b.handF);
  b.shield.x = b.handF.x + 3; b.shield.y = b.handF.y + 2;
  b.shieldA = -0.05 + cr * 0.12 + f.shieldKick * -0.25;
}
