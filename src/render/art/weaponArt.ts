import type { Part, PartSet } from './fighterArt';
import { INK, Pen, dark, grainTex, lite, steelTex } from './Pen';

const STEEL = '#b4bac0', IRON = '#80868e', BRASS = '#c1974a', WOOD = '#8d5c35', LEATHER = '#5d3824';
const grip = (p: Pen, x0: number, x1: number) => { p.shape(`M${x0},-2.4 L${x1},-2.2 L${x1},2.2 L${x0},2.4Z`, LEATHER, { sh: 1, hi: 0.6, line: 1.2 }); for (let x = x0 + 2; x < x1; x += 2.6) p.line(`M${x},-2.2 L${x + 1.2},2.2`, 0.7, INK, 0.6); };

/** Bütün silahlar +x yönüne bakar; (0,0) elin kavradığı yerdir. */
export const weaponParts: PartSet = {
  sword: { box: [-20, -14, 104, 28], draw: (p) => {
    p.shape('M8,-3.4 L66,-2.7 C72,-2.4 77,-1.2 81,0 C77,1.2 72,2.4 66,2.7 L8,3.4Z', STEEL, { sh: 1.6, hi: 0.9, sx: 0, sy: -1, line: 1.4 });
    p.fill('M9,-0.9 L62,-0.6 L62,0.6 L9,0.9Z', dark(STEEL, 0.45), 0.85); p.line('M10,-2.4 L66,-1.9', 0.7, '#ffffff', 0.75);
    grip(p, -9, 6); p.shape('M5,-10 C8,-11 9.4,-9 9,-7 L9.4,7 C9.6,9.4 7.4,11 5,10 C4.4,4 4.4,-4 5,-10Z', BRASS, { sh: 1.4, line: 1.3 });
    p.shape('M-8.6,-3.6 C-13,-5 -15.6,-2 -15.4,0.2 C-15.4,3 -12.6,5 -8.6,3.6Z', BRASS, { sh: 1.4, line: 1.3 });
  } },
  axe: { box: [-22, -22, 98, 46], draw: (p) => {
    p.shape('M-18,-1.9 C10,-2.8 40,-2.4 64,-2.2 L64,2 C40,2.4 10,2.4 -18,2.4Z', WOOD, { sh: 1.4, hi: 0.7, tex: grainTex(-18, -3, 82, 6) });
    p.shape('M50,-3.4 L62,-3.8 L62,3 C63,9 66,14 70,17.6 C60,22 46,20.6 39,15 C45,12.6 49.6,8 50,3Z', IRON, { sh: 2.2, hi: 1.4, tex: steelTex(38, -5, 34, 27, 4) });
    p.line('M41.6,14.6 C48,18.6 58,19.6 67,17', 2.2, lite(STEEL, 0.5)); p.line('M39,15 C46,20.6 60,22 70,17.6', 1.4);
    p.shape('M50,-3.4 L62,-3.8 L61,-8.4 L51,-8Z', IRON, { sh: 1.2, line: 1.3 }); grip(p, -10, 7);
  } },
  spear: { box: [-66, -10, 178, 20], draw: (p) => {
    p.shape('M-62,-1.8 L82,-1.7 L82,1.7 L-62,1.8Z', WOOD, { sh: 1.2, hi: 0.6, line: 1.3, tex: grainTex(-62, -2, 144, 4) });
    p.shape('M80,-2.6 L88,-2.2 C92,-6.4 97,-6 109,0 C97,6 92,6.4 88,2.2 L80,2.6Z', STEEL, { sh: 1.8, hi: 1, sx: 0, sy: -1, line: 1.4 }); p.line('M88,0 L106,0', 0.8, INK, 0.55);
    p.line('M74,-2 l0,4 M77,-2 l0,4', 1.6, LEATHER); grip(p, -8, 8); p.shape('M-62,-2 L-65,0 L-62,2 L-58,1.9 L-58,-1.9Z', IRON, { sh: 0.8, line: 1.1 });
  } },
  // Yayın kabzası ve tek kolu; öbür kol aynalanır. Kollar kiriş çekildikçe eğilir.
  shortbowLimb: { box: [-22, -66, 34, 74], draw: (p) => {
    p.shape('M-2.6,4 C-1,-8 5,-20 3,-34 C1.4,-46 -7,-53 -15.6,-59 C-17,-60 -18,-58.6 -17,-57.4 C-10,-50 -3.6,-43 -2.2,-33 C-1,-20 -5,-8 -5.4,4Z', WOOD, { sh: 1.6, hi: 0.9, tex: grainTex(-20, -62, 30, 70, true, 2) });
    p.line('M-1.6,-14 l4.4,1.2 M0.4,-26 l4,0', 1.5, LEATHER);
  } },
  longbowLimb: { box: [-22, -66, 34, 74], draw: (p) => {
    p.shape('M-2,4 C-0.4,-14 1.4,-30 -3,-45 C-5.6,-52 -9,-56 -13,-60.6 C-14.4,-62 -16,-60.6 -15,-59 C-10.6,-52 -8,-46 -6.4,-38 C-4.4,-26 -5,-10 -5.8,4Z', '#b98246', { sh: 1.6, hi: 0.9, tex: grainTex(-20, -62, 30, 70, true, 6) });
    p.shape('M-12,-56 C-14,-58.4 -16.4,-61 -15,-63 C-12.6,-63.6 -9.6,-59 -8.4,-56Z', '#e8dcc0', { sh: 0.8, line: 1.1 }); p.line('M-4.6,-18 l4.6,0.6 M-4.4,-20.6 l4.6,0.6', 1.1, BRASS);
  } },
  bowGrip: { box: [-10, -13, 18, 26], draw: (p) => { p.shape('M-6.6,-9 C-4,-10.6 0,-10.6 1.8,-9 C1,-4 1,4 1.8,9 C0,10.6 -4,10.6 -6.6,9 C-5.8,4 -5.8,-4 -6.6,-9Z', LEATHER, { sh: 1.6 }); for (const y of [-6, -2, 2, 6]) p.line(`M-6,${y} l7.4,1`, 0.8, INK, 0.55); } },
  arrow: { box: [-62, -7, 68, 14], draw: (p) => {
    p.shape('M-56,-1.1 L-6,-1.1 L-6,1.1 L-56,1.1Z', '#b38a55', { sh: 0.6, hi: 0.5, line: 1 });
    p.shape('M-8,-2 L-6,-3.6 L3,0 L-6,3.6 L-8,2Z', STEEL, { sh: 1, hi: 0.6, line: 1.2 });
    p.shape('M-58,-1 L-54,-5 L-42,-4.4 L-39,-0.8Z', '#efe6d2', { sh: 0.8, hi: 0, line: 1 }); p.shape('M-58,1 L-54,5 L-42,4.4 L-39,0.8Z', '#b0402f', { sh: 0.8, hi: 0, line: 1 });
  } },
  quiver: { box: [-14, -34, 30, 66], draw: (p) => {
    for (const [x, y] of [[-5, -26], [0, -29], [5, -25]]) { p.line(`M${x},${y + 14} L${x},${y}`, 1.6, '#b38a55'); p.shape(`M${x - 3},${y + 5} L${x - 3},${y - 1} L${x},${y - 4} L${x + 3},${y - 1} L${x + 3},${y + 5}Z`, '#efe6d2', { sh: 1, line: 1 }); }
    p.shape('M-9,-14 C-3,-11 4,-11 9,-14 C9,4 8,18 6,27 C2,30 -3,30 -6,27 C-8,18 -9,4 -9,-14Z', '#6f4329', { sh: 3 }); p.line('M-9,-8 C-3,-5 4,-5 9,-8 M-7.4,16 C-3,18.6 3,18.6 7.4,16', 2, LEATHER); p.dots([[0, -6]], 1.2, BRASS);
  } },
  sheath: { box: [-8, -10, 80, 20], draw: (p) => { p.shape('M-2,-4.4 L58,-3 C64,-1.6 64,1.6 58,3 L-2,4.4Z', '#583523', { sh: 1.8 }); p.shape('M-3,-5 L6,-4.6 L6,4.6 L-3,5Z', BRASS, { sh: 1.2, line: 1.2 }); p.shape('M52,-3.4 L60,-2.6 C65,-1 65,1 60,2.6 L52,3.4Z', BRASS, { sh: 1, line: 1.1 }); } },
  kunai: { box: [-20, -8, 40, 16], draw: (p) => {
    p.shape('M-2,-1.6 L2,-4.6 L17,0 L2,4.6 L-2,1.6Z', IRON, { sh: 1.4, hi: 0.8, line: 1.3 }); p.line('M2,0 L14,0', 0.7, '#fff', 0.5); p.shape('M-12,-1.6 L-1,-1.6 L-1,1.6 L-12,1.6Z', LEATHER, { sh: 0.8, line: 1.1 });
    p.line('M-15.4,-2.6 a2.6,2.6 0 1 0 0.01,0', 2.6); p.line('M-15.4,-2.6 a2.6,2.6 0 1 0 0.01,0', 1.2, STEEL);
  } },
  boomerang: { box: [-22, -20, 44, 40], draw: (p) => {
    p.shape('M-17,-12 C-13,-17 -8,-15 -2,-10 C4,-5 8,-1 9,1 C8,4 4,9 -2,13 C-8,17.6 -13,18 -17,14 C-18,11.6 -16.4,10 -14,9 C-9,7 -5,4 -3,1 C-5,-2 -9,-5 -14,-7 C-17,-8.4 -18,-10 -17,-12Z', WOOD, { sh: 2, hi: 1.2, tex: grainTex(-18, -18, 30, 36, false, 9) });
    p.line('M-12.6,-13 l2,-1.6 l1.8,6 M-13,15 l2.4,1.6 l1.4,-7', 1.8, '#a8372c'); p.line('M5,-3 C7,0 7,2 5,4', 1.6, '#e2d4ae');
  } },
  hatchet: { box: [-24, -14, 44, 30], draw: (p) => {
    p.shape('M-20,-1.8 L12,-2 L12,1.6 L-20,2Z', WOOD, { sh: 1, hi: 0.6, line: 1.2 }); p.shape('M4,-3.4 L13,-3.6 L14,3 C15,7 17,9.6 19,11.6 C12,14 3,12.6 -1,9 C2.6,7 4.4,4 4.4,1Z', IRON, { sh: 1.8, line: 1.3 }); p.line('M0.6,9 C5,12 12,12.8 17.4,11.2', 1.5, STEEL);
  } },
} satisfies Record<string, Part>;
