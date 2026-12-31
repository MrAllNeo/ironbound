import type { Armor, Shield, Team } from '../../data';
import { INK, Pen, dark, grainTex, lite, mailTex, mix, quiltTex, rgba, steelTex } from './Pen';

/** Bir çizim parçası: [sol, üst, genişlik, yükseklik] kutusu; (0,0) her zaman eklem noktasıdır. */
export interface Part { box: [number, number, number, number]; draw: (p: Pen) => void }
export type PartSet = Record<string, Part>;

const STEEL = '#a4abb2', IRON = '#7d838b', LEATHER = '#77492c', LEATHER_D = '#4e2f21', BRASS = '#c1974a', LINEN = '#dfd0ac', WOOD = '#946239';
export const TEAM: Record<Team, { cloth: string; deep: string; trim: string }> = {
  blue: { cloth: '#3b6592', deep: '#274566', trim: '#e2d4ae' }, red: { cloth: '#a63a31', deep: '#70231f', trim: '#e6cf9c' },
  gold: { cloth: '#c9922e', deep: '#8a5d1c', trim: '#fbeecb' }, green: { cloth: '#4f7d43', deep: '#32552c', trim: '#e6dfae' },
};

/** Boyahanede boyanmış zırh: kumaş rengi tam tutar, çelik yalnız tonunu alır. */
export function dyed(a: Armor, col: string): Armor {
  if (!col) return a; const k = a.look.base === 'plate' ? 0.5 : a.look.base === 'mail' ? 0.45 : 0.82, L = a.look;
  return { ...a, look: { ...L, main: mix(L.main, col, k), sleeve: mix(L.sleeve, col, k * (L.base === 'tunic' ? 0.35 : 0.8)), trouser: L.base === 'plate' ? mix(L.trouser, col, k * 0.8) : L.trouser } };
}
/** Zırhın çizim tarifi: items.json içindeki `look`. */
export interface Look { base: 'tunic' | 'padded' | 'mail' | 'plate'; main: string; sleeve: string; trouser: string; boot: string; helm: string; cloth: 'scarf' | 'cape'; extra: string[] }
export interface Face { skin: string; shade: string; hair: string; style: string; eye: string; beard: number }
const has = (L: Look, k: string) => L.extra.includes(k);
const trimOf = (L: Look) => (has(L, 'gilt') ? '#d2ab55' : BRASS);
const gloveOf = (L: Look) => (L.base === 'plate' ? L.sleeve : L.base === 'mail' ? '#5f3d2a' : L.base === 'padded' ? (has(L, 'platearm') ? L.sleeve : '#6d4630') : '');

const THIGH = 'M-9.5,-7 C-13,6 -11,26 -7.5,43 C-5,49 5,49 7.5,44 C11,28 12.5,8 9.5,-6 C5,-12 -5,-12 -9.5,-7Z';
const SHIN = 'M-7,-5 C-12.5,8 -10.5,24 -6,41 C-4,45 4,45 5.5,41 C7.5,24 8.5,8 7,-4 C4,-9 -4,-9 -7,-5Z';
const FOOT = 'M-7,-9 C-3,-11 3,-11 6.5,-8 C8,-2 14,0 20,4 C23.5,6.5 23.5,10 22.5,12 L-8,12 C-10,6 -9,-3 -7,-9Z';
const UPPER = 'M-7.5,-5 C-10,6 -9,18 -6.5,31 C-4,35 4,35 6,31 C8.5,18 9,6 7,-5 C4,-10 -4,-10 -7.5,-5Z';
const FORE = 'M-6,-4 C-8.5,5 -7,14 -4.8,23 L4.8,23 C7,14 7.8,5 6,-4 C3,-8 -3,-8 -6,-4Z';

