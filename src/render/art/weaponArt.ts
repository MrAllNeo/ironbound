import { bows, melees, throwns, type BowArt, type MeleeArt, type ThrownArt } from '../../data';
import type { Part, PartSet } from './fighterArt';
import { INK, Pen, dark, grainTex, lite, steelTex } from './Pen';

const STEEL = '#b4bac0', BRASS = '#c1974a', WOOD = '#8d5c35', LEATHER = '#5d3824';
const grip = (p: Pen, x0: number, x1: number, col = LEATHER) => { p.shape(`M${x0},-2.4 L${x1},-2.2 L${x1},2.2 L${x0},2.4Z`, col, { sh: 1, hi: 0.6, line: 1.2 }); for (let x = x0 + 2; x < x1; x += 2.6) p.line(`M${x},-2.2 L${x + 1.2},2.2`, 0.7, INK, 0.6); };

/** Bütün silahlar +x yönüne bakar; (0,0) elin kavradığı yerdir. Uzunluk, namlu genişliği ve renk items.json'dan gelir. */
function meleePart(a: MeleeArt, len: number): Part {
  const M = a.metal, G = a.gold ?? BRASS;
  switch (a.t) {
    case 'sword': return { box: [-20, -17, len + 24, 34], draw: (p) => {
      const w = a.w!, e = len + 1; p.shape(`M8,${-w} L${e - 15},${-w * 0.82} C${e - 9},${-w * 0.72} ${e - 4},${-w * 0.36} ${e},0 C${e - 4},${w * 0.36} ${e - 9},${w * 0.72} ${e - 15},${w * 0.82} L8,${w}Z`, M, { sh: w * 0.5, hi: w * 0.28, sx: 0, sy: -1, line: 1.4 });
      p.fill(`M9,${-w * 0.27} L${len * 0.76},${-w * 0.18} L${len * 0.76},${w * 0.18} L9,${w * 0.27}Z`, dark(M, 0.45), 0.85); p.line(`M10,${-w * 0.72} L${e - 15},${-w * 0.56}`, 0.7, '#ffffff', 0.75); grip(p, -9, 6);
      if (a.guard === 'ring') { p.line('M6,-9 a6,9 0 1 0 0.01,0', 3.4); p.line('M6,-9 a6,9 0 1 0 0.01,0', 1.7, G); }
      else if (a.guard === 'bar') p.shape('M4,-6 L8,-6 L8,6 L4,6Z', G, { sh: 1, line: 1.2 });
      else if (a.guard === 'wing') p.shape('M4,-5 C2,-12 4,-16 10,-15.6 C8,-12 9,-8 10,-5 L10,5 C9,8 8,12 10,15.6 C4,16 2,12 4,5Z', G, { sh: 1.6, line: 1.3 });
      else { const k = a.guard === 'wide' ? 13.4 : 10; p.shape(`M5,${-k} C8,${-k - 1} 9.4,${-k + 1} 9,${-k + 3} L9.4,${k - 3} C9.6,${k - 0.6} 7.4,${k + 1} 5,${k} C4.4,4 4.4,-4 5,${-k}Z`, G, { sh: 1.4, line: 1.3 }); }
      p.shape('M-8.6,-3.6 C-13,-5 -15.6,-2 -15.4,0.2 C-15.4,3 -12.6,5 -8.6,3.6Z', G, { sh: 1.4, line: 1.3 }); if (a.guard === 'wing') p.dots([[7, 0]], 1.8, '#a63a31');
    } };
    case 'falchion': return { box: [-20, -26, len + 24, 44], draw: (p) => {
      const w = a.w!, c = a.curve!, e = len + 1, fat = w > 5 ? 1.5 : 1;
      p.shape(`M8,${-w} C${e * 0.4},${-w - c * 0.15} ${e * 0.7},${-w - c * 0.5} ${e},${-c - w * 0.4} C${e * 0.93},${-c * 0.7 + w * fat} ${e * 0.7},${-c * 0.28 + w * fat} ${e * 0.45},${w * 1.05} L8,${w}Z`, M, { sh: w * 0.5, hi: w * 0.3, sx: 0, sy: -1, line: 1.4 });
      p.line(`M12,${w * 0.45} C${e * 0.5},${w * 0.5} ${e * 0.75},${-c * 0.3 + w * 0.6} ${e * 0.94},${-c * 0.8 + w * 0.3}`, 0.9, '#ffffff', 0.8); if (w > 5) p.line(`M12,${-w * 0.4} L${e * 0.6},${-w * 0.5 - c * 0.3}`, 1, INK, 0.5);
      grip(p, -13, 6, a.disc ? '#2c2a2e' : LEATHER); if (a.disc) { p.shape('M5,-6 C8,-6.6 8.6,-3 8.6,0 C8.6,3 8,6.6 5,6 C4,3 4,-3 5,-6Z', '#d8b25c', { sh: 1, line: 1.2 }); for (let x = -11; x < 4; x += 5) p.fill(`M${x},0 l2,-1.8 l2,1.8 l-2,1.800Z`, '#e8dcc0'); }
      else { p.shape('M4,-9 C8,-9 9,-6 8.6,-3 L9,6 C9,9 6,10 4,8Z', a.gold!, { sh: 1.2, line: 1.3 }); p.shape('M-13,-3 C-18,-4 -19,1 -17,4 C-15,5 -13,4 -12.6,2.600Z', a.gold!, { sh: 1.2, line: 1.2 }); }
    } };
    case 'axe': return { box: [-22, -24, len + 28, 52], draw: (p) => {
      const h = len - 8; p.shape(`M-18,-1.9 C10,-2.8 ${h * 0.6},-2.4 ${h},-2.2 L${h},2 C${h * 0.6},2.4 10,2.4 -18,2.4Z`, WOOD, { sh: 1.4, hi: 0.7, tex: grainTex(-18, -3, h + 18, 6) }); p.c.save(); p.c.translate(h - 64, 0);
      if (a.beard) { p.shape('M50,-3.4 L62,-3.8 L62,3 C64,10 69,15 75,18 C64,23 44,25 32,20 C40,16 46,12 48,3Z', M, { sh: 2.4, hi: 1.4, tex: steelTex(32, -5, 44, 30, 4) }); p.line('M35,19.6 C46,23.6 62,22 72,18', 2.4, lite(STEEL, 0.5)); p.line('M32,20 C44,25 64,23 75,18', 1.4); p.line('M50,8 q4,4 9,2 M48,12 q6,5 14,2', 1, INK, 0.5); }
      else { p.shape('M50,-3.4 L62,-3.8 L62,3 C63,9 66,14 70,17.6 C60,22 46,20.6 39,15 C45,12.6 49.6,8 50,3Z', M, { sh: 2.2, hi: 1.4, tex: steelTex(38, -5, 34, 27, 4) }); p.line('M41.6,14.6 C48,18.6 58,19.6 67,17', 2.2, lite(STEEL, 0.5)); p.line('M39,15 C46,20.6 60,22 70,17.6', 1.4); }
      p.shape('M50,-3.4 L62,-3.8 L61,-8.4 L51,-8Z', M, { sh: 1.2, line: 1.3 }); p.c.restore(); grip(p, -10, 7);
    } };
    case 'mace': return { box: [-20, -16, len + 26, 32], draw: (p) => { const h = len - 14; p.shape(`M-16,-1.9 L${h},-2.2 L${h},2.2 L-16,2.2Z`, WOOD, { sh: 1.2, line: 1.3, tex: grainTex(-16, -3, h + 16, 6) }); for (const y of [-7, 7, 0]) p.shape(`M${h - 3},${y * 0.4 - 2.6} C${h + 2},${y - 3.6} ${h + 13},${y - 3.6} ${h + 17},${y * 0.4 - 1} C${h + 13},${y + 3.6} ${h + 2},${y + 3.6} ${h - 3},${y * 0.4 + 2.6}Z`, M, { sh: 1.6, hi: 1, tex: steelTex(h - 3, -10, 20, 20, 5) }); p.dots([[h + 17, 0]], 1.8, a.gold!); grip(p, -10, 7); } };
    case 'hammer': return { box: [-20, -22, len + 28, 44], draw: (p) => { const h = len - 8; p.shape(`M-16,-2.2 L${h},-2.4 L${h},2.4 L-16,2.600Z`, WOOD, { sh: 1.4, line: 1.3, tex: grainTex(-16, -3, h + 16, 6) }); p.shape(`M${h - 7},-5 L${h + 7},-5 L${h + 8},-17 L${h - 8},-17Z`, M, { sh: 2.4, hi: 1.6, tex: steelTex(h - 8, -17, 16, 12, 3) }); p.shape(`M${h - 6},-5 L${h + 6},-5 L${h + 6},6 L${h - 6},6Z`, dark(M, 0.12), { sh: 1.8 }); p.shape(`M${h - 5},6 L${h + 5},6 L${h + 1},19 Z`, M, { sh: 1.6 }); p.dots([[h, 0]], 2, a.gold!); grip(p, -11, 7); } };
    default: return { box: [-66, -13, len + 70, 26], draw: (p) => { // mızrak
      const b = len - 26, k = a.leaf!; p.shape(`M-62,-1.8 L${b},-1.7 L${b},1.7 L-62,1.8Z`, WOOD, { sh: 1.2, hi: 0.6, line: 1.3, tex: grainTex(-62, -2, b + 62, 4) });
      p.shape(`M${b - 2},-2.6 L${b + 6},-2.2 C${b + 10},${-k} ${b + 15},${-k * 0.94} ${b + 27},0 C${b + 15},${k * 0.94} ${b + 10},${k} ${b + 6},2.2 L${b - 2},2.6Z`, M, { sh: 1.8, hi: 1, sx: 0, sy: -1, line: 1.4 }); p.line(`M${b + 6},0 L${b + 24},0`, 0.8, INK, 0.55);
      if (a.wings) p.shape(`M${b - 3},-2 C${b - 1},-7 ${b + 3},-9 ${b + 7},-10 L${b + 4},-3 L${b + 4},3 L${b + 7},10 C${b + 3},9 ${b - 1},7 ${b - 3},2Z`, BRASS, { sh: 1.2, line: 1.2 }); p.line(`M${b - 8},-2 l0,4 M${b - 5},-2 l0,4`, 1.6, a.wings ? '#a63a31' : LEATHER); grip(p, -8, 8); p.shape('M-62,-2 L-65,0 L-62,2 L-58,1.9 L-58,-1.9Z', M, { sh: 0.8, line: 1.1 });
    } };
  }
}
/** Yayın tek kolu; öbür kol aynalanır. tip: kirişin bağlandığı uç. */
export const LIMB_TIP: Record<string, { x: number; y: number }> = { short: { x: -16.4, y: -58 }, long: { x: -14, y: -60 }, recurve: { x: -13, y: -55 } };
function limbPart(a: BowArt): Part {
  return { box: [-24, -68, 38, 76], draw: (p) => {
    const g = grainTex(-22, -64, 34, 72, true, 2);
    if (a.t === 'short') { p.shape('M-2.6,4 C-1,-8 5,-20 3,-34 C1.4,-46 -7,-53 -15.6,-59 C-17,-60 -18,-58.6 -17,-57.4 C-10,-50 -3.6,-43 -2.2,-33 C-1,-20 -5,-8 -5.4,4Z', a.wood, { sh: 1.6, hi: 0.9, tex: g }); p.line('M-1.6,-14 l4.4,1.2 M0.4,-26 l4,0', 1.5, a.wrap); }
    else if (a.t === 'long') { p.shape('M-2,4 C-0.4,-14 1.4,-30 -3,-45 C-5.6,-52 -9,-56 -13,-60.6 C-14.4,-62 -16,-60.6 -15,-59 C-10.6,-52 -8,-46 -6.4,-38 C-4.4,-26 -5,-10 -5.8,4Z', a.wood, { sh: 1.6, hi: 0.9, tex: g }); p.shape('M-12,-56 C-14,-58.4 -16.4,-61 -15,-63 C-12.6,-63.6 -9.6,-59 -8.4,-56Z', '#e8dcc0', { sh: 0.8, line: 1.1 }); p.line('M-4.6,-18 l4.6,0.6 M-4.4,-20.6 l4.6,0.6', 1.1, a.wrap); }
    else { p.shape('M-2,4 C2,-6 10,-18 8,-32 C6,-42 -4,-47 -12,-53 C-14,-57 -12,-62 -7,-66 C-5,-66 -5,-64 -6,-63 C-9,-59 -9,-56 -6,-53 C4,-47 12,-42 12.6,-31 C13,-16 3,-6 1.6,4 Z', a.wood, { sh: 2, hi: 1, tex: g }); p.line('M4,-14 l6,2 M7,-22 l5.6,0.6 M6,-38 l5,-2 M-9,-51 l3,-4', 1.7, a.wrap); }
  } };
}
function thrownPart(a: ThrownArt): Part {
  const k = a.size ?? 1;
  switch (a.t) {
    case 'kunai': return { box: [-20, -8, 40, 16], draw: (p) => { p.shape('M-2,-1.6 L2,-4.6 L17,0 L2,4.6 L-2,1.6Z', a.metal!, { sh: 1.4, hi: 0.8, line: 1.3 }); p.line('M2,0 L14,0', 0.7, '#fff', 0.5); p.shape('M-12,-1.6 L-1,-1.6 L-1,1.6 L-12,1.6Z', LEATHER, { sh: 0.8, line: 1.1 }); p.line('M-15.4,-2.6 a2.6,2.6 0 1 0 0.01,0', 2.6); p.line('M-15.4,-2.6 a2.6,2.6 0 1 0 0.01,0', 1.2, STEEL); } };
    case 'star': return { box: [-14 * k, -14 * k, 28 * k, 28 * k], draw: (p) => { let d = ''; const n = a.n!; for (let i = 0; i < n * 2; i++) { const t = (i / n / 2) * 6.283, r = (i % 2 ? 4 : 12.6) * k; d += `${i ? 'L' : 'M'}${Math.cos(t) * r},${Math.sin(t) * r}`; } p.shape(d + 'Z', a.metal!, { sh: 1.6, hi: 1, line: 1.3 }); p.dots([[0, 0]], 1.6, '#3a3436'); } };
    case 'javelin': return { box: [-54, -7, 80, 14], draw: (p) => { p.shape('M-50,-1.5 L8,-1.6 L8,1.6 L-50,1.5Z', WOOD, { sh: 0.8, line: 1.2 }); p.shape('M6,-2 L12,-4.6 L24,0 L12,4.6 L6,2Z', a.metal!, { sh: 1.4, line: 1.3 }); p.shape('M-52,-1 L-48,-5 L-36,-1Z M-52,1 L-48,5 L-36,1Z', '#a63a31', { sh: 0.6, hi: 0, line: 1 }); } };
    case 'hatchet': return { box: [-24 * k, -14 * k, 46 * k, 30 * k], draw: (p) => { p.c.scale(k, k); p.shape('M-20,-1.8 L12,-2 L12,1.6 L-20,2Z', WOOD, { sh: 1, hi: 0.6, line: 1.2 }); p.shape('M4,-3.4 L13,-3.6 L14,3 C15,7 17,9.6 19,11.6 C12,14 3,12.6 -1,9 C2.6,7 4.4,4 4.4,1Z', a.metal!, { sh: 1.8, line: 1.3 }); p.line('M0.6,9 C5,12 12,12.8 17.4,11.2', 1.5, lite(STEEL, 0.3)); } };
    default: return { box: [-22 * k, -21 * k, 36 * k, 42 * k], draw: (p) => { p.c.scale(k, k); p.shape('M-17,-12 C-13,-17 -8,-15 -2,-10 C4,-5 8,-1 9,1 C8,4 4,9 -2,13 C-8,17.6 -13,18 -17,14 C-18,11.6 -16.4,10 -14,9 C-9,7 -5,4 -3,1 C-5,-2 -9,-5 -14,-7 C-17,-8.4 -18,-10 -17,-12Z', a.wood!, { sh: 2, hi: 1.2, tex: grainTex(-18, -18, 30, 36, false, 9) }); p.line('M-12.6,-13 l2,-1.6 l1.8,6 M-13,15 l2.4,1.6 l1.4,-7', 1.8, a.tip!); p.line('M5,-3 C7,0 7,2 5,4', 1.6, a.tip!); } };
  }
}
export const weaponParts: PartSet = {
  flask: { box: [-13, -16, 26, 32], draw: (p) => { p.shape('M-4,-9 L-4,-14 L4,-14 L4,-9 C13,-4 13,12 0,13 C-13,12 -13,-4 -4,-9Z', '#b76aa6', { sh: 3, hi: 1.6 }); p.shape('M-5,-15 L5,-15 L5,-11 L-5,-11Z', '#8d5c35', { sh: 1, line: 1.2 }); p.line('M-7,2 C-3,5 3,5 7,2', 1.4, '#ffffff', 0.7); } },
  ...Object.fromEntries(melees.map((m) => [m.id, meleePart(m.art, m.length)])),
  ...Object.fromEntries(bows.map((b) => [`${b.id}Limb`, limbPart(b.art)])),
  ...Object.fromEntries(throwns.map((t) => [t.id, thrownPart(t.art)])),
  bowGrip: { box: [-10, -13, 18, 26], draw: (p) => { p.shape('M-6.6,-9 C-4,-10.6 0,-10.6 1.8,-9 C1,-4 1,4 1.8,9 C0,10.6 -4,10.6 -6.6,9 C-5.8,4 -5.8,-4 -6.6,-9Z', LEATHER, { sh: 1.6 }); for (const y of [-6, -2, 2, 6]) p.line(`M-6,${y} l7.4,1`, 0.8, INK, 0.55); } },
  arrow: { box: [-62, -7, 68, 14], draw: (p) => { p.shape('M-56,-1.1 L-6,-1.1 L-6,1.1 L-56,1.1Z', '#b38a55', { sh: 0.6, hi: 0.5, line: 1 }); p.shape('M-8,-2 L-6,-3.6 L3,0 L-6,3.6 L-8,2Z', STEEL, { sh: 1, hi: 0.6, line: 1.2 }); p.shape('M-58,-1 L-54,-5 L-42,-4.4 L-39,-0.8Z', '#efe6d2', { sh: 0.8, hi: 0, line: 1 }); p.shape('M-58,1 L-54,5 L-42,4.4 L-39,0.8Z', '#b0402f', { sh: 0.8, hi: 0, line: 1 }); } },
  quiver: { box: [-14, -34, 30, 66], draw: (p) => { for (const [x, y] of [[-5, -26], [0, -29], [5, -25]]) { p.line(`M${x},${y + 14} L${x},${y}`, 1.6, '#b38a55'); p.shape(`M${x - 3},${y + 5} L${x - 3},${y - 1} L${x},${y - 4} L${x + 3},${y - 1} L${x + 3},${y + 5}Z`, '#efe6d2', { sh: 1, line: 1 }); } p.shape('M-9,-14 C-3,-11 4,-11 9,-14 C9,4 8,18 6,27 C2,30 -3,30 -6,27 C-8,18 -9,4 -9,-14Z', '#6f4329', { sh: 3 }); p.line('M-9,-8 C-3,-5 4,-5 9,-8 M-7.4,16 C-3,18.6 3,18.6 7.4,16', 2, LEATHER); p.dots([[0, -6]], 1.2, BRASS); } },
  sheath: { box: [-8, -10, 80, 20], draw: (p) => { p.shape('M-2,-4.4 L58,-3 C64,-1.6 64,1.6 58,3 L-2,4.4Z', '#583523', { sh: 1.8 }); p.shape('M-3,-5 L6,-4.6 L6,4.6 L-3,5Z', BRASS, { sh: 1.2, line: 1.2 }); p.shape('M52,-3.4 L60,-2.6 C65,-1 65,1 60,2.6 L52,3.4Z', BRASS, { sh: 1, line: 1.1 }); } },
};
