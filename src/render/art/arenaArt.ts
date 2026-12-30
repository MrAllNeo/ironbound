import type { Arena } from '../../data';
import { rng } from '../../core/math';
import { INK, Pen, dark, grainTex, lite, mix, rgba, steelTex } from './Pen';

/** Demirci avlusu. Katmanlar uzaktan yakına doğru koyulaşır ve ayrıntı kazanır; savaşçılar hep önde okunur. */
const WOOD = '#85603f', WOOD_D = '#5c3f2b', STONE = '#a59c8c', PLASTER = '#d8c7a2', ROOF = '#8e4f3a', IRON = '#6e747b', HAY = '#d1ab54';
type C = CanvasRenderingContext2D;
const poly = (c: C, pts: number[][]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };

function stone(c: C, x: number, y: number, w: number, h: number, col: string, r: () => number, ink = 0.55) {
  const j = () => (r() - 0.5) * 2.6, p = [[x + 1.5 + j(), y + 1 + j()], [x + w * 0.5, y + 0.6 + j() * 0.6], [x + w - 1.5 + j(), y + 1 + j()], [x + w - 1 + j(), y + h - 1 + j()], [x + w * 0.5, y + h - 0.6 + j() * 0.6], [x + 1 + j(), y + h - 1 + j()]];
  poly(c, p); c.fillStyle = r() < 0.5 ? dark(col, r() * 0.14) : lite(col, r() * 0.14); c.fill();
  c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,244,216,.3)'; c.beginPath(); c.moveTo(p[5][0] + 1.4, p[5][1] - 2); c.lineTo(p[0][0] + 1.6, p[0][1] + 1.8); c.lineTo(p[2][0] - 2, p[2][1] + 1.6); c.stroke();
  c.strokeStyle = 'rgba(40,26,40,.26)'; c.beginPath(); c.moveTo(p[2][0] - 1.4, p[2][1] + 3); c.lineTo(p[3][0] - 1.4, p[3][1] - 1.4); c.lineTo(p[5][0] + 2, p[5][1] - 1.4); c.stroke();
  poly(c, p); c.lineWidth = 1.2; c.strokeStyle = rgba(INK, ink); c.stroke();
  if (r() < 0.16) { c.strokeStyle = rgba(INK, ink * 0.7); c.lineWidth = 0.8; c.beginPath(); const a = x + w * r(); c.moveTo(a, y + 2); c.lineTo(a + 4 * r(), y + h * 0.4); c.lineTo(a - 2, y + h * 0.7); c.stroke(); }
}
function masonry(c: C, x: number, y: number, w: number, h: number, rh: number, col: string, r: () => number, ink = 0.55) {
  c.fillStyle = dark(col, 0.42); c.fillRect(x, y, w, h);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let j = 0, yy = y; yy < y + h; yy += rh, j++) for (let xx = x - (j % 2) * rh * 0.8 - r() * 8; xx < x + w;) { const sw = rh * (1.1 + r() * 1.1); stone(c, xx, yy, sw, rh, col, r, ink); xx += sw; }
  c.restore();
}
const beam = (p: Pen, x: number, y: number, w: number, h: number, col = WOOD, seed = 3) => p.shape(`M${x},${y} L${x + w},${y} L${x + w},${y + h} L${x},${y + h}Z`, col, { sh: 2, hi: 1.3, tex: grainTex(x, y, w, h, h > w, seed) });
function brace(p: Pen, x0: number, y0: number, x1: number, y1: number, t: number, col = WOOD_D) { const a = Math.atan2(y1 - y0, x1 - x0), nx = (-Math.sin(a) * t) / 2, ny = (Math.cos(a) * t) / 2; p.shape(`M${x0 + nx},${y0 + ny} L${x1 + nx},${y1 + ny} L${x1 - nx},${y1 - ny} L${x0 - nx},${y0 - ny}Z`, col, { sh: 1.4, hi: 1 }); }
function shingles(c: C, x0: number, x1: number, y0: number, y1: number, inset: number, col: string, r: () => number, rh = 13) {
  const rows = Math.round((y1 - y0) / rh);
  c.save(); poly(c, [[x0 + inset, y0], [x1 - inset, y0], [x1, y1 + 4], [x0, y1 + 4]]); c.clip(); c.fillStyle = dark(col, 0.45); c.fillRect(x0, y0, x1 - x0, y1 - y0 + 6);
  for (let j = 0; j <= rows; j++) {
    const y = y0 + j * rh - 2;
    for (let x = x0 - (j % 2) * 9 - r() * 4; x < x1; ) {
      const w = 15 + r() * 7, k = (r() - 0.5) * 2; c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + w - 1, y - 4); c.lineTo(x + w - 1.4, y + rh - 1 + k); c.quadraticCurveTo(x + w / 2, y + rh + 2 + k, x + 0.4, y + rh - 1 + k); c.closePath();
      c.fillStyle = r() < 0.5 ? dark(col, r() * 0.24) : lite(col, r() * 0.16); c.fill(); c.strokeStyle = rgba(INK, 0.62); c.lineWidth = 1.1; c.stroke();
      c.strokeStyle = 'rgba(255,232,200,.2)'; c.beginPath(); c.moveTo(x + 2, y + 1); c.lineTo(x + w - 4, y + 1); c.stroke(); x += w;
    }
  }
  c.restore(); poly(c, [[x0 + inset, y0], [x1 - inset, y0], [x1, y1 + 4], [x0, y1 + 4]]); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
}
/** Ahşap karkaslı ev (cephe) */
function house(p: Pen, x: number, base: number, w: number, h: number, r: () => number, roof = ROOF, wall = PLASTER) {
  const c = p.c; c.fillStyle = wall; c.fillRect(x, base - h, w, h);
  c.fillStyle = 'rgba(70,46,40,.2)'; c.fillRect(x, base - h, w, 16); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(90,60,40,${r() * 0.1})`; c.fillRect(x + r() * w, base - r() * h, 8 + r() * 26, 2 + r() * 5); }
  const t = 9; for (const q of [0, 0.34, 0.68, 1]) beam(p, x + q * (w - t), base - h, t, h, WOOD_D, 3 + q * 9); for (const q of [0, 0.5, 0.96]) beam(p, x - 2, base - h + q * h, w + 4, t, WOOD_D, 5 + q * 7);
  brace(p, x + t, base - h * 0.5, x + w * 0.34, base - h + t, 7); brace(p, x + w - t, base - h * 0.5, x + w * 0.7, base - h + t, 7);
  const wx = x + w * 0.4, wy = base - h * 0.86, ww = w * 0.24, wh = h * 0.3; beam(p, wx - 4, wy - 4, ww + 8, wh + 8, WOOD_D); c.fillStyle = '#3a3a45'; c.fillRect(wx, wy, ww, wh); c.fillStyle = 'rgba(255,214,140,.32)'; c.fillRect(wx, wy + wh * 0.4, ww, wh * 0.6);
  c.strokeStyle = 'rgba(30,20,20,.8)'; c.lineWidth = 1; for (let i = -6; i < 8; i++) { c.save(); c.beginPath(); c.rect(wx, wy, ww, wh); c.clip(); c.beginPath(); c.moveTo(wx + i * 8, wy); c.lineTo(wx + i * 8 + wh, wy + wh); c.moveTo(wx + i * 8 + wh, wy); c.lineTo(wx + i * 8, wy + wh); c.stroke(); c.restore(); }
  for (const s of [-1, 1]) beam(p, s < 0 ? wx - ww * 0.5 - 5 : wx + ww + 5, wy - 2, ww * 0.5, wh + 4, '#5d7466', 6);
  if (w < 158) { // Üçgen alınlıklı ev
    const top = base - h - w * 0.62, m = x + w / 2;
    p.shape(`M${x - 4},${base - h + 4} L${m},${top} L${x + w + 4},${base - h + 4}Z`, wall, { sh: 5 }); beam(p, m - 4, top + 14, 9, w * 0.62 - 12, WOOD_D, 5); brace(p, x + 16, base - h, m, top + 34, 7); brace(p, x + w - 16, base - h, m, top + 34, 7); p.shape(`M${m - 11},${top + 44} h22 v24 h-22Z`, '#3a3a45', { sh: 0, hi: 0 });
    for (const s of [-1, 1]) brace(p, m - s * 5, top - 10, m + s * (w / 2 + 20), base - h + 14, 17, roof);
  } else {
    if (r() < 0.6) masonry(c, x + w * 0.7, base - h - 118, 24, 60, 12, '#9a8f80', r, 0.5);
    shingles(c, x - 20, x + w + 20, base - h - 74 - r() * 20, base - h + 4, 30, roof, r); beam(p, x + 8, base - h - 82, w - 16, 7, WOOD_D, 6);
  }
}
function tree(p: Pen, x: number, base: number, s: number, col: string, r: () => number) {
  p.shape(`M${x - 7 * s},${base} C${x - 4 * s},${base - 40 * s} ${x - 6 * s},${base - 70 * s} ${x - 3 * s},${base - 100 * s} L${x + 5 * s},${base - 100 * s} C${x + 4 * s},${base - 60 * s} ${x + 5 * s},${base - 30 * s} ${x + 10 * s},${base}Z`, WOOD_D, { sh: 2 });
  for (const [dx, dy, q, k] of [[-34, -96, 34, 0.24], [36, -100, 36, 0.2], [0, -90, 40, 0.16], [-20, -132, 36, 0.06], [22, -136, 36, 0], [0, -166, 30, -0.1]]) {
    const n = 11, o = r() * 6; let d = ''; for (let i = 0; i <= n; i++) { const a = o + (i / n) * 6.283, R = q * s * (0.94 + 0.1 * Math.sin(i * 2.4)); const px = x + dx * s + Math.cos(a) * R, py = base + dy * s + Math.sin(a) * R * 0.86; d += i ? `A${q * s * 0.32},${q * s * 0.32} 0 0 1 ${px},${py}` : `M${px},${py}`; }
    p.shape(d + 'Z', k >= 0 ? dark(col, k) : lite(col, -k), { sh: 5 * s, hi: 2 * s, line: 1.3 });
  }
}
const barrel = (p: Pen, x: number, base: number, s = 1) => {
  p.shape(`M${x - 17 * s},${base - 50 * s} C${x - 25 * s},${base - 34 * s} ${x - 25 * s},${base - 16 * s} ${x - 17 * s},${base} L${x + 17 * s},${base} C${x + 25 * s},${base - 16 * s} ${x + 25 * s},${base - 34 * s} ${x + 17 * s},${base - 50 * s}Z`, WOOD, { sh: 5, hi: 2, tex: grainTex(x - 26, base - 52, 52, 54, true, 4) });
  for (const k of [-10, 0, 10]) p.line(`M${x + k * s},${base - 50 * s} C${x + k * 1.35 * s},${base - 30 * s} ${x + k * 1.35 * s},${base - 18 * s} ${x + k * s},${base}`, 1, INK, 0.5);
  for (const y of [-43, -30, -17, -5]) p.line(`M${x - (y > -40 && y < -8 ? 22.4 : 19) * s},${base + y * s} C${x - 8 * s},${base + (y + 3) * s} ${x + 8 * s},${base + (y + 3) * s} ${x + (y > -40 && y < -8 ? 22.4 : 19) * s},${base + y * s}`, 3, IRON);
};
const crate = (p: Pen, x: number, y: number, w: number, h: number, seed: number) => { beam(p, x, y, w, h, WOOD, seed); const n = Math.round(h / 14); for (let i = 1; i < n; i++) p.line(`M${x},${y + (i * h) / n} L${x + w},${y + (i * h) / n}`, 1, INK, 0.5); brace(p, x + 5, y + h - 5, x + w - 5, y + 5, 8, WOOD); for (const [a, b, c, d] of [[0, 0, w, 7], [0, h - 7, w, 7], [0, 0, 7, h], [w - 7, 0, 7, h]]) beam(p, x + a, y + b, c, d, lite(WOOD, 0.06), seed + a); p.dots([[x + 3.5, y + 3.5], [x + w - 3.5, y + 3.5], [x + 3.5, y + h - 3.5], [x + w - 3.5, y + h - 3.5]], 1, IRON); };
function banner(p: Pen, x: number, y: number, w: number, h: number, col: string, trim: string) {
  p.line(`M${x - w / 2 - 5},${y} L${x + w / 2 + 5},${y}`, 4.4); p.line(`M${x - w / 2 - 5},${y} L${x + w / 2 + 5},${y}`, 2.2, WOOD);
  p.shape(`M${x - w / 2},${y} L${x + w / 2},${y} L${x + w / 2 - 1},${y + h} L${x},${y + h - w * 0.36} L${x - w / 2 + 1},${y + h}Z`, col, { sh: 3 });
  p.line(`M${x - w / 2 + 4},${y + 2} L${x - w / 2 + 4},${y + h - 8} M${x + w / 2 - 4},${y + 2} L${x + w / 2 - 4},${y + h - 8}`, 1.6, trim, 0.9);
  const s = w / 46, X = x - 14 * s, Y = y + h * 0.3; p.fill(`M${X},${Y} l${22 * s},0 c${3 * s},0 ${6 * s},${1.6 * s} ${7 * s},${4 * s} c${-6 * s},${1 * s} ${-9 * s},${4 * s} ${-10 * s},${7 * s} l${-3 * s},0 l0,${4 * s} l${5 * s},${5 * s} l${-18 * s},0 l${5 * s},${-5 * s} l0,${-4 * s} c${-5 * s},0 ${-8 * s},${-5 * s} ${-8 * s},${-11 * s}Z`, trim);
}
const haze = (c: C, x: number, y: number, w: number, h: number, col: string, a: number) => { c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = rgba(col, a); c.fillRect(x, y, w, h); c.restore(); };

export interface Layer { key: string; f: number; x: number; y: number; w: number; h: number; res: number; draw: (p: Pen) => void }
export const SKY = { top: '#7fa6b4', mid: '#c4cfbd', low: '#f1dcae' };

export function arenaLayers(a: Arena, view: number): Layer[] {
  const W = a.width, half = view / 2, span = (f: number) => ({ x: -(1 - f) * half - 20, w: W * f + (1 - f) * view + 40 });
  const far = span(0.12), town = span(0.32), wall = span(0.62), fore = span(1.28);
  return [
    { key: 'far', f: 0.12, ...far, y: -470, h: 420, res: 0.8, draw: (p) => {
      const r = rng(4), c = p.c;
      const ridge = (y: number, amp: number, col: string, seed: number) => { const q = rng(seed); let d = `M${far.x},0 L${far.x},${y}`; for (let x = far.x; x <= far.x + far.w; x += 46) d += ` L${x},${(y - q() * amp).toFixed(1)}`; p.fill(d + ` L${far.x + far.w},0Z`, col); };
      ridge(-250, 150, '#a9bdb9', 5); ridge(-205, 90, '#9bb2a9', 8);
      // Kale
      const cx = far.x + far.w * 0.42, col = '#94a39a', roof = '#8a8a8c';
      p.fill(`M${cx - 190},-100 C${cx - 120},-210 ${cx - 60},-226 ${cx},-232 C${cx + 90},-228 ${cx + 150},-190 ${cx + 230},-100Z`, '#93a998');
      const tower = (x: number, y: number, w: number, h: number, pt = true) => { c.fillStyle = col; c.fillRect(x, y - h, w, h); c.fillStyle = 'rgba(60,70,80,.18)'; c.fillRect(x, y - h, w * 0.4, h); if (pt) p.fill(`M${x - 5},${y - h} L${x + w / 2},${y - h - w * 1.5} L${x + w + 5},${y - h}Z`, roof); else for (let i = 0; i < 4; i++) { c.fillStyle = col; c.fillRect(x + (i * w) / 4 + 1, y - h - 6, w / 7, 7); } c.fillStyle = 'rgba(60,64,74,.5)'; c.fillRect(x + w * 0.45, y - h * 0.7, 3, 8); };
      tower(cx - 74, -222, 150, 34, false); tower(cx - 90, -214, 26, 66); tower(cx - 30, -226, 34, 98); tower(cx + 34, -224, 24, 72); tower(cx + 70, -212, 26, 52, false);
      ridge(-120, 50, '#8ba38e', 12);
      for (let i = 0; i < 60; i++) { const x = far.x + r() * far.w, y = -118 - r() * 34, h = 14 + r() * 14; p.fill(`M${x - h * 0.3},${y + h} L${x},${y} L${x + h * 0.3},${y + h}Z`, '#7f9a86'); }
    } },
    { key: 'town', f: 0.32, ...town, y: -520, h: 480, res: 1, draw: (p) => {
      const r = rng(21); let x = town.x - 30;
      while (x < town.x + town.w) {
        const k = r(); if (k < 0.3) { tree(p, x + 50, -110, 1 + r() * 0.3, '#6f8a56', r); x += 110; }
        else { const w = 130 + r() * 60; house(p, x, -100, w, 120 + r() * 70, r, r() < 0.5 ? ROOF : '#75624f', r() < 0.5 ? PLASTER : '#c9b592'); x += w + 14 + r() * 30; }
      }
      // Kilise kulesi
      const cx = town.x + town.w * 0.66; masonry(p.c, cx, -400, 74, 320, 18, '#a9a08e', r, 0.4); p.shape(`M${cx - 8},-398 L${cx + 37},-512 L${cx + 82},-398Z`, '#6e6a6c', { sh: 6 }); p.shape(`M${cx + 24},-360 C${cx + 24},-382 ${cx + 50},-382 ${cx + 50},-360 L${cx + 50},-330 L${cx + 24},-330Z`, '#3e3a42', { sh: 0, hi: 0 });
      haze(p.c, town.x, -520, town.w, 480, '#d9d8bf', 0.5);
    } },
    { key: 'wall', f: 0.62, ...wall, y: -420, h: 440, res: 1.15, draw: (p) => {
      const r = rng(33), c = p.c, x0 = wall.x, x1 = wall.x + wall.w;
      masonry(c, x0, -226, wall.w, 240, 27, STONE, r, 0.42);
      for (let x = x0; x < x1; x += 58) { masonry(c, x, -260, 36, 36, 18, STONE, r, 0.42); }
      p.line(`M${x0},-226 L${x1},-226`, 5, dark(STONE, 0.5)); p.line(`M${x0},-229 L${x1},-229`, 2, lite(STONE, 0.4));
      for (let x = x0 + 150, i = 0; x < x1; x += 330, i++) { // payandalar ve sancaklar
        masonry(c, x, -238, 40, 250, 25, lite(STONE, 0.1), r, 0.45);
        banner(p, x + 185, -206, 50, 118, i % 2 ? '#a63a31' : '#3b6592', '#e2d4ae');
      }
      // Sarmaşık
      for (let i = 0; i < 9; i++) { const gx = x0 + r() * wall.w, n = 46; for (let k = 0; k < n; k++) { const t = k / n, y = -228 + t * 130 * (0.5 + r() * 0.5), x = gx + (r() - 0.5) * 70 * (1 - t * 0.7); c.fillStyle = r() < 0.5 ? '#667d4c' : '#516a40'; c.strokeStyle = 'rgba(35,40,24,.6)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(x, y, 5.6, 3.8, r() * 3, 0, 7); c.fill(); c.stroke(); } }
      haze(c, x0, -420, wall.w, 440, '#d8cda9', 0.42);
      const g = c.createLinearGradient(0, -60, 0, 20); g.addColorStop(0, 'rgba(60,40,40,0)'); g.addColorStop(1, 'rgba(60,40,40,.42)'); c.fillStyle = g; c.fillRect(x0, -60, wall.w, 80);
    } },
    // Seyircilerin önündeki çit
    { key: 'fence', f: 0.72, ...span(0.72), y: -92, h: 112, res: 1.15, draw: (p) => {
      const s = span(0.72); for (let x = s.x; x < s.x + s.w; x += 86) beam(p, x, -86, 13, 100, WOOD, 5 + (x % 9)); for (const y of [-74, -42]) for (let x = s.x - 20; x < s.x + s.w; x += 172) beam(p, x, y, 176, 13, lite(WOOD, 0.05), 7 + (x % 5));
      haze(p.c, s.x, -92, s.w, 112, '#c9b68e', 0.22);
    } },
    { key: 'yard', f: 1, x: -260, w: W + 520, y: -470, h: 610, res: 1.5, draw: (p) => drawYard(p, a) },
    { key: 'front', f: 1.28, ...fore, y: 60, h: 90, res: 0.8, draw: (p) => {
      const r = rng(77), c = p.c; c.filter = 'blur(1.6px)';
      for (let x = fore.x; x < fore.x + fore.w; x += 9 + r() * 26) { const h = 14 + r() * 26, k = (r() - 0.5) * 16; c.fillStyle = r() < 0.5 ? '#3d3a26' : '#4a4630'; c.beginPath(); c.moveTo(x - 3, 150); c.quadraticCurveTo(x, 130 - h * 0.5, x + k, 128 - h); c.quadraticCurveTo(x + 4, 130 - h * 0.4, x + 4, 150); c.fill(); }
      c.filter = 'none';
    } },
  ];
}
function drawYard(p: Pen, a: Arena) {
  const r = rng(9), c = p.c, W = a.width, L = -260, R = W + 260;
  // --- Zemin: sıkışmış toprak, gömülü taşlar ---
  const g = c.createLinearGradient(0, -8, 0, 140); g.addColorStop(0, '#b3915f'); g.addColorStop(0.25, '#98764c'); g.addColorStop(1, '#604731'); c.fillStyle = g; c.fillRect(L, -4, R - L, 150);
  c.fillStyle = '#c8a873'; c.fillRect(L, -6, R - L, 7);
  for (let i = 0; i < 420; i++) { c.fillStyle = r() < 0.5 ? `rgba(60,36,24,${0.08 + r() * 0.12})` : `rgba(240,214,160,${0.06 + r() * 0.12})`; c.beginPath(); c.ellipse(L + r() * (R - L), 4 + r() * 130, 10 + r() * 44, 1.4 + r() * 3.6, 0, 0, 7); c.fill(); }
  for (let i = 0; i < 230; i++) { const y = 6 + Math.pow(r(), 0.8) * 118, s = 0.5 + y / 110; const x = L + r() * (R - L), w = (10 + r() * 20) * s, h = (4 + r() * 5) * s; p.shape(`M${x - w / 2},${y} C${x - w / 2},${y - h} ${x + w / 2},${y - h} ${x + w / 2},${y} C${x + w / 2},${y + h * 0.7} ${x - w / 2},${y + h * 0.7} ${x - w / 2},${y}Z`, mix('#9c9080', '#7f6f5c', r()), { sh: 1.4 * s, hi: 1, line: 1, ink: rgba('#231914', 0.6) }); }
  p.line(`M${L},-5 L${R},-5`, 1.6, INK, 0.6);
  const tuft = (x: number, y: number, s: number) => { for (let i = 0; i < 6; i++) { const k = (i - 2.5) * 3 * s, h = (9 + r() * 9) * s; p.line(`M${x + k * 0.4},${y} Q${x + k * 0.6},${y - h * 0.6} ${x + k * 1.4},${y - h}`, 2.6 * s, '#3f4a28'); p.line(`M${x + k * 0.4},${y} Q${x + k * 0.6},${y - h * 0.6} ${x + k * 1.4},${y - h}`, 1.4 * s, r() < 0.5 ? '#7f8f4a' : '#96a256'); } };
  // --- Kenar kuleleri: arenanın sınırı ---
  for (const s of [0, 1]) {
    const x = s ? W - 14 : L, w = 274; masonry(c, x, -470, w, 466, 34, '#93897a', r, 0.75); c.fillStyle = 'rgba(40,24,34,.26)'; c.fillRect(x, -470, w, 466);
    const e = s ? W - 14 : 14; p.shape(`M${e - 9},-470 L${e + 9},-470 L${e + 9},-5 L${e - 9},-5Z`, '#b3a996', { sh: 3, tex: (q) => { q.strokeStyle = rgba(INK, 0.6); q.lineWidth = 1.2; for (let y = -450; y < 0; y += 38) { q.beginPath(); q.moveTo(e - 9, y); q.lineTo(e + 9, y); q.stroke(); } } });
  }
  tuft(34, -4, 1); tuft(58, -4, 0.8); tuft(W - 40, -4, 1);
  for (const q of a.platforms) ({ scaffold, cart, crates, roof })[q.look]!(q.x, q.w, q.y);
  // Avlu eşyası
  barrel(p, 150, -4); barrel(p, 200, -4, 0.86); rack(270); tuft(120, -4, 0.8); tuft(1010, -4, 0.8); tuft(1470, -4, 1); barrel(p, 1600, -4, 0.96); tuft(1572, -4, 0.8); tuft(2300, -4, 1);
  crate(p, 2330, -58, 62, 54, 9); barrel(p, 2425, -4);
  target(1040);

  function rack(x: number) { // mızrak ve kılıç sehpası
    for (const [k, h] of [[14, 168], [34, 176], [54, 160]]) { p.line(`M${x + k},-6 L${x + k + 5},${-h}`, 5.4); p.line(`M${x + k},-6 L${x + k + 5},${-h}`, 3, WOOD); p.shape(`M${x + k + 1.6},${-h + 2} C${x + k - 2},${-h - 8} ${x + k + 3},${-h - 18} ${x + k + 6},${-h - 24} C${x + k + 10},${-h - 16} ${x + k + 13},${-h - 8} ${x + k + 8.4},${-h + 2}Z`, '#a4abb2', { sh: 2 }); }
    beam(p, x, -96, 10, 92, WOOD_D); beam(p, x + 66, -96, 10, 92, WOOD_D); beam(p, x - 6, -90, 90, 9); beam(p, x - 6, -34, 90, 9);
  }
  function target(x: number) { // saman hedef
    brace(p, x - 20, -4, x - 6, -118, 8); brace(p, x + 24, -4, x + 8, -118, 8);
    const ring = (q: number) => `M${x},${-76 - 36 * q} A${29 * q},${36 * q} 0 1 1 ${x - 0.01},${-76 - 36 * q}Z`;
    p.shape(ring(1), HAY, { sh: 4, tex: (k) => { for (let i = 0; i < 90; i++) { k.strokeStyle = r() < 0.5 ? 'rgba(90,60,20,.42)' : 'rgba(255,236,170,.5)'; k.lineWidth = 1; const t = r() * 6.28, d = r() * 34; k.beginPath(); k.arc(x, -76, d, t, t + 0.4); k.stroke(); } } });
    p.shape(ring(0.72), '#e8dcbc', { sh: 2, line: 1 }); p.shape(ring(0.48), '#a63a31', { sh: 1.6, line: 1 }); p.shape(ring(0.2), '#e8dcbc', { sh: 1, line: 1 });
  }
  function scaffold(x: number, w: number, y: number) {
    for (const k of [0.04, 0.5, 0.93]) beam(p, x + w * k, y + 8, 13, -y - 12, WOOD_D, 3 + k * 9);
    brace(p, x + w * 0.07, -8, x + w * 0.5, y + 22, 9); brace(p, x + w * 0.93, -8, x + w * 0.54, y + 22, 9);
    // altındaki çuvallar
    for (const [sx, sy, s] of [[x + 62, -4, 1], [x + 98, -4, 0.9], [x + 82, -34, 0.9]]) { p.shape(`M${sx - 24 * s},${sy} C${sx - 30 * s},${sy - 24 * s} ${sx - 14 * s},${sy - 36 * s} ${sx - 4 * s},${sy - 36 * s} L${sx - 7 * s},${sy - 44 * s} L${sx + 8 * s},${sy - 43 * s} L${sx + 5 * s},${sy - 36 * s} C${sx + 20 * s},${sy - 34 * s} ${sx + 28 * s},${sy - 18 * s} ${sx + 24 * s},${sy}Z`, '#b79d6c', { sh: 5 }); p.line(`M${sx - 5 * s},${sy - 36 * s} L${sx + 6 * s},${sy - 36 * s}`, 2.4, WOOD_D); p.line(`M${sx - 10 * s},${sy - 24 * s} q${8 * s},${6 * s} ${4 * s},${16 * s}`, 1, INK, 0.35); }
    // merdiven
    const lx = x + w - 62; p.line(`M${lx},-4 L${lx + 16},${y - 26} M${lx + 26},-4 L${lx + 42},${y - 26}`, 7); p.line(`M${lx},-4 L${lx + 16},${y - 26} M${lx + 26},-4 L${lx + 42},${y - 26}`, 4.4, WOOD); for (let i = 1; i < 8; i++) { const t = i / 8, yy = -4 + (y - 22) * t, q = lx + 16 * t; p.line(`M${q},${yy} L${q + 26},${yy}`, 5.4); p.line(`M${q},${yy} L${q + 26},${yy}`, 3, lite(WOOD, 0.12)); }
    deck(x, w, y); banner(p, x + w * 0.28, y + 16, 34, 70, '#3b6592', '#e2d4ae');
  }
  function deck(x: number, w: number, y: number) {
    beam(p, x + 4, y + 9, w - 8, 9, WOOD_D, 4);
    for (let q = x, i = 0; q < x + w - 1; i++) { const k = Math.min(x + w - q, 40 + r() * 34); beam(p, q, y, k, 11, i % 3 ? WOOD : lite(WOOD, 0.1), 4 + i); p.dots([[q + 4, y + 5]], 0.9, IRON); q += k; }
    p.line(`M${x},${y} L${x + w},${y}`, 1.6, '#e9cf9c', 0.75);
  }
  function wheel(x: number, y: number, R2: number) {
    c.beginPath(); c.arc(x, y, R2, 0, 7); c.lineWidth = 11; c.strokeStyle = INK; c.stroke(); c.lineWidth = 8; c.strokeStyle = WOOD; c.stroke(); c.lineWidth = 2; c.strokeStyle = IRON; c.beginPath(); c.arc(x, y, R2 + 3.6, 0, 7); c.stroke();
    for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.283 + 0.2; brace(p, x + Math.cos(t) * 6, y + Math.sin(t) * 6, x + Math.cos(t) * (R2 - 4), y + Math.sin(t) * (R2 - 4), 5, WOOD); }
    p.shape(`M${x - 8},${y} a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0Z`, WOOD_D, { sh: 2 }); p.dots([[x, y]], 2.4, IRON);
  }
  function cart(x: number, w: number, y: number) {
    brace(p, x + w - 10, y + 34, x + w + 96, -10, 8, WOOD);
    // yan tahtalar arasından taşan saman
    let d = `M${x + 8},${y + 40} `; for (let q = x + 8; q <= x + w - 8; q += 9) d += `L${q},${y + 6 - r() * 5} `; p.shape(d + `L${x + w - 8},${y + 40}Z`, HAY, { sh: 3, tex: (k) => { for (let i = 0; i < 260; i++) { k.strokeStyle = r() < 0.5 ? 'rgba(96,64,20,.45)' : 'rgba(255,238,176,.6)'; k.lineWidth = 1; const q = x + r() * w, z = y + r() * 40, t = r() * 3; k.beginPath(); k.moveTo(q, z); k.lineTo(q + Math.cos(t) * 13, z + Math.sin(t) * 6); k.stroke(); } } });
    for (const yy of [y + 14, y + 30]) beam(p, x, yy, w, 11, WOOD, yy); for (let q = x + 4; q < x + w; q += 48) beam(p, q, y - 1, 9, 47, WOOD_D, q); beam(p, x - 4, y, w + 8, 8, lite(WOOD, 0.1), 5); beam(p, x + 8, y + 44, w - 16, 8, WOOD_D);
    wheel(x + 58, -38, 30); wheel(x + w - 58, -38, 30);
  }
  function crates(x: number, w: number, y: number) { crate(p, x + 4, -54, w * 0.5, 50, 4); crate(p, x + w * 0.5 + 4, -50, w * 0.46, 46, 6); crate(p, x + 14, y, w - 30, -y - 52, 8); beam(p, x, y, w, 7, lite(WOOD, 0.14), 3); p.line(`M${x},${y} L${x + w},${y}`, 1.6, '#e9cf9c', 0.75); }
  function roof(x: number, w: number, y: number) {
    const x1 = x + w; // İçerisi: koyu, ama ocak ışığıyla sıcak
    masonry(c, x + 14, y + 30, w - 28, -y - 34, 24, '#6b5f58', r, 0.6); c.fillStyle = 'rgba(30,17,22,.5)'; c.fillRect(x + 14, y + 30, w - 28, -y - 34);
    const fx = x + 96, fg = c.createRadialGradient(fx, -70, 10, fx, -70, 250); fg.addColorStop(0, 'rgba(255,150,60,.55)'); fg.addColorStop(0.4, 'rgba(230,110,50,.22)'); fg.addColorStop(1, 'rgba(230,110,50,0)'); c.fillStyle = fg; c.fillRect(x + 14, y + 30, w - 28, -y - 34);
    // Baca (çatının arkasından çıkar)
    masonry(c, fx - 30, y - 150, 60, 160, 17, '#8b8073', r, 0.75); beam(p, fx - 37, y - 158, 74, 13, '#8b8073', 3);
    // Ocak
    masonry(c, fx - 56, -66, 112, 62, 18, '#8f8375', r, 0.8); p.shape(`M${fx - 46},${y + 30} L${fx + 46},${y + 30} L${fx + 52},-118 L${fx - 52},-118Z`, '#7d7268', { sh: 5 }); beam(p, fx - 58, -124, 116, 11, IRON, 4);
    p.shape(`M${fx - 34},-66 C${fx - 30},-84 ${fx + 30},-84 ${fx + 34},-66Z`, '#2a1714', { sh: 0 }); for (let i = 0; i < 16; i++) { const q = fx - 28 + r() * 56; p.shape(`M${q - 6},-66 l3,-7 l7,1 l3,6Z`, r() < 0.55 ? '#e0672c' : '#4b2620', { sh: 1, line: 1 }); }
    // Körük
    p.shape(`M${fx + 62},-52 C${fx + 80},-78 ${fx + 112},-76 ${fx + 126},-58 L${fx + 126},-46 C${fx + 110},-30 ${fx + 80},-30 ${fx + 62},-46Z`, '#6f4329', { sh: 4 }); for (const k of [80, 94, 108]) p.line(`M${fx + k},-72 C${fx + k + 4},-56 ${fx + k + 4},-46 ${fx + k},-34`, 1.4, INK, 0.6); beam(p, fx + 122, -84, 6, 80, WOOD_D);
    // Alet askısı
    const tx = x + 236; beam(p, tx, y + 58, 150, 8, WOOD); const hang = (k: number, dr: () => void) => { p.line(`M${tx + k},${y + 62} l0,8`, 2, IRON); c.save(); c.translate(tx + k, y + 70); dr(); c.restore(); };
    hang(14, () => { p.line('M0,0 L0,34', 4.4); p.line('M0,0 L0,34', 2.6, WOOD); p.shape('M-10,30 h20 v10 h-20Z', IRON, { sh: 2 }); });
    hang(42, () => { p.line('M-3,0 C-8,20 6,26 2,44 M3,0 C8,20 -6,26 -2,44', 3.6); p.line('M-3,0 C-8,20 6,26 2,44 M3,0 C8,20 -6,26 -2,44', 1.8, '#9aa1a8'); });
    hang(70, () => { p.line('M-9,24 C-13,2 13,2 9,24', 6.6); p.line('M-9,24 C-13,2 13,2 9,24', 4, '#9aa1a8'); });
    hang(104, () => p.shape('M-3,0 L3,0 L2.4,54 L0,60 L-2.4,54Z', '#a4abb2', { sh: 1.4 })); hang(130, () => p.shape('M-14,2 C-14,16 -10,26 0,32 C10,26 14,16 14,2 C6,5 -6,5 -14,2Z', '#a63a31', { sh: 3 }));
    // Tezgâh
    beam(p, x + 238, -64, 128, 10, WOOD); beam(p, x + 246, -55, 10, 51, WOOD_D); beam(p, x + 346, -55, 10, 51, WOOD_D); p.shape(`M${x + 262},-68 L${x + 326},-70 L${x + 334},-67.6 L${x + 326},-65.6 L${x + 262},-65Z`, '#b4bac0', { sh: 1 }); p.shape(`M${x + 336},-64 l0,-14 l18,0 l0,14Z`, '#7b6a55', { sh: 2 });
    // Örs
    const ax = x + 196; p.shape(`M${ax - 20},-4 L${ax - 17},-34 L${ax + 17},-34 L${ax + 20},-4Z`, WOOD_D, { sh: 4, tex: grainTex(ax - 20, -36, 40, 34, true, 5) }); p.line(`M${ax - 18.6},-16 C${ax - 6},-13 ${ax + 6},-13 ${ax + 18.6},-16`, 3, IRON);
    p.shape(`M${ax - 16},-34 L${ax - 9},-44 L${ax - 10},-50 C${ax - 24},-50 ${ax - 34},-56 ${ax - 40},-62 L${ax + 24},-62 L${ax + 24},-52 L${ax + 11},-49 L${ax + 10},-44 L${ax + 17},-34Z`, IRON, { sh: 3, hi: 2, tex: steelTex(ax - 40, -62, 66, 30, 4) }); p.line(`M${ax - 36},-61 L${ax + 23},-61`, 1.6, '#d6dade', 0.85);
    // Direkler ve çatı
    beam(p, x + 6, y + 26, 16, -y - 30, WOOD, 6); beam(p, x1 - 22, y + 26, 16, -y - 30, WOOD, 9); brace(p, x + 20, y + 76, x + 62, y + 34, 9, WOOD); brace(p, x1 - 22, y + 76, x1 - 64, y + 34, 9, WOOD);
    shingles(c, x - 14, x1 + 14, y + 7, y + 38, 14, ROOF, r, 12); beam(p, x - 2, y, w + 4, 10, lite(WOOD, 0.06), 8); p.line(`M${x},${y} L${x1},${y}`, 1.6, '#e9cf9c', 0.75);
    // Tabela
    p.line(`M${x1 + 2},${y + 52} l46,0`, 5.4); p.line(`M${x1 + 2},${y + 52} l46,0`, 3, IRON); p.line(`M${x1 + 14},${y + 52} l0,10 M${x1 + 40},${y + 52} l0,10`, 1.8, IRON); p.shape(`M${x1 + 6},${y + 62} h42 v30 c-10,8 -32,8 -42,0Z`, WOOD, { sh: 3, tex: grainTex(x1 + 6, y + 62, 42, 40) }); p.fill(`M${x1 + 14},${y + 70} l20,0 c3,0 5,1 6,3 c-5,1 -7,3 -8,6 l-3,0 l0,3 l4,4 l-14,0 l4,-4 l0,-3 c-5,0 -8,-4 -9,-9Z`, '#e2d4ae');
  }
}
/** Çitin arkasındaki kasabalılar */
export const CROWD = Array.from({ length: 7 }, (_, i) => {
  const r = rng(50 + i * 13), cloth = ['#7a4a3a', '#4f6a63', '#8a7440', '#5a5478', '#6f7b52', '#8d5b4a', '#586b80'][i], skin = ['#dba57c', '#c98f67', '#e6b58c'][i % 3], hair = ['#4a3022', '#7a5230', '#b9b2a4', '#2e221d', '#94602f', '#5d3a26', '#c9a45c'][i];
  return { box: [-26, -74, 52, 78] as [number, number, number, number], draw: (p: Pen) => {
    p.shape('M-20,4 C-22,-18 -17,-32 -7,-35 L8,-35 C18,-32 22,-18 20,4Z', cloth, { sh: 4 }); p.line('M-6,-30 C-4,-18 -6,-8 -5,2 M8,-28 C6,-16 9,-6 8,2', 1, INK, 0.35);
    p.shape('M-5,-32 L-4.6,-40 L5,-40 L5,-32 C2,-29 -2,-29 -5,-32Z', dark(skin, 0.14), { sh: 1 }); p.shape('M-10,-50 C-10,-64 11,-64 11,-50 C11,-41 5,-36 0.6,-36 C-5,-36 -10,-41 -10,-50Z', skin, { sh: 2.6 });
    p.dots([[-2.4, -49], [6, -49]], 0.7, INK); p.line(i % 2 ? 'M0,-42 q2.4,1 4.6,0' : 'M0.6,-42 l3.6,0.2', 1.1);
    if (i % 3 === 0) p.shape('M-13,-51 C-14,-68 14,-68 14,-51 C10,-56 4,-58 -2,-57 C-7,-57 -11,-55 -13,-51Z', hair, { sh: 2.4 });
    else if (i % 3 === 1) { p.shape('M-14,-36 C-17,-58 -8,-68 1,-68 C11,-68 17,-58 15,-36 C12,-34 10,-38 11,-48 C8,-58 -6,-58 -9,-48 C-9,-38 -11,-34 -14,-36Z', lite(cloth, 0.3), { sh: 2.6 }); }
    else { p.shape('M-14,-55 C-10,-60 11,-60 16,-55 C12,-53 -9,-53 -14,-55Z', dark(cloth, 0.2), { sh: 1 }); p.shape('M-10,-56 C-10,-70 10,-70 11,-56Z', dark(cloth, 0.1), { sh: 2 }); }
    haze(p.c, -30, -80, 60, 90, '#cbb98f', 0.4 + r() * 0.06);
  } };
});
export const CLOUD = { box: [-110, -40, 220, 70] as [number, number, number, number], draw: (p: Pen) => {
  const d = 'M-96,18 C-108,6 -92,-8 -76,-4 C-72,-24 -42,-30 -28,-14 C-18,-36 22,-38 30,-14 C44,-26 72,-18 70,0 C90,-6 106,8 94,18Z';
  p.shape(d, '#f3ead3', { sh: 9, sy: -0.9, hi: 3, line: 0, shc: 0.12 });
} };
export const CHIPS = {
  puff: { box: [-16, -16, 32, 32] as [number, number, number, number], draw: (p: Pen) => { const g = p.c.createRadialGradient(0, 0, 1, 0, 0, 15); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.6, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); p.c.fillStyle = g; p.c.fillRect(-16, -16, 32, 32); } },
  chip: { box: [-6, -4, 12, 8] as [number, number, number, number], draw: (p: Pen) => p.fill('M-5,0 L0,-1.6 L5,0 L0,1.6Z', '#ffffff') },
  leaf: { box: [-6, -5, 12, 10] as [number, number, number, number], draw: (p: Pen) => p.shape('M-5,1 C-2,-4 3,-4 5,0 C2,3 -2,4 -5,1Z', '#ffffff', { sh: 1, hi: 0, line: 0.7 }) },
  burst: { box: [-24, -24, 48, 48] as [number, number, number, number], draw: (p: Pen) => { let d = ''; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, R = i % 2 ? 6 : i % 4 ? 15 : 22; d += `${i ? 'L' : 'M'}${Math.cos(a) * R},${Math.sin(a) * R}`; } p.fill(d + 'Z', '#ffffff'); } },
  flame: { box: [-14, -36, 28, 42] as [number, number, number, number], draw: (p: Pen) => { p.fill('M-11,2 C-14,-10 -5,-15 -5,-25 C2,-21 1,-15 4,-13 C5,-18 4,-23 6,-27 C12,-18 13,-6 10,2 C5,6 -6,6 -11,2Z', '#e8702a'); p.fill('M-6,2 C-8,-6 -2,-10 -1,-16 C4,-10 7,-5 6,2 C3,4 -4,4 -6,2Z', '#ffc65a'); } },
};