function hand(p: Pen, col: string) {
  // Kabzayı saran yumruk
  p.shape('M-6,21 C-7.5,25 -7.5,32 -4.5,36 C-1,38.5 5,37.5 7,34 C8.6,30 8,24 5.5,21 C2,19 -3,19 -6,21Z', col, { sh: 2, hi: 1.2 });
  p.line('M1.5,24.5 C4,24 6.5,24.6 7.4,25.6 M1.8,28 C4.5,27.6 7,28 8,28.8 M1.8,31.4 C4.3,31.2 6.4,31.6 7.4,32.2', 0.9, INK, 0.75);
  p.line('M-3.5,24 C-1.5,26 -1,29 -2,32', 0.9, INK, 0.5);
}
const legs = (L: Look): PartSet => {
  const STEEL = L.trouser, BRASS = trimOf(L), kind = L.base === 'plate' || (L.base === 'padded' && has(L, 'platearm')) ? 'plate' : L.base === 'mail' ? 'mail' : 'cloth', plateFoot = kind === 'plate' && L.boot !== '#5b3a28';
  return {
    thigh: { box: [-17, -16, 34, 70], draw: (p) => {
      if (kind === 'mail') p.shape(THIGH, L.trouser, { tex: mailTex(-15, -14, 30, 64) });
      else if (kind === 'plate') {
        p.shape(THIGH, '#5a4a3d', { tex: mailTex(-15, -14, 30, 64) });
        p.shape('M-7,-2 C-9,10 -8,26 -6,40 C-1,44 6,43 8.5,39 C11.5,26 12,8 9.5,-3 C4,-7 -3,-6 -7,-2Z', STEEL, { tex: steelTex(-10, -6, 23, 50, 2) });
        p.line('M3,-3 C5,12 4.5,28 3,41', 1, INK, 0.55); p.dots([[-4, 2], [-4.5, 34]], 0.9, BRASS);
      } else {
        p.shape(THIGH, L.trouser); p.line('M-4,2 C-2,12 -4,22 -2,32 M4,10 C3,20 5,28 3,38', 0.8, INK, 0.32);
        if (L.base === 'padded') p.line('M-9,30 L8,33', 1, INK, 0.4);
      }
    } },
    shin: { box: [-17, -16, 34, 66], draw: (p) => {
      if (kind === 'plate') {
        p.shape(SHIN, STEEL, { tex: steelTex(-12, -8, 22, 54, 5) }); p.line('M3.6,2 C5,14 3.5,30 2.5,42', 1, INK, 0.55);
        p.shape('M-8.6,30 C-3,33 3,33 6.8,30.5 L6.2,34 C2,37 -3.5,37 -7.6,34Z', LEATHER, { sh: 1, line: 1.1 });
        // Dizlik
        p.shape('M-8,-6 C-6,-12 5,-13 9,-7 C12.5,-2 11,5 6.5,8 C1,10 -5,8.5 -8,4 C-9.5,0 -9.4,-3 -8,-6Z', lite(STEEL, 0.12), { tex: steelTex(-10, -12, 24, 22, 9) });
        p.line('M-6,-1 C0,-3 6,-3 10,-1', 1, INK, 0.6); p.dots([[2, 3.6]], 1, BRASS); return;
      }
      p.shape(SHIN, kind === 'mail' ? L.trouser : mix(L.trouser, '#000000', 0.06), kind === 'mail' ? { tex: mailTex(-15, -12, 30, 60) } : {});
      if (kind === 'mail') { // Zincir üstüne deri dizlik
        p.shape('M-7,-6 C-4,-10 5,-10 8,-5 C10,0 8,6 4,7.5 C-1,8.5 -6,6 -7.5,1Z', LEATHER, { sh: 2 }); p.dots([[1.5, -1]], 1.3, IRON);
      }
      // Çizme konçu
      const top = L.base === 'tunic' ? 14 : 9;
      p.shape(`M-10.6,${top} C-5,${top + 3} 4,${top + 3} 8,${top - 1} C8,${top + 14} 7,34 5.8,43 C3,46 -4,46 -6.4,43 C-9.5,32 -11,${top + 12} -10.6,${top}Z`, L.boot, { sh: 3 });
      p.line(`M-10.4,${top + 5} C-5,${top + 8} 4,${top + 8} 8,${top + 4}`, 0.9, INK, 0.6);
      p.line('M-9,33 C-4,35.5 3,35.5 6.4,32.5', 1.6, dark(L.boot, 0.5)); p.dots([[2.6, 34.4]], 1.1, BRASS);
    } },
    foot: { box: [-14, -15, 42, 31], draw: (p) => {
      if (plateFoot) {
        p.shape(FOOT, L.boot, { tex: steelTex(-10, -10, 34, 24, 4) });
        p.line('M7,-6 C5,-1 5,5 6,11 M12,-1 C10.4,3 10.4,8 11,11.6 M17,2.4 C15.6,5 15.4,9 16,11.6', 1, INK, 0.7); p.line('M-8,11.4 L22,11.4', 1.6, INK);
      } else {
        p.shape(FOOT, L.boot, { sh: 2.6 }); p.fill('M-8.6,8.6 L22.8,8.6 L22.4,12 L-8,12Z', dark(L.boot, 0.6)); p.line('M-8.4,8.6 L22.6,8.6', 0.8, INK, 0.7);
        p.line('M6,-6 C8,-1 10,1 13,2.5', 0.9, INK, 0.4);
      }
    } },
  };
};
/** Kürk: üst üste binen kısa tutamlar */
function fluff(p: Pen, x: number, y: number, rx: number, ry: number, col: string) {
  let d = ''; const n = 13; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, X = x + Math.cos(a) * rx, Y = y + Math.sin(a) * ry; d += i ? `Q${x + Math.cos(a - 0.24) * rx * 1.32},${y + Math.sin(a - 0.24) * ry * 1.32} ${X},${Y}` : `M${X},${Y}`; }
  p.shape(d + 'Z', col, { sh: 3 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.25 + (i % 3) * 0.22; p.line(`M${x + Math.cos(a) * rx * r},${y + Math.sin(a) * ry * r} q2,2 1,6`, 0.9, INK, 0.45); }
}
const arms = (L: Look, skin: string, skinD: string): PartSet => {
  const STEEL = L.sleeve, BRASS = trimOf(L), SKIN = skin, SKIN_D = skinD, plateArm = L.base === 'plate' || has(L, 'platearm'), glove = gloveOf(L) || (has(L, 'long') ? '#5f3d2a' : skin);
  return {
    upper: { box: [-15, -14, 30, 54], draw: (p) => {
      if (L.base === 'mail' && !plateArm) p.shape(UPPER, L.sleeve, { tex: mailTex(-13, -12, 26, 50) });
      else if (plateArm) { p.shape(UPPER, '#5a4a3d', { tex: mailTex(-13, -12, 26, 50) }); p.shape('M-7.6,8 C-8.5,16 -7.5,24 -6,31 C-2,34 3,34 6,31 C8,23 8.5,15 7.6,8 C3,5 -3,5 -7.6,8Z', STEEL, { tex: steelTex(-9, 5, 18, 29, 7) }); p.line('M-7.6,14 C-2,16 3,16 8,14', 0.9, INK, 0.5); }
      else if (L.base === 'padded') { p.shape(UPPER, L.sleeve, { tex: quiltTex(-14, -12, 28, 50, 7) }); }
      else { p.shape(UPPER, L.sleeve); p.line('M-4,3 C-3,12 -5,20 -3,28 M3,8 C2,16 4,22 2,30', 0.8, INK, 0.32); }
    } },
    fore: { box: [-13, -12, 26, 54], draw: (p) => {
      if (L.base === 'tunic' && !has(L, 'long')) { // Sıvanmış kol, deri bileklik
        p.shape(FORE, SKIN, { sh: 2.4 }); p.line('M-2.5,6 C-3,11 -2.4,15 -1.6,19', 0.8, SKIN_D, 0.8);
        p.shape('M-7.8,-5 C-3,-9.5 4,-9.5 7.8,-4.6 C9,-1 8.8,3 7.8,5.6 C3,8 -3,8 -7.8,5.4 C-9,2 -9,-2 -7.8,-5Z', L.sleeve, { sh: 2 }); p.line('M-7.4,2 C-2,4.6 3,4.6 7.8,2', 0.8, INK, 0.45);
        p.shape('M-6.4,12 C-2,14 2.6,14 6.6,12 L5.6,21.5 C2,23.4 -2,23.4 -5.4,21.5Z', LEATHER, { sh: 1.6 }); p.line('M-6,17 C-2,18.8 2,18.8 6,17', 0.8, INK, 0.6);
      } else if (!plateArm && (L.base === 'padded' || L.base === 'tunic')) {
        p.shape(FORE, L.sleeve, L.base === 'padded' ? { tex: quiltTex(-10, -8, 22, 34, 7) } : {});
        p.shape('M-7.4,13 C-2,15.6 3,15.6 7.6,13 L6.6,23 C2,25 -2,25 -6,23Z', glove, { sh: 1.8 });
      } else if (!plateArm) {
        p.shape(FORE, L.sleeve, { tex: mailTex(-11, -10, 24, 36) });
        p.shape('M-7.2,4 C-2,6.4 3,6.4 7.8,4 L6.4,21.6 C2,23.6 -2,23.6 -5.8,21.6Z', LEATHER, { sh: 2 }); p.line('M-6.8,9 C-2,11 3,11 7.4,9 M-6.2,16 C-2,18 3,18 6.8,16', 1.3, dark(LEATHER, 0.55)); p.dots([[2, 10.6], [2, 17.4]], 0.9, BRASS);
      } else {
        p.shape(FORE, STEEL, { tex: steelTex(-9, -8, 18, 32, 3) }); p.line('M2.6,-4 C3.6,6 3,14 2.2,22', 0.9, INK, 0.5);
        p.shape('M-7,-6 C-2,-9.5 4,-9 7,-5 C9,-1 7.6,4 4,5.4 C-1,6.6 -6,4.6 -7.6,0.6Z', lite(STEEL, 0.1), { sh: 2, tex: steelTex(-9, -9, 18, 16, 6) });
        p.shape('M-7.4,15 C-2,17.6 3,17.6 7.8,15 L6.4,23 C2,25 -2,25 -5.8,23Z', STEEL, { sh: 1.6 });
      }
      hand(p, glove);
      if (plateArm) p.line('M-6,26 C-2,27.6 2,27.6 7,26', 0.8, INK, 0.5);
    } },
    pauldron: { box: [-18, -18, 36, 40], draw: (p) => {
      if (plateArm) {
        for (const [y, w] of [[8, 9.5], [2, 11.5]] as const) p.shape(`M${-w},${y - 4} C${-w - 1},${y + 3} ${-w + 1},${y + 7} ${-w + 3},${y + 8} C-3,${y + 11} 4,${y + 11} ${w - 2},${y + 8} C${w + 1},${y + 3} ${w + 1},${y - 1} ${w},${y - 4}Z`, STEEL, { sh: 2, tex: steelTex(-12, y - 6, 24, 18, y + 3) });
        p.shape('M-13,3 C-15,-7 -8,-15 1,-15 C10,-15 15,-7 13,3 C8,7.5 -8,7.5 -13,3Z', lite(STEEL, 0.08), { sh: 3.4, tex: steelTex(-15, -16, 30, 24, 8) });
        p.line('M-12,0 C-6,4 6,4 12,0', 1, INK, 0.5); p.dots([[-9, -1], [9, -1], [0, 2.2]], 1.1, BRASS);
      } else if (has(L, 'fur')) {
        fluff(p, 0, -2, 13, 12, '#8a745a');
      } else if (L.base === 'mail') {
        p.shape('M-11,8 C-13,-4 -8,-13 0,-13.5 C8,-13.5 12.5,-5 10.5,8 C5,11.5 -5,11.5 -11,8Z', LEATHER, { sh: 3 }); p.line('M-10.8,4 C-5,7.4 5,7.4 10.6,4', 0.9, INK, 0.6); p.dots([[-7, 0], [0, 1.8], [7, 0]], 1, IRON);
      } else if (L.base === 'padded') {
        p.shape('M-9,12 C-12.5,-2 -8,-12.5 0,-13 C8,-13 12,-3 8.6,12Z', L.sleeve, { sh: 3, line: 0, tex: quiltTex(-14, -14, 28, 28, 7) }); p.line('M-9,12 C-12.5,-2 -8,-12.5 0,-13 C8,-13 12,-3 8.6,12', 1.5);
      } else { p.shape('M-8.4,11 C-11.5,-2 -8,-11.5 0,-12 C8,-12 11,-2 8,11Z', L.sleeve, { sh: 2.6, line: 0 }); p.line('M-8.4,11 C-11.5,-2 -8,-11.5 0,-12 C8,-12 11,-2 8,11', 1.5); p.line('M-6,-4 C-2,0 3,0 6,-3', 0.8, INK, 0.3); }
    } },
  };
};
const TORSO = 'M-13,5 C-15,-8 -20,-24 -19.5,-39 C-19,-51 -11,-58 -1,-58.5 C10,-59 18,-52 19.5,-41 C21,-27 17,-10 14.5,5 C6,9 -6,9 -13,5Z';
function belt(p: Pen, y = 1) {
  p.shape(`M-14.6,${y - 3.6} C-5,${y + 0.6} 6,${y + 0.6} 15.6,${y - 3.8} L15,${y + 2.8} C6,${y + 7} -5,${y + 7} -14.2,${y + 2.8}Z`, LEATHER_D, { sh: 1.4, hi: 1 });
  p.shape(`M5,${y - 2.6} L12,${y - 4} L12,${y + 4.4} L5,${y + 6}Z`, BRASS, { sh: 1.4, hi: 0.8, line: 1.2 }); p.line(`M7.4,${y - 0.8} L9.8,${y - 1.2} L9.8,${y + 2.6} L7.4,${y + 3.2}Z`, 0.9, INK, 0.7);
}
const body = (L: Look, t: Team): PartSet => {
  const T = TEAM[t], STEEL = L.main, BRASS = trimOf(L), M = L.main, fur = has(L, 'fur'), long = has(L, 'long');
  const emblem = (p: Pen, y: number) => { const d = `M-3,${y} L11,${y} C13,${y} 15,${y + 1} 15.6,${y + 2.4} C12,${y + 3.4} 10,${y + 5} 9.4,${y + 7} L7.4,${y + 7} L7.4,${y + 10} L10.4,${y + 13} L0,${y + 13} L2.6,${y + 10} L2.6,${y + 7} C0,${y + 7} -2.4,${y + 4} -3,${y}Z`; p.fill(d, T.trim); p.line(d, 0.8, INK, 0.8); };
  const len = L.base === 'plate' ? 22 : L.base === 'mail' ? 33 : long ? 44 : L.base === 'padded' ? 26 : has(L, 'apron') ? 30 : 25;
  return {
    torso: { box: [-26, -66, 54, 80], draw: (p) => {
      if (L.base === 'tunic') {
        p.shape(TORSO, long ? M : L.sleeve, { sh: 4 }); p.line('M-14,-40 C-11,-30 -14,-20 -11,-8 M12,-48 C15,-40 14,-34 16,-28', 0.9, INK, 0.3);
        if (has(L, 'apron')) { // Demirci önlüğü
          p.shape('M-7,-42 C0,-40 9,-40 15.6,-43 C18,-28 16,-10 14.6,6 C6,9.6 -4,9.6 -12,6 C-12,-10 -10,-28 -7,-42Z', M, { sh: 3.4, tex: grainTex(-14, -46, 34, 60, true, 8) });
          p.line('M-7,-42 C-9,-50 -7,-55 -5,-58 M15.4,-43 C15,-50 11,-55 8,-58', 3, LEATHER_D); p.line('M-7,-42 C-9,-50 -7,-55 -5,-58 M15.4,-43 C15,-50 11,-55 8,-58', 1.2, LEATHER);
          p.stitch('M-5,-39.4 C1,-37.6 8,-37.6 13.8,-40', LINEN); p.dots([[-5, -40], [13.4, -41]], 1.3, BRASS);
          p.shape('M0,-26 L12,-27 L11.4,-14 C8,-12.4 4,-12.4 0.6,-13.4Z', dark(M, 0.1), { sh: 1.6, line: 1 }); p.line('M4,-27 L3.6,-33 M7,-27 L8,-34', 1.8, IRON); p.line('M3.6,-33 l0,-2 M8,-34 l0.6,-2', 2.6, WOOD);
        } else if (has(L, 'vest')) { // Bağcıklı deri yelek
          p.shape('M-14,-52 C-6,-46 6,-46 14,-52 C19,-40 17,-14 14.8,5 C6,9 -5,9 -13,5 C-15,-12 -18,-38 -14,-52Z', M, { sh: 4, tex: grainTex(-18, -54, 38, 62, true, 4) });
          p.line('M6,-47 C8,-30 8,-12 6,6', 1.4, INK, 0.75); for (let y = -42; y < 0; y += 8) p.line(`M3,${y} L11,${y + 5} M11,${y} L3,${y + 5}`, 1.1, LINEN); p.stitch('M-12,-46 C-14,-30 -13,-12 -11,3', LINEN, 0.6);
        } else { p.shape('M4,-58 C7,-40 7,-16 5,7 L11,6 C14,-18 13,-40 11,-56Z', T.cloth, { sh: 1.6, line: 1.1 }); p.line('M-8,-46 C-6,-34 -9,-20 -7,-6 M0,-44 C1,-30 -1,-18 0,-4', 1, INK, 0.35); }
        belt(p);
      } else if (L.base === 'padded') {
        const riv = has(L, 'rivets'); p.shape(TORSO, M, { sh: 4.6, tex: riv ? grainTex(-24, -62, 50, 74, true, 7) : quiltTex(-24, -62, 50, 74, 9) });
        if (riv) { for (let y = -50; y < 4; y += 10) { p.line(`M-19,${y - 2} C-6,${y + 4} 8,${y + 4} 20,${y - 2}`, 1, INK, 0.45); p.dots([-13, -6, 1, 13].map((x) => [x, y + 5.4 - Math.abs(x) * 0.12]), 1, BRASS); } }
        p.shape('M3,-58 C6,-40 6,-18 4,7 L8.6,6.4 C11,-18 11,-40 8.6,-57Z', T.cloth, { sh: 1.4, line: 1.1 }); for (const y of [-46, -36, -26, -16]) p.dots([[7.4, y]], 1.4, BRASS);
        if (!riv) { p.shape('M-15,-55 C-8,-48 0,-28 13,-14 L10,-9 C-4,-22 -12,-40 -19.6,-48Z', LEATHER, { sh: 1.6 }); p.stitch('M-15,-51 C-8,-42 0,-26 11,-13', LINEN, 0.6); }
        belt(p);
      } else if (L.base === 'mail') {
        p.shape(TORSO, M, { sh: 4, tex: mailTex(-24, -62, 50, 74) });
        if (has(L, 'emblem')) { p.shape('M-12,-56 C-4,-52 7,-52 13,-55 C17,-40 16,-14 14.8,5 C6,9 -5,9 -12.6,5 C-13,-14 -15,-38 -12,-56Z', T.cloth, { sh: 4 }); p.line('M-6,-46 C-5,-34 -8,-20 -6,-6 M10,-40 C9,-28 12,-20 10,-8', 0.9, INK, 0.3); emblem(p, -38); }
        else { p.shape('M-16,-54 C-8,-44 4,-24 15,-12 L12,-4 C-2,-18 -14,-34 -20,-44Z', LEATHER, { sh: 1.8 }); p.shape('M12,-55 C6,-44 -6,-24 -14,-12 L-12,-4 C0,-18 12,-32 19,-44Z', LEATHER, { sh: 1.8 }); p.shape('M-3,-30 a5.4,6 0 1 0 0.01,0Z', IRON, { sh: 1.6 }); }
        belt(p);
      } else {
        p.shape(TORSO, '#5a4a3d', { tex: mailTex(-24, -62, 50, 74) });
        for (const y of [2, -4]) p.shape(`M-14.6,${y - 6} C-5,${y - 2} 7,${y - 2} 15.6,${y - 6} L15.2,${y + 1} C6,${y + 5.6} -5,${y + 5.6} -14,${y + 1}Z`, STEEL, { sh: 1.8, tex: steelTex(-16, y - 6, 33, 13, 6 + y) });
        p.shape('M-14,-11 C-18,-24 -20.4,-36 -18,-46 C-12,-55 8,-57 16.4,-48 C22,-36 21,-20 15.6,-10 C6,-5.4 -5,-5.6 -14,-11Z', STEEL, { sh: 4.6, hi: 2, tex: steelTex(-20, -56, 42, 50, 3) });
        p.line('M8,-53 C12,-40 11.6,-22 7,-7.4', 1.2, INK, 0.55); p.line('M9.6,-52 C13.4,-40 13,-22 8.4,-8', 0.8, '#fff6df', 0.6); p.line('M-17,-40 C-10,-35 -4,-34 2,-36', 1, INK, 0.35);
        if (has(L, 'gilt')) { p.line('M-15,-13 C-6,-8 7,-8 15.4,-12 M-17,-45 C-10,-52 7,-54 15.6,-47', 2.2, BRASS); emblem(p, -36); }
        if (has(L, 'sash')) { p.shape('M-15,-54 C-8,-44 2,-24 15.6,-12 L13,-5 C-2,-18 -14,-34 -20,-45Z', T.cloth, { sh: 2 }); p.line('M-16,-50 C-8,-38 2,-22 14,-9', 0.9, T.trim, 0.8); }
        p.shape('M-9,-54 C-3,-49.6 7,-49.6 13,-53 L11.6,-58.6 C5,-61 -3,-61 -7.6,-59Z', lite(STEEL, 0.1), { sh: 1.6 }); p.dots([[-13, -44], [15, -45], [-12, -14]], 1.2, BRASS);
        p.shape('M-14.8,-12.6 C-5,-7.4 7,-7.4 16,-12 L15.6,-8 C7,-3.4 -5,-3.4 -14.2,-8.4Z', LEATHER, { sh: 1.2, line: 1.1 }); p.dots([[9.6, -8.2]], 1.5, BRASS);
      }
    } },
    // Kalçadan sarkan iki etek parçası; bacaklarla birlikte savrulur
    skirtF: { box: [-20, -10, 42, 62], draw: (p) => {
      if (L.base === 'plate') { p.shape(`M-9,-5 C0,-3 9,-3 15,-6 C17,6 16,14 13,${len} C7,${len + 5} 0,${len + 4} -5,${len}  C-9,14 -10,4 -9,-5Z`, STEEL, { sh: 3, tex: steelTex(-10, -6, 28, 34, 5) }); p.line(`M-9.4,6 C0,9 9,9 16.4,5 M-8,14 C0,17.4 9,17.4 15.6,13`, 1, INK, 0.55); p.dots([[-5, 2], [11, 1.6]], 1, BRASS); if (has(L, 'gilt')) p.line(`M-5,${len - 1} C0,${len + 2.6} 7,${len + 3} 12.6,${len - 1.4}`, 2, BRASS); return; }
      const team = has(L, 'emblem'), col = L.base === 'mail' && !team ? M : team ? T.cloth : has(L, 'vest') ? L.sleeve : M;
      const d = `M-12,-5 C-2,-2 8,-2 15,-6 C18,6 19,18 17.6,${len} C11,${len + 4} 0,${len + 5} -8,${len + 1} C-11,18 -13,6 -12,-5Z`;
      p.shape(d, col, { sh: 3.4, tex: L.base === 'padded' && !has(L, 'rivets') ? quiltTex(-16, -8, 40, 44, 9) : L.base === 'mail' && !team ? mailTex(-16, -8, 40, 48) : has(L, 'apron') ? grainTex(-14, -8, 34, 44, true, 5) : undefined });
      p.line(`M-3,2 C-4,12 -2,20 -3,${len} M7,2 C8,12 7,20 9,${len}`, 0.9, INK, 0.36);
      if (has(L, 'apron')) { p.line('M2,8 l3,2 M9,16 l2,-2 M-4,20 l3,1', 1.1, dark(M, 0.6), 0.7); p.stitch(`M-7,${len - 1.4} C0,${len + 2} 10,${len + 1.4} 16.4,${len - 2}`, LINEN, 0.6); }
      else p.line(`M-8,${len - 3} C0,${len + 1} 11,${len} 17.4,${len - 4}`, 2, team ? T.trim : T.cloth);
    } },
    skirtB: { box: [-24, -10, 42, 62], draw: (p) => {
      const team = has(L, 'emblem'), l2 = has(L, 'apron') ? 22 : len, col = L.base === 'plate' ? '#5a4a3d' : team ? T.cloth : L.base === 'tunic' ? (long ? M : L.sleeve) : M;
      const d = `M-14,-6 C-6,-2 4,-2 10,-5 C12,6 10,18 8,${l2} C0,${l2 + 4} -10,${l2 + 3} -17,${l2 - 1} C-18,16 -17,4 -14,-6Z`;
      p.shape(d, dark(col, 0.16), { sh: 3, tex: L.base === 'padded' && !has(L, 'rivets') ? quiltTex(-20, -8, 40, 44, 9) : L.base === 'plate' || (L.base === 'mail' && !team) ? mailTex(-20, -8, 40, 48) : undefined });
      p.line(`M-8,2 C-10,12 -9,20 -11,${l2 - 1} M1,2 C0,12 1,18 0,${l2}`, 0.9, INK, 0.36);
      if (team) p.line(`M-17,${l2 - 4} C-10,${l2 - 0.6} 0,${l2 + 0.4} 8.4,${l2 - 3}`, 2, T.trim);
    } },
    cape: { box: [-20, -4, 40, 100], draw: (p) => {
      p.shape('M-9,0 C-3,3 5,3 9,0 C12,30 16,62 17,90 C12,96 8,90 4,95 C0,99 -4,91 -8,95 C-12,97 -15,93 -17,90 C-16,60 -12,30 -9,0Z', T.deep, { sh: 4, hi: 1.4 });
      p.line('M-5,6 C-7,36 -9,62 -10,92 M1,6 C1,36 0,62 -1,94 M6,6 C8,36 9,62 9,91', 1.1, INK, 0.4); p.line('M-16.6,84 C-6,91 6,91 16.8,84', 2, T.trim, 0.85);
    } },
    scarf: { box: [-8, -3, 16, 62], draw: (p) => { p.shape('M-5,0 L5,0 C7,18 4,36 6.4,54 L2.6,50 L0,57 L-3,50 L-6,55 C-4.6,36 -7.6,18 -5,0Z', T.cloth, { sh: 2 }); p.line('M0,4 C1,20 -1,34 0,48', 0.9, INK, 0.4); } },
    collar: { box: [-22, -16, 46, 34], draw: (p) => {
      if (fur) { fluff(p, 0, 1, 15, 8, L.base === 'plate' ? '#e4dcc8' : '#8a745a'); return; }
      if (L.base === 'tunic' || L.base === 'padded') { p.shape('M-12,-2 C-10,-8 10,-9 13,-3 C15,3 11,8 4,9.6 C-4,10.6 -12,7 -12.6,2Z', T.cloth, { sh: 2.6 }); p.line('M-10,1 C-3,5 6,4 12,-1 M-8,5 C-2,8 5,7.6 9,5', 0.9, INK, 0.5); }
      else if (L.base === 'mail') p.shape('M-12,-6 C-6,-9 8,-9 12,-6 C16,2 14,8 8,10 C-1,12 -10,10 -13,5Z', M, { tex: mailTex(-15, -10, 32, 24) });
      else { p.shape('M-10,-7 C-4,-10 8,-10 12,-7 C14,0 14,6 10,8 C2,11 -7,10 -11,6Z', STEEL, { sh: 2, tex: steelTex(-12, -10, 26, 20, 4) }); p.line('M-10.6,0 C-3,3.6 6,3.6 13,-0.4', 0.9, INK, 0.6); }
    } },
  };
};
/** Yüz: boynun dibi (0,0). Hafif öne dönük profil. */
const head = (L: Look, t: Team, F: Face): PartSet => {
  const T = TEAM[t], SKIN = F.skin, SKIN_D = F.shade, hair = F.hair, brow = dark(hair, 0.3), STEEL = L.base === 'plate' || L.base === 'mail' ? L.main : '#9aa1a8', BRASS = trimOf(L);
  const beard = (p: Pen) => {
    if (!F.beard) return;
    p.fill(F.beard > 1 ? 'M-5,-14 C2,-12 4,-9 9,-8.4 C11,-8.6 13,-8.8 16,-9.6 C16.4,0 13,8 8,10 C1,8 -5,-1 -7,-9Z' : 'M-4,-14 C2,-12 4,-9 9,-8.4 C11,-8.6 13,-8.8 15.8,-9.6 C15.4,-4 12,-1.6 8,-1.6 C1,-1.6 -5,-5 -7,-9Z', hair);
    p.fill('M10,-12 C12,-13.4 15,-13.4 16.4,-12.4 L16,-11 C14,-11.6 12,-11.4 10,-10.6Z', hair); p.line(F.beard > 1 ? 'M-7,-9 C-5,-1 1,8 8,10 C13,8 16.4,0 16,-9' : 'M-2,-9 C2,-5 6,-3 11,-3', F.beard > 1 ? 1.4 : 0.8, INK, F.beard > 1 ? 0.95 : 0.4); if (F.beard > 1) p.line('M4,-4 C5,0 6,4 8,7 M10,-6 C11,-2 11,2 10,6', 0.9, INK, 0.4);
  };
  const HB: Record<string, string> = {
    tousled: 'M-2,-41 C-14,-42 -21,-34 -22,-25 C-25,-22 -28,-20 -31,-20 C-28,-16 -25,-15 -22.6,-15.6 C-24,-11 -27,-8 -30,-7 C-26,-3.6 -21,-4 -18,-6.6 C-18.6,-3 -20,-0.6 -22,1.4 C-16,2 -11,-1 -9,-6 L-4,-16Z',
    short: 'M-2,-40 C-16,-40 -21,-28 -19,-15 C-20,-10 -18,-6 -14,-4 C-9,-3 -6,-8 -5,-14Z',
    long: 'M-2,-41 C-17,-42 -22,-28 -20,-14 C-22,-4 -22,4 -19,9 C-13,11 -8,8 -6,2 L-4,-14Z',
    tail: 'M-4,-36 C-14,-40 -20,-34 -20,-28 C-29,-26 -33,-16 -31,-2 C-27,-6 -25,-6 -24,-1 C-20,-8 -19,-16 -15,-22 L-6,-20Z',
    swept: 'M0,-42 C-14,-44 -23,-36 -22,-26 C-27,-22 -30,-14 -29,-7 C-25,-10 -22,-10 -20,-7 C-20,-2 -22,2 -25,4 C-17,5 -10,0 -8,-7 L-4,-16Z',
    bald: 'M-9,-16 C-12,-18 -13,-15 -11,-12 L-7,-11Z',
  };
  const HF: Record<string, string> = {
    tousled: 'M-14,-16 C-19,-26 -17,-39 -7,-44.6 C-8,-47 -9,-48.6 -11,-50 C-6,-50 -2,-48.6 0,-46.6 C2,-48 5,-49.6 8,-49.6 C7,-48 7,-47 7.4,-45.6 C14,-43.6 18.6,-38 18,-31 C17.8,-28 17,-26 15.6,-23.6 C15.6,-27 15,-30 13,-32.6 C13,-29 11.6,-26 9,-23.6 C9.4,-27.6 8.6,-30.6 6.4,-33 C5,-28.6 2,-25 -2.6,-23.4 C-1.6,-26 -1.4,-28 -2,-30 C-4,-27 -6,-25 -8,-24.4 C-10,-23 -11,-19 -11,-15 C-12,-14.6 -13,-15 -14,-16Z',
    short: 'M-15,-20 C-19,-32 -11,-43.6 2,-43 C12,-42.6 17,-36 15.4,-28 C12,-32 8,-33 4,-32 C1,-30 -3,-28 -4,-24 C-6,-25 -8,-24.6 -9,-22 C-11,-19 -13,-18 -15,-20Z',
    long: 'M-16,-14 C-21,-30 -13,-44 2,-44 C13,-43.6 18,-36 16,-28 C11,-33 6,-35 1,-34 C-2,-28 -5,-22 -7,-14 C-9,-10 -13,-10 -16,-14Z',
    tail: 'M-15,-20 C-19,-34 -9,-44 3,-43 C13,-42 17.6,-35 16,-26 C13,-31 9,-34 4,-34 C6,-30 6,-26 4,-23 C2,-28 -2,-31 -6,-30 C-10,-28 -12,-24 -15,-20Z',
    swept: 'M-15,-17 C-20,-32 -11,-46 4,-47 C13,-48 21,-43 21,-36 C17,-39 13,-39 10,-37 C13,-34 14.6,-31 14.4,-27 C9,-32 3,-34 -2,-31 C-6,-28 -9,-22 -11,-16Z',
    bald: 'M0,0Z',
  };
  const mailHood = (p: Pen) => p.shape('M-15,-27 C-18,-14 -18,-4 -15,5 C-9,10 3,10 9,4 C10,1 9.6,-1 8,-2.6 C3,-4 0,-10 0,-24Z', '#8d9299', { tex: mailTex(-20, -30, 32, 42) });
  const plume = (p: Pen) => { p.shape('M-3,-48 C-6,-56 -14,-62 -23,-61 C-27,-58 -28,-52 -27,-46 C-24,-50 -21,-51 -18,-50 C-21,-46 -22,-42 -21,-38 C-17,-44 -10,-47 -3,-47Z', T.cloth, { sh: 3 }); p.line('M-5,-49 C-12,-55 -18,-56 -24,-54', 0.9, INK, 0.45); };
  const HELM: Record<string, (p: Pen) => void> = {
    none: () => {},
    hood: (p) => { p.shape('M-19,2 C-24,-16 -22,-38 -8,-47 C2,-53 14,-50 19,-40 C14,-41 8,-39 5,-34 C1,-27 0,-14 4,-3 C-2,6 -13,8 -19,2Z', L.main, { sh: 4.6 }); p.line('M19,-40 C14,-41 8,-39 5,-34 C1,-27 0,-14 4,-3', 2.6, T.cloth); p.line('M-14,-36 C-18,-22 -17,-8 -13,2 M-4,-44 C-10,-32 -11,-14 -7,2', 1, INK, 0.4); },
    cap: (p) => { p.shape('M-15,-26 C-17,-41 -8,-47 1,-47 C11,-47 17,-40 16,-27 C8,-31 -6,-31 -15,-26Z', L.main, { sh: 4, tex: grainTex(-16, -48, 34, 24, false, 5) }); p.shape('M-15.6,-28 C-6,-33 8,-33 17,-29 L16.6,-24.6 C8,-28 -6,-28 -15,-23.4Z', LEATHER_D, { sh: 1.2 }); p.line('M0,-47 C3,-42 3,-36 2,-32 M-9,-44 C-8,-38 -9,-33 -10,-30', 1, INK, 0.45); p.shape('M-13,-26 C-15,-18 -14,-10 -10,-6 L-5,-8 C-6,-14 -6,-20 -5,-27Z', L.main, { sh: 2 }); },
    kettle: (p) => { p.shape('M-13,-22 C-14,-12 -12,-4 -7,2 L1,3 C-2,-4 -4,-12 -3,-22Z', LINEN, { sh: 2 }); p.shape('M-15,-29 C-16,-42 -8,-49 0,-49 C9,-49 16,-42 16,-29Z', IRON, { sh: 4, tex: steelTex(-16, -50, 33, 24, 5) }); p.line('M0.6,-49 C3,-42 3,-35 2.4,-29', 1.1, INK, 0.55); p.dots([[-10, -32], [-3, -31.4], [8, -31.4], [13, -32]], 1, BRASS); p.shape('M-24,-22.6 C-17,-31 18,-31 26,-23.6 C24,-21 19,-21.6 14,-24 C4,-26.6 -8,-26 -14,-23 C-18,-20.6 -23,-20 -24,-22.6Z', lite(IRON, 0.1), { sh: 2, tex: steelTex(-24, -31, 50, 11, 2) }); p.line('M5,-23 C5,-14 6,-6 8,-2', 1.5, LEATHER_D); },
    nasal: (p) => { mailHood(p); p.shape('M-16,-24 C-18,-38 -10,-49 1,-52 C11,-48 17.6,-38 17,-25 C8,-28 -6,-28 -16,-24Z', '#a4abb2', { sh: 4.4, tex: steelTex(-18, -52, 36, 29, 7) }); p.shape('M-16.6,-25.4 C-6,-30 8,-30 17.6,-26.4 L17.4,-21.4 C8,-25 -6,-25 -16.4,-20.6Z', BRASS, { sh: 1.4 }); p.shape('M13,-26.6 L17.8,-25.4 L19.6,-14.6 L16.4,-14Z', BRASS, { sh: 1, line: 1.2 }); p.line('M1,-52 C5,-44 6,-36 5.6,-29', 1.1, INK, 0.5); p.dots([[-10, -25.4], [-2, -27], [8, -26.8]], 0.9, '#a4abb2'); },
    spectacle: (p) => { mailHood(p); p.shape('M-16,-25 C-18,-40 -9,-49 1,-49.6 C12,-49 18,-39 17,-26 C8,-29 -6,-29 -16,-25Z', IRON, { sh: 4.4, tex: steelTex(-18, -50, 36, 27, 4) }); p.shape('M-3,-49 C-1,-50.6 3,-50.6 5,-49 C8,-42 9,-35 8.6,-28 L3.6,-28 C4,-36 2,-43 -3,-49Z', BRASS, { sh: 1 }); p.shape('M4,-28.6 C8,-30 15,-29 18,-26 C20,-22 19.6,-17 17,-15.6 C15.6,-17.6 15,-18 13.6,-17.4 C10,-15.4 5.6,-16.4 4.6,-20 C4,-23 3.6,-26 4,-28.600Z M8,-24 C7.6,-20.6 12.6,-19.6 14,-22.6 C14,-25 10,-26 8,-24Z', '#8d949b', { sh: 1.2, line: 1.3 }); p.dots([[-10, -29], [-3, -30.4], [13, -31]], 1, BRASS); },
    sallet: (p) => { p.shape('M-28,-10 C-20,-14 -19,-26 -17,-32 C-13,-46 -4,-50 3,-49.6 C14,-48 19,-38 18,-26 C8,-27 -2,-24 -8,-18 C-14,-12 -22,-8 -28,-10Z', STEEL, { sh: 4.4, tex: steelTex(-28, -50, 47, 42, 7) }); p.fill('M3,-26.4 L18,-27.4 L17.8,-24 L3,-22.600Z', '#140f12'); p.line('M-6,-49 C-2,-40 0,-32 0,-24', 1.2, INK, 0.5); p.line('M-28,-10 C-20,-8 -14,-12 -8,-18 C-2,-24 8,-27 18,-26', 2, BRASS); p.dots([[-9, -28]], 1.6, BRASS); },
    great: (p) => { p.shape('M-15,-43 C-8,-48 10,-48 17,-43 L18.6,-4 C12,4 -6,5 -13,0Z', STEEL === L.main ? lite(STEEL, 0.05) : '#a4abb2', { sh: 4.6, tex: steelTex(-16, -48, 36, 54, 5) }); p.fill('M3,-28 L18,-28 L18,-24.6 L3,-24Z', '#120d10'); p.shape('M-15.6,-24 L3,-23 L18.6,-23.6 L18.8,-20 L3,-19 L-15,-20Z', BRASS, { sh: 1, line: 1.1 }); p.shape('M9,-46 L13,-46 L14.6,1 L10.6,2.600Z', BRASS, { sh: 1, line: 1.1 }); for (const [x, y] of [[4, -14], [4, -9], [4, -4], [17, -14], [17, -9]]) p.fill(`M${x},${y} l2,0 l0,2 l-2,0Z`, '#120d10'); p.line('M-15,-43 C-8,-39 10,-39 17,-43', 1.1, INK, 0.6); plume(p); },
    visor: (p) => { p.shape('M-16,-22 C-18,-38 -10,-48.6 1,-49.6 C12,-49 18,-40 17.4,-28 L16,-4 C10,3 -4,4 -10,0 C-14,-6 -15.4,-14 -16,-22Z', STEEL, { sh: 4.6, tex: steelTex(-18, -50, 36, 54, 11) }); p.shape('M-3,-32 C4,-35 12,-34.6 17.6,-31.6 C20,-28 22.6,-22 23,-18 C20,-9 16,-3 12.6,0 C6,1.6 0,0 -2,-4 C-5,-12 -5,-23 -3,-32Z', lite(STEEL, 0.1), { sh: 3, tex: steelTex(-5, -35, 28, 36, 13) }); p.fill('M2,-26.4 L19.6,-24.6 L20.8,-22 L2,-23.4Z', '#120d10'); p.line('M2,-26.4 L19.6,-24.6 L20.8,-22', 1, INK); for (let i = 0; i < 4; i++) p.fill(`M${7 + i * 3.2},-15 l1.3,0.2 l-0.5,7 l-1.3,-0.2Z`, '#120d10'); p.line('M20.6,-21 C14,-19 8,-18.6 1,-19', 0.9, INK, 0.5); p.dots([[-2, -29]], 2, BRASS); p.line('M-8,-46 C-12,-34 -11,-16 -8,-2', 1, INK, 0.45); if (has(L, 'gilt')) p.line('M-16,-22 C-18,-38 -10,-48 1,-49 C9,-48.6 14,-45 16,-39', 2, BRASS); plume(p); },
    barbute: (p) => { p.shape('M-16,4 C-19,-14 -19,-34 -11,-44 C-4,-51 8,-50 14,-43 C18,-38 19,-32 18.6,-27 L10,-27 C6,-26 5.6,-20 9,-18.6 L10,-4 C6,3 -8,7 -16,4Z', STEEL, { sh: 4.6, tex: steelTex(-19, -50, 38, 55, 9) }); p.shape('M12.6,-29 L18.6,-28 L20,-15 L15.6,-14Z', STEEL, { sh: 1.2 }); p.line('M-11,-44 C-2,-46 8,-44 16,-36', 1.1, INK, 0.45); p.line('M18.6,-27 L10,-27 C6,-26 5.6,-20 9,-18.6 L10,-4', 1.8, BRASS); plume(p); },
    crown: (p) => { p.shape('M-16,-20 C-18,-38 -10,-47 1,-47.6 C12,-47 18,-39 17.4,-27 L16,-4 C10,3 -4,4 -10,0 C-14,-6 -15.4,-12 -16,-20Z', STEEL, { sh: 4.6, tex: steelTex(-18, -50, 36, 54, 11) }); p.fill('M3,-27 L18,-25.6 L19,-22.6 L9,-22 L9,-6 L6,-6 L6,-22 L3,-22.600Z', '#120d10'); p.shape('M-17,-31 L-19,-48 L-11,-41 L-7,-53 L0,-43 L6,-55 L11,-43 L19,-49 L18.6,-31 C8,-35 -7,-35 -17,-31Z', '#d8b25c', { sh: 3, tex: steelTex(-19, -55, 38, 25, 3) }); p.dots([[-11, -35.6], [0, -38], [12, -36.4]], 1.8, '#a63a31'); p.dots([[-6, -36.6], [6, -37.6]], 1.2, '#3b6592'); },
    black: (p) => { p.shape('M-16,2 C-19,-14 -19,-34 -10,-44 C-3,-51 9,-50 15,-43 C19,-37 20,-30 19,-24 L22,-17 C19,-9 16,-2 11,3 C2,7 -9,6 -16,2Z', STEEL, { sh: 4.6, hi: 2, tex: steelTex(-19, -50, 42, 56, 9) }); p.shape('M-13,-45 C-8,-56 4,-60 12,-56 C8,-54 6,-51 6,-48 C0,-49 -7,-48 -13,-45Z', dark(STEEL, 0.1), { sh: 2 }); p.fill('M4,-27 L19,-24.6 L20.6,-21 L12,-21 L4,-23.600Z', '#0d0a0c'); p.line('M19,-24 C13,-18 8,-17 1,-18', 1.6, BRASS); p.line('M6,-14 L17,-12 M6,-9.6 L15.6,-7.6 M6,-5 L13.6,-3.6', 1.3, INK, 0.9); p.line('M-10,-44 C-15,-30 -14,-12 -10,3', 1.6, BRASS, 0.9); },
  };
  return {
    head: { box: [-22, -46, 46, 60], draw: (p) => {
      p.shape('M-8,8 C-8.6,0 -9,-6 -9,-12 L6,-8 C6,-2 7,3 9,8 C3,11 -4,11 -8,8Z', mix(SKIN, SKIN_D, 0.45), { sh: 2 });
      p.shape('M-13,-11 C-17,-19 -16.6,-34 -5,-38.6 C6,-42 14.6,-36 15.6,-27 C15.7,-25 15.2,-24 16.2,-22 C17.4,-19.6 19.6,-17.4 19,-16 C18.6,-15 16.6,-15 16.2,-14.6 C16,-13.4 16.8,-12.6 16.2,-11.6 C15.8,-10.8 15.8,-10.2 15.6,-9 C15,-5 12,-2.6 8,-2.4 C2,-2.4 -3,-4.4 -6,-7.6Z', SKIN, { sh: 3.2, hi: 1.4, shc: 0.26 });
      p.fill('M7.4,-21.6 C9,-23.8 12.4,-23.8 13.6,-21.8 C12,-19.8 9,-19.6 7.4,-21.6Z', '#fbf6ec'); p.fill('M10.6,-23.3 C12.6,-23.6 13.2,-22.6 13.2,-21.6 C12.8,-20.2 11,-20 10.4,-21 C10.1,-21.8 10.1,-22.6 10.6,-23.3Z', F.eye); p.fill('M11.4,-22.6 h1.1 v1.3 h-1.1Z', '#14100f');
      p.line('M6.8,-22.2 C9,-24.8 12.8,-24.6 14,-22.4', 1.3); p.line('M5.6,-26.6 C8.6,-28.6 12,-27.8 14.6,-25.6', 2, brow);
      p.line('M14.6,-16.4 C15.4,-15.6 16,-15.4 16.8,-15.6', 0.9, INK, 0.6); p.line('M11,-10.6 C13,-10 14.6,-10.2 16,-11', 1.1, '#7d3b30'); p.line('M12.4,-7.8 C13.6,-7.6 14.4,-7.8 15,-8.2', 0.8, SKIN_D); p.line('M4,-14 C5,-10 4,-7 2,-5', 0.9, SKIN_D, 0.6);
      beard(p);
      p.shape('M-6.6,-22 C-9.6,-24.6 -11.4,-20.6 -9.8,-17 C-8.6,-14.4 -5.8,-14.4 -5.2,-17Z', SKIN, { sh: 1, line: 1.1 }); p.line('M-7,-20.6 C-8.6,-20.6 -8.8,-18.4 -7.4,-17', 0.8, SKIN_D);
    } },
    // Saçın arka tutamları ayrı parça: koşarken geriden gelir
    hairB: { box: [-36, -46, 46, 60], draw: (p) => { p.shape(HB[F.style], dark(hair, 0.12), { sh: 3 }); if (F.style === 'tousled' || F.style === 'swept') p.line('M-8,-34 C-16,-30 -20,-24 -22.6,-15.6 M-7,-26 C-12,-20 -15,-13 -18,-6.6', 1, INK, 0.42); if (F.style === 'tail') p.line('M-20,-30 L-15,-26', 3, T.cloth); } },
    hairF: { box: [-24, -54, 48, 46], draw: (p) => {
      if (F.style === 'bald') return; p.shape(HF[F.style], hair, { sh: 3, hi: 2 });
      if (F.style === 'tousled') { p.line('M-6,-43 C-10,-37 -11,-31 -9.6,-25.6 M2,-45 C-1,-40 -2,-35 -2,-30 M7,-45 C9,-41 9,-37 6.4,-33 M12,-42 C14.6,-38 14.6,-35 13,-32.6', 1, INK, 0.5); p.line('M-3,-42 C-7,-37 -8,-32 -7,-28 M4,-43 C2.6,-40 2,-37 2.4,-34', 0.9, '#ffffff', 0.7); }
      else if (F.style === 'swept') { p.line('M-10,-36 C-2,-43 8,-44 18,-40', 2.4, '#4f8a6e'); p.line('M-12,-28 C-6,-36 2,-39 11,-38', 1, INK, 0.45); } else p.line('M-10,-30 C-4,-36 4,-38 12,-35', 1, INK, 0.35);
    } },
    helm: { box: [-32, -66, 64, 78], draw: (p) => HELM[L.helm](p) },
  };
};
/** Kalkanlar üç çeyrek açıdan görünür: hafif basık, solda kalınlık. */
export function shieldPart(S: Shield, t: Team, L: Look, wide = 1): Part {
  const T = TEAM[t], h = S.h, w = S.w * wide, a = h / 2, b = w / 2, k = S.kind, metal = L.base === 'plate' ? L.main : STEEL, stud = trimOf(L);
  const paint = (c: CanvasRenderingContext2D) => {
    const X = -b - 2, Y = -a - 2, W2 = w + 4, H = h + 4; c.fillStyle = T.trim;
    switch (S.pattern) {
      case 'quarter': c.fillRect(0, Y, b + 2, a + 2); c.fillRect(X, 0, b + 2, a + 2); break;
      case 'pale': c.fillRect(0, Y, b + 2, H); break;
      case 'bend': c.beginPath(); c.moveTo(-b, -a + 6); c.lineTo(-b, -a + 22); c.lineTo(b, a * 0.5); c.lineTo(b, a * 0.5 - 17); c.fill(); break;
      case 'chevron': c.beginPath(); c.moveTo(-b, -a + 14); c.lineTo(0, -a + 34); c.lineTo(b, -a + 14); c.lineTo(b, -a + 23); c.lineTo(0, -a + 43); c.lineTo(-b, -a + 23); c.fill(); break;
      case 'cross': c.fillRect(-b * 0.18, Y, b * 0.36, H); c.fillRect(X, -a * 0.36, W2, a * 0.2); break;
      case 'rays': for (let i = 0; i < 8; i += 2) { c.beginPath(); c.moveTo(0, 0); c.ellipse(0, 0, b + 2, a + 2, 0, (i / 8) * 6.283, ((i + 1) / 8) * 6.283); c.fill(); } break;
      case 'crown': c.beginPath(); c.moveTo(-b * 0.55, 4); c.lineTo(-b * 0.62, -18); c.lineTo(-b * 0.25, -8); c.lineTo(0, -24); c.lineTo(b * 0.25, -8); c.lineTo(b * 0.62, -18); c.lineTo(b * 0.55, 4); c.fill(); break;
    }
    c.strokeStyle = 'rgba(28,18,24,.28)'; c.lineWidth = 0.6; let s = h * 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * w, y = (r() - 0.5) * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 6 - 1, y + r() * 5 - 3); c.stroke(); }
  };
  return { box: [-b - 6, -a - 5, w + 12, h + 10], draw: (p) => {
    if (k === 'buckler' || k === 'round') {
      const el = (r: number, dx = 0) => `M${dx},${-a * r} A${b * r},${a * r} 0 1 1 ${dx - 0.01},${-a * r}Z`;
      p.shape(el(1, -2.6), dark(WOOD, 0.45), { sh: 0, hi: 0 }); p.shape(el(1), k === 'buckler' ? IRON : LEATHER_D, { sh: 2.2, tex: k === 'buckler' ? steelTex(-b, -a, w, h, 3) : undefined });
      if (k === 'round') { p.shape(el(0.84), S.pattern === 'plain' ? WOOD : T.cloth, { sh: 2, line: 1, tex: (c) => { if (S.pattern !== 'plain') paint(c); grainTex(-b, -a, w, h, true, 4)(c); c.strokeStyle = 'rgba(30,16,12,.55)'; c.lineWidth = 0.9; for (let x = -b + 4; x < b; x += 5) { c.beginPath(); c.moveTo(x, -a); c.lineTo(x + 0.5, a); c.stroke(); } } }); p.dots(Array.from({ length: 9 }, (_, i) => [Math.cos((i / 9) * 6.283) * b * 0.92, Math.sin((i / 9) * 6.283) * a * 0.92]), 0.9, BRASS); }
      else { p.line(el(0.7), 1, INK, 0.5); p.line(el(0.86), 1.6, T.cloth); }
      p.shape(`M1,${-a * 0.27} A${b * 0.36},${a * 0.27} 0 1 1 0.99,${-a * 0.27}Z`, STEEL, { sh: 1.8, hi: 1.4 });
    } else {
      const d = k === 'kite' ? `M${-b},${-a + 8} C${-b * 0.7},${-a - 1} ${b * 0.7},${-a - 1} ${b},${-a + 8} C${b * 1.02},${-a * 0.2} ${b * 0.7},${a * 0.45} 0,${a} C${-b * 0.7},${a * 0.45} ${-b * 1.02},${-a * 0.2} ${-b},${-a + 8}Z`
        : k === 'tower' ? `M${-b},${-a + 3} C${-b * 0.5},${-a - 2} ${b * 0.5},${-a - 2} ${b},${-a + 3} C${b * 1.06},${-a * 0.3} ${b * 1.06},${a * 0.3} ${b * 0.96},${a - 8} C${b * 0.5},${a + 1} ${-b * 0.5},${a + 1} ${-b * 0.96},${a - 8} C${-b * 1.06},${a * 0.3} ${-b * 1.06},${-a * 0.3} ${-b},${-a + 3}Z`
        : `M${-b},${-a + 1} C${-b * 0.4},${-a + 4} ${b * 0.4},${-a + 4} ${b},${-a + 1} C${b * 1.06},${a * 0.1} ${b * 0.8},${a * 0.6} 0,${a} C${-b * 0.8},${a * 0.6} ${-b * 1.06},${a * 0.1} ${-b},${-a + 1}Z`;
      const P = new Path2D(d), back = new Path2D(); back.addPath(P, new DOMMatrix([1, 0, 0, 1, -2.8, 0.6])); p.shape(back, dark(WOOD, 0.45), { sh: 0, hi: 0 });
      p.shape(P, S.pattern === 'plain' ? metal : T.cloth, { sh: 3.4, hi: 2, tex: S.pattern === 'plain' ? steelTex(-b, -a, w, h, 6) : paint });
      p.c.save(); p.c.clip(P); p.c.strokeStyle = has(L, 'gilt') ? stud : STEEL; p.c.lineWidth = 5; p.c.stroke(P); p.c.strokeStyle = rgba('#231914', 0.7); p.c.lineWidth = 0.8; const q = new Path2D(); q.addPath(P, new DOMMatrix([0.84, 0, 0, 0.92, 0, -0.4])); p.c.stroke(q); p.c.restore(); p.line(d, 1.6);
      if (S.pattern === 'plain') p.line(`M0,${-a + 6} L0,${a - 8} M${-b + 4},${-a * 0.3} L${b - 4},${-a * 0.3}`, 2.2, stud);
      if (k === 'kite' || S.pattern === 'cross') p.shape(`M0.6,${-a * 0.42} A4.6,6.6 0 1 1 0.59,${-a * 0.42}Z`, STEEL, { sh: 1.6 });
      p.dots([[-b + 3, -a + 8], [b - 3, -a + 8], [0, a - 6]], 0.9, BRASS);
    }
  } };
}
export function armorParts(A: Armor, team: Team, F: Face): PartSet {
  const L = A.look; return { ...legs(L), ...arms(L, F.skin, F.shade), ...body(L, team), ...head(L, team, F), shield: shieldPart(A.shield, team, L) };
}
/** Başlığın altından saç görünür mü? */
export const hairShown = (L: Look) => ({ front: L.helm === 'none', back: ['none', 'cap'].includes(L.helm) });
