import type { Arena, Theme } from '../../data';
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
type Span = { x: number; w: number };
const FIRE = ['brazier', 'candle', 'torch'];
/** Meşale, ocak gibi ışık veren yerler; sahne bunların üstüne titreyen alev koyar. */
export function arenaLights(a: Arena): { x: number; y: number; s: number }[] {
  const l = a.theme.props.filter((q) => FIRE.includes(q[0] as string)).map((q) => ({ x: q[1] as number, y: q[0] === 'candle' ? -143 : -76, s: q[0] === 'candle' ? 0.5 : 0.95 }));
  for (const p of a.platforms) { if (p.look === 'roof') for (let i = 0; i < 4; i++) l.push({ x: p.x + 76 + i * 13, y: -66, s: 1 }); if (p.look === 'crucible') for (let i = 0; i < 3; i++) l.push({ x: p.x + p.w / 2 - 22 + i * 22, y: -62, s: 0.9 }); }
  return l;
}

export function arenaLayers(a: Arena, view: number): Layer[] {
  const T = a.theme, W = a.width, half = view / 2, span = (f: number): Span => ({ x: -(1 - f) * half - 20, w: W * f + (1 - f) * view + 40 });
  const L: Layer[] = [], add = (key: string, f: number, y: number, h: number, res: number, draw: (p: Pen, s: Span) => void) => { const s = f === 1 ? { x: -260, w: W + 520 } : span(f); L.push({ key, f, ...s, y, h, res, draw: (p) => draw(p, s) }); };
  if (T.far !== 'none') add('far', 0.12, -470, 420, 0.8, (p, s) => drawFar(p, s, T));
  if (T.mid !== 'none') add('town', 0.32, -520, 480, 1, (p, s) => { drawMid(p, s, T.mid); haze(p.c, s.x, -520, s.w, 480, T.haze, T.moon ? 0.62 : 0.5); });
  add('wall', 0.62, T.wall === 'hall' || T.wall === 'rock' ? -640 : -420, T.wall === 'hall' || T.wall === 'rock' ? 660 : 440, T.wall === 'hall' || T.wall === 'rock' ? 0.95 : 1.15, (p, s) => { drawWall(p, s, T); haze(p.c, s.x, -640, s.w, 660, T.haze, T.moon ? 0.5 : 0.4); shadeFoot(p.c, s); });
  if (T.crowd) add('fence', 0.72, -92, 112, 1.15, (p, s) => { for (let x = s.x; x < s.x + s.w; x += 86) beam(p, x, -86, 13, 100, WOOD, 5 + (x % 9)); for (const y of [-74, -42]) for (let x = s.x - 20; x < s.x + s.w; x += 172) beam(p, x, y, 176, 13, lite(WOOD, 0.05), 7 + (x % 5)); haze(p.c, s.x, -92, s.w, 112, '#c9b68e', 0.22); });
  add('yard', 1, ['hall', 'rock'].includes(T.wall) ? -640 : -470, ['hall', 'rock'].includes(T.wall) ? 780 : 610, 1.5, (p) => drawYard(p, a));
  if (T.front !== 'none') add('front', 1.28, 60, 90, 0.8, (p, s) => drawFront(p, s, T.front));
  return L;
}
const shadeFoot = (c: C, s: Span) => { const g = c.createLinearGradient(0, -60, 0, 20); g.addColorStop(0, 'rgba(50,34,40,0)'); g.addColorStop(1, 'rgba(50,34,40,.42)'); c.fillStyle = g; c.fillRect(s.x, -60, s.w, 80); };

// ---------------- Uzak katman ----------------
function drawFar(p: Pen, s: Span, T: Theme) {
  const r = rng(4), c = p.c, hz = T.haze;
  const ridge = (y: number, amp: number, col: string, seed: number, step = 46) => { const q = rng(seed); let d = `M${s.x},0 L${s.x},${y}`; for (let x = s.x; x <= s.x + s.w; x += step) d += ` L${x},${(y - q() * amp).toFixed(1)}`; p.fill(d + ` L${s.x + s.w},0Z`, col); };
  const peaks = (y: number, amp: number, w: number, col: string, seed: number, snow: boolean) => { const q = rng(seed); for (let x = s.x - w; x < s.x + s.w + w; x += w * (0.55 + q() * 0.4)) { const h = amp * (0.6 + q() * 0.5), t = y - h; p.fill(`M${x - w * 0.7},${y + 90} L${x - w * 0.2},${t + h * 0.4} L${x},${t} L${x + w * 0.24},${t + h * 0.46} L${x + w * 0.7},${y + 90}Z`, col); p.fill(`M${x},${t} L${x + w * 0.24},${t + h * 0.46} L${x + w * 0.7},${y + 90} L${x + w * 0.06},${y + 90} L${x + w * 0.02},${t + h * 0.5}Z`, dark(col, 0.16)); if (snow) p.fill(`M${x},${t} L${x + w * 0.13},${t + h * 0.25} L${x + w * 0.06},${t + h * 0.22} L${x + w * 0.01},${t + h * 0.32} L${x - w * 0.05},${t + h * 0.2} L${x - w * 0.11},${t + h * 0.24}Z`, '#f3f5f1'); } };
  const castle = (cx: number, col: string, roof: string, lit: boolean) => {
    p.fill(`M${cx - 190},-100 C${cx - 120},-210 ${cx - 60},-226 ${cx},-232 C${cx + 90},-228 ${cx + 150},-190 ${cx + 230},-100Z`, mix(col, '#7f9a86', 0.4));
    const tower = (x: number, y: number, w: number, h: number, pt = true) => { c.fillStyle = col; c.fillRect(x, y - h, w, h); c.fillStyle = 'rgba(60,70,80,.18)'; c.fillRect(x, y - h, w * 0.4, h); if (pt) p.fill(`M${x - 5},${y - h} L${x + w / 2},${y - h - w * 1.5} L${x + w + 5},${y - h}Z`, roof); else for (let i = 0; i < 4; i++) { c.fillStyle = col; c.fillRect(x + (i * w) / 4 + 1, y - h - 6, w / 7, 7); } c.fillStyle = lit ? '#f2c76a' : 'rgba(60,64,74,.5)'; c.fillRect(x + w * 0.45, y - h * 0.7, 3, 8); if (lit) c.fillRect(x + w * 0.3, y - h * 0.4, 3, 7); };
    tower(cx - 74, -222, 150, 34, false); tower(cx - 90, -214, 26, 66); tower(cx - 30, -226, 34, 98); tower(cx + 34, -224, 24, 72); tower(cx + 70, -212, 26, 52, false);
  };
  const base = (t: number) => mix(hz, '#5f7a78', t);
  switch (T.far) {
    case 'castle': ridge(-250, 150, '#a9bdb9', 5); ridge(-205, 90, '#9bb2a9', 8); castle(s.x + s.w * 0.42, '#94a39a', '#8a8a8c', false); ridge(-120, 50, '#8ba38e', 12); for (let i = 0; i < 60; i++) { const x = s.x + r() * s.w, y = -118 - r() * 34, h = 14 + r() * 14; p.fill(`M${x - h * 0.3},${y + h} L${x},${y} L${x + h * 0.3},${y + h}Z`, '#7f9a86'); } break;
    case 'castlenight': ridge(-250, 150, '#3a4a6a', 5); ridge(-205, 90, '#33425f', 8); castle(s.x + s.w * 0.5, '#2f3b57', '#263049', true); ridge(-120, 50, '#2c3a52', 12); break;
    case 'hills': ridge(-250, 60, base(0.18), 3, 120); ridge(-200, 50, base(0.3), 7, 100); ridge(-150, 40, base(0.42), 9, 90); for (let i = 0; i < 120; i++) { const x = s.x + r() * s.w, y = -150 - r() * 70, q = 8 + r() * 12; c.fillStyle = base(0.4 + r() * 0.12); c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } break;
    case 'peaks': peaks(-170, 230, 190, mix(hz, '#7e98ab', 0.55), 5, true); peaks(-120, 130, 130, mix(hz, '#6c8896', 0.62), 11, true); ridge(-90, 30, mix(hz, '#5f7a78', 0.5), 12); break;
    case 'mesas': { const q = rng(8); c.fillStyle = '#f9e3b4'; c.beginPath(); c.arc(s.x + s.w * 0.55, -250, 46, 0, 7); c.fill(); for (let x = s.x; x < s.x + s.w; x += 150 + q() * 90) { const h = 90 + q() * 110, w = 90 + q() * 80; p.fill(`M${x},-60 L${x + 12},${-90 - h} L${x + w - 10},${-94 - h} L${x + w + 8},-60Z`, mix(hz, '#b06a4c', 0.42)); p.fill(`M${x + w * 0.62},-60 L${x + w * 0.66},${-92 - h} L${x + w - 10},${-94 - h} L${x + w + 8},-60Z`, mix(hz, '#8f4f40', 0.42)); } ridge(-110, 30, mix(hz, '#a5684c', 0.5), 5, 80); break; }
    case 'cave': ridge(-330, 120, '#3b2826', 5); ridge(-250, 110, '#4a2f29', 8); { const g = c.createLinearGradient(0, -220, 0, -50); g.addColorStop(0, 'rgba(230,110,40,0)'); g.addColorStop(1, 'rgba(240,130,50,.75)'); c.fillStyle = g; c.fillRect(s.x, -220, s.w, 180); } for (let i = 0; i < 26; i++) { const x = s.x + r() * s.w, h = 50 + r() * 120; p.fill(`M${x - 13},-470 L${x + 13},-470 L${x + 2},${-470 + h}Z`, '#2f2020'); } break;
  }
}
// ---------------- Orta katman ----------------
function pine(p: Pen, x: number, base: number, s: number, col: string, snow: boolean) {
  p.shape(`M${x - 5 * s},${base} L${x - 4 * s},${base - 40 * s} L${x + 4 * s},${base - 40 * s} L${x + 5 * s},${base}Z`, WOOD_D, { sh: 2 });
  for (let i = 0; i < 4; i++) { const y = base - (28 + i * 34) * s, w = (46 - i * 9) * s, h = 52 * s; p.shape(`M${x},${y - h} L${x + w * 0.5},${y - h * 0.3} L${x + w * 0.4},${y - h * 0.3} L${x + w},${y} L${x + w * 0.5},${y - 5 * s} L${x + w * 0.2},${y + 4 * s} L${x - w * 0.2},${y - 4 * s} L${x - w * 0.55},${y + 3 * s} L${x - w},${y} L${x - w * 0.42},${y - h * 0.3} L${x - w * 0.5},${y - h * 0.3}Z`, col, { sh: 6 * s, hi: 2 * s, line: 1.3 }); if (snow) p.fill(`M${x},${y - h} L${x + w * 0.5},${y - h * 0.3} L${x + w * 0.2},${y - h * 0.42} L${x},${y - h * 0.26} L${x - w * 0.24},${y - h * 0.44} L${x - w * 0.5},${y - h * 0.3}Z`, '#f2f5f3', 0.95); }
}
function tent(p: Pen, x: number, base: number, w: number, h: number, a: string, b: string) {
  const t = base - h; p.shape(`M${x - w / 2},${base} L${x - w * 0.42},${base - h * 0.45} L${x + w * 0.42},${base - h * 0.45} L${x + w / 2},${base}Z`, a, { sh: 5, tex: (c) => { c.fillStyle = b; for (let i = 0; i < 5; i += 2) c.fillRect(x - w / 2 + (i + 0.5) * (w / 5), base - h, w / 5, h); } });
  p.shape(`M${x - w * 0.5},${base - h * 0.42} C${x - w * 0.2},${base - h * 0.6} ${x - 8},${t + 20} ${x},${t} C${x + 8},${t + 20} ${x + w * 0.2},${base - h * 0.6} ${x + w * 0.5},${base - h * 0.42} C${x + w * 0.3},${base - h * 0.36} ${x - w * 0.3},${base - h * 0.36} ${x - w * 0.5},${base - h * 0.42}Z`, b, { sh: 6 }); p.shape(`M${x - 12},${base} L${x},${base - h * 0.36} L${x + 12},${base}Z`, '#3a2c2c', { sh: 0, hi: 0 }); p.line(`M${x},${t} l0,-20`, 2.4); p.shape(`M${x},${t - 20} l22,6 l-22,7Z`, a, { sh: 1, line: 1 });
}
function column(p: Pen, x: number, base: number, h: number, w: number, col: string, r: () => number, broken = false) {
  const t = base - h; p.shape(broken ? `M${x - w / 2},${base - 12} L${x - w / 2 + 2},${t + 14} L${x - w * 0.2},${t} L${x + w * 0.1},${t + 18} L${x + w * 0.3},${t + 6} L${x + w / 2 - 2},${t + 22} L${x + w / 2},${base - 12}Z` : `M${x - w / 2},${base - 12} L${x - w / 2 + 2},${t + 12} L${x + w / 2 - 2},${t + 12} L${x + w / 2},${base - 12}Z`, col, { sh: w * 0.22, hi: 2 });
  for (let i = 1; i < 5; i++) p.line(`M${x - w / 2 + (i * w) / 5},${base - 14} L${x - w / 2 + (i * w) / 5},${t + 24}`, 1.2, INK, 0.28); for (let y = base - 12 - 46; y > t + 26; y -= 46) p.line(`M${x - w / 2},${y} L${x + w / 2},${y}`, 1, INK, 0.45);
  p.shape(`M${x - w / 2 - 6},${base} L${x - w / 2 - 6},${base - 12} L${x + w / 2 + 6},${base - 12} L${x + w / 2 + 6},${base}Z`, lite(col, 0.1), { sh: 2 }); if (!broken) { p.shape(`M${x - w / 2 - 8},${t} L${x + w / 2 + 8},${t} L${x + w / 2 + 2},${t + 13} L${x - w / 2 - 2},${t + 13}Z`, lite(col, 0.1), { sh: 2 }); }
  if (r() < 0.5) p.line(`M${x - w * 0.2},${t + h * 0.4} l6,14 l-3,12`, 1, INK, 0.45);
}
function drawMid(p: Pen, s: Span, kind: string) {
  const r = rng(21), c = p.c; let x = s.x - 30; const end = s.x + s.w;
  switch (kind) {
    case 'houses': while (x < end) { if (r() < 0.3) { tree(p, x + 50, -110, 1 + r() * 0.3, '#6f8a56', r); x += 110; } else { const w = 130 + r() * 60; house(p, x, -100, w, 120 + r() * 70, r, r() < 0.5 ? ROOF : '#75624f', r() < 0.5 ? PLASTER : '#c9b592'); x += w + 14 + r() * 30; } }
      { const cx = s.x + s.w * 0.66; masonry(c, cx, -400, 74, 320, 18, '#a9a08e', r, 0.4); p.shape(`M${cx - 8},-398 L${cx + 37},-512 L${cx + 82},-398Z`, '#6e6a6c', { sh: 6 }); p.shape(`M${cx + 24},-360 C${cx + 24},-382 ${cx + 50},-382 ${cx + 50},-360 L${cx + 50},-330 L${cx + 24},-330Z`, '#3e3a42', { sh: 0, hi: 0 }); } break;
    case 'trees': for (let k = 0; k < 2; k++) for (x = s.x - 40 + k * 60; x < end; x += 96 + r() * 60) tree(p, x, -70 - (1 - k) * 60, 1.4 + r() * 0.7, k ? '#6d8a4c' : '#7f9a5c', r); break;
    case 'pines': for (let k = 0; k < 2; k++) for (x = s.x - 40 + k * 40; x < end; x += 80 + r() * 60) pine(p, x, -70 - (1 - k) * 50, 1.2 + r() * 0.7, k ? '#4f6d62' : '#6c8a80', true); break;
    case 'towers': for (x = s.x; x < end; x += 210 + r() * 120) { const w = 84 + r() * 40, h = 230 + r() * 120; masonry(c, x, -70 - h, w, h, 22, '#a29a8b', r, 0.45); if (r() < 0.6) { p.shape(`M${x - 12},${-68 - h} L${x + w / 2},${-160 - h} L${x + w + 12},${-68 - h}Z`, '#6b5a5c', { sh: 7 }); } else for (let i = 0; i < 4; i++) masonry(c, x - 6 + (i * (w + 12)) / 4, -92 - h, w / 6, 26, 13, '#a29a8b', r, 0.45); p.shape(`M${x + w / 2 - 7},${-h + 20} c0,-14 14,-14 14,0 l0,24 l-14,0Z`, '#33303a', { sh: 0, hi: 0 }); masonry(c, x + w, -230, 240, 170, 22, '#968e80', r, 0.4); } break;
    case 'tents': { const col = [['#e2d4ae', '#a63a31'], ['#e2d4ae', '#3b6592'], ['#d9c48a', '#5f7a4a'], ['#e8dcc0', '#8a5b2f']]; for (x = s.x; x < end; x += 150 + r() * 70) { const q = col[Math.floor(r() * 4)]; tent(p, x, -80, 130 + r() * 60, 190 + r() * 80, q[0], q[1]); if (r() < 0.3) tree(p, x + 90, -100, 1.1, '#7f9a5c', r); } break; }
    case 'ruins': for (x = s.x; x < end; x += 90 + r() * 80) { if (r() < 0.7) column(p, x, -70, 160 + r() * 190, 34, '#cfae86', r, r() < 0.5); else { p.shape(`M${x - 50},-70 L${x - 46},-240 L${x + 60},-262 L${x + 64},-70Z`, '#c79f78', { sh: 7 }); p.shape(`M${x - 16},-70 L${x - 16},-170 C${x - 16},-200 ${x + 30},-200 ${x + 30},-170 L${x + 30},-70Z`, '#7d5548', { sh: 0, hi: 0 }); } } break;
    case 'gears': for (x = s.x; x < end; x += 230 + r() * 100) { const y = -250 - r() * 90, R = 60 + r() * 40; let d = ''; for (let i = 0; i < 24; i++) { const t = (i / 24) * 6.283, q = i % 4 < 2 ? R : R * 0.84; d += `${i ? 'L' : 'M'}${x + Math.cos(t) * q},${y + Math.sin(t) * q}`; } p.shape(d + 'Z', '#6a4a40', { sh: 6 }); p.shape(`M${x - R * 0.4},${y} a${R * 0.4},${R * 0.4} 0 1 0 ${R * 0.8},0 a${R * 0.4},${R * 0.4} 0 1 0 ${-R * 0.8},0Z`, '#3a2826', { sh: 3 }); beam(p, x + 90, -470, 16, 400, '#5a3c34', 4); beam(p, x - 40, -140, 220, 14, '#5a3c34', 5); } break;
  }
}
// ---------------- Arka duvar ----------------
function drawWall(p: Pen, s: Span, T: Theme) {
  const r = rng(33), c = p.c, x0 = s.x, x1 = s.x + s.w, B = [['#3b6592', '#e2d4ae'], ['#a63a31', '#e2d4ae']];
  const stoneRun = (h: number, col: string, merlon: boolean) => { masonry(c, x0, -h, s.w, h + 14, 27, col, r, 0.42); if (merlon) for (let x = x0; x < x1; x += 58) masonry(c, x, -h - 34, 36, 36, 18, col, r, 0.42); p.line(`M${x0},${-h} L${x1},${-h}`, 5, dark(col, 0.5)); p.line(`M${x0},${-h - 3} L${x1},${-h - 3}`, 2, lite(col, 0.4)); };
  const ivy = (n: number, y: number) => { for (let i = 0; i < n; i++) { const gx = x0 + r() * s.w; for (let k = 0; k < 46; k++) { const t = k / 46, yy = y + t * 130 * (0.5 + r() * 0.5), x = gx + (r() - 0.5) * 70 * (1 - t * 0.7); c.fillStyle = r() < 0.5 ? '#667d4c' : '#516a40'; c.strokeStyle = 'rgba(35,40,24,.6)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(x, yy, 5.6, 3.8, r() * 3, 0, 7); c.fill(); c.stroke(); } } };
  switch (T.wall) {
    case 'stone': stoneRun(226, STONE, true); for (let x = x0 + 150, i = 0; x < x1; x += 330, i++) { masonry(c, x, -238, 40, 250, 25, lite(STONE, 0.1), r, 0.45); banner(p, x + 185, -206, 50, 118, B[i % 2][0], B[i % 2][1]); } ivy(9, -228); break;
    case 'street': for (let x = x0 - 20; x < x1; ) { const w = 170 + r() * 70; house(p, x, 0, w, 190 + r() * 40, r, r() < 0.6 ? ROOF : '#6e5c4a', ['#d8c7a2', '#c7a98a', '#cfd0b4', '#d9b79a'][Math.floor(r() * 4)]); p.shape(`M${x + w * 0.1},0 L${x + w * 0.1},-66 C${x + w * 0.1},-82 ${x + w * 0.32},-82 ${x + w * 0.32},-66 L${x + w * 0.32},0Z`, WOOD_D, { sh: 3 }); x += w + 6; }
      for (let x = x0; x < x1; x += 260) { p.line(`M${x},-250 Q${x + 130},-200 ${x + 260},-250`, 1.6, INK, 0.7); for (let i = 1; i < 8; i++) { const t = i / 8, X = x + 260 * t, Y = -250 + 100 * t * (1 - t); p.shape(`M${X - 9},${Y} L${X + 9},${Y} L${X},${Y + 20}Z`, ['#a63a31', '#e2d4ae', '#3b6592', '#c1974a'][i % 4], { sh: 1.4, line: 1 }); } } break;
    case 'forest': for (let k = 0; k < 2; k++) for (let x = x0 - 30 + k * 70; x < x1; x += 120 + r() * 70) tree(p, x, 6 - (1 - k) * 26, 1.7 + r() * 0.6, k ? '#58743e' : '#6a8649', r); for (let x = x0; x < x1; x += 40 + r() * 30) { const h = 24 + r() * 26; p.shape(`M${x - 34},8 C${x - 40},${-h} ${x - 8},${-h * 1.4} ${x},${-h} C${x + 10},${-h * 1.5} ${x + 40},${-h} ${x + 34},8Z`, '#536e3a', { sh: 6, line: 1.2 }); } break;
    case 'parapet': stoneRun(104, STONE, true); for (let x = x0 + 220, i = 0; x < x1; x += 420, i++) { p.line(`M${x},-20 L${x},-360`, 7); p.line(`M${x},-20 L${x},-360`, 4, WOOD); p.shape(`M${x + 3},-356 C${x + 40},-368 ${x + 60},-340 ${x + 104},-350 L${x + 92},-318 L${x + 104},-290 C${x + 62},-282 ${x + 40},-306 ${x + 3},-296Z`, B[i % 2][0], { sh: 4 }); } break;
    case 'tribune': for (let row = 2; row >= 0; row--) { const y = -60 - row * 58; beam(p, x0, y - 6, s.w, 64, mix(WOOD, '#5c3f2b', row * 0.2), 5 + row); for (let x = x0 + (row % 2) * 24; x < x1; x += 50 + r() * 20) { const q = CROWD[Math.floor(r() * CROWD.length)]; c.save(); c.translate(x, y + 2); c.scale(0.94, 0.94); q.draw(p, true); c.restore(); } beam(p, x0, y + 4, s.w, 12, lite(WOOD, 0.08), 9 + row); }
      for (let x = x0 + 40, i = 0; x < x1; x += 300, i++) { beam(p, x, -330, 12, 330, WOOD_D, 5); p.shape(`M${x - 8},-330 L${x + 308},-330 L${x + 296},-286 ${Array.from({ length: 8 }, (_, k) => `Q${x + 280 - k * 36},-266 ${x + 262 - k * 36},-286`).join(' ')} L${x},-286Z`, B[i % 2][0], { sh: 6, tex: (q) => { q.fillStyle = B[i % 2][1]; for (let k = 0; k < 9; k += 2) q.fillRect(x + k * 36, -340, 36, 90); } }); } beam(p, x0, -12, s.w, 26, WOOD_D, 3); break;
    case 'cliff': case 'rock': { const snow = T.wall === 'cliff', H = snow ? 250 : 600, col = snow ? '#8a96a0' : '#4d3933'; c.fillStyle = dark(col, 0.3); c.fillRect(x0, -H, s.w, H + 14); for (let y = -H; y < 14; y += 50) for (let x = x0 - r() * 60; x < x1; ) { const w = 70 + r() * 90, h = 44 + r() * 26; p.shape(`M${x},${y + h * 0.3} L${x + w * 0.3},${y - 6 + r() * 8} L${x + w * 0.8},${y + r() * 8} L${x + w},${y + h * 0.5} L${x + w * 0.84},${y + h} L${x + w * 0.2},${y + h * 1.04}Z`, r() < 0.5 ? dark(col, r() * 0.16) : lite(col, r() * 0.12), { sh: 8, hi: 3, line: 1.2 }); if (snow && r() < 0.6) p.shape(`M${x + 4},${y + h * 0.28} L${x + w * 0.3},${y - 7} L${x + w * 0.8},${y - 2} L${x + w - 3},${y + h * 0.44} C${x + w * 0.7},${y + h * 0.2} ${x + w * 0.3},${y + h * 0.34} ${x + 4},${y + h * 0.28}Z`, '#eef3f3', { sh: 2, line: 1 }); x += w * 0.92; }
      if (!snow) for (let i = 0; i < 9; i++) { const x = x0 + (i + r() * 0.6) * (s.w / 9); c.strokeStyle = '#ff9a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, -500); for (let k = 0; k < 9; k++) c.lineTo(x + (r() - 0.5) * 50, -500 + k * 62); c.stroke(); c.strokeStyle = 'rgba(255,220,130,.8)'; c.lineWidth = 1; c.stroke(); } break; }
    case 'broken': for (let x = x0; x < x1; ) { const w = 120 + r() * 130, h = 90 + r() * 150; masonry(c, x, -h, w, h + 14, 30, '#c9a47c', r, 0.42); x += w; } for (let x = x0 + 70; x < x1; x += 230 + r() * 70) column(p, x, 0, 250 + r() * 90, 44, '#d6b78c', r, r() < 0.4); ivy(4, -160); break;
    case 'hall': { masonry(c, x0, -640, s.w, 654, 40, '#8b7a7c', r, 0.4); for (let x = x0 + 60, i = 0; x < x1; x += 270, i++) { // vitray pencereler
        const cx = x + 100, cols = ['#a63a31', '#3b6592', '#c1974a', '#5f7a4a', '#7a3f6d', '#3c8f8a']; p.shape(`M${cx - 46},-150 L${cx - 46},-400 C${cx - 46},-470 ${cx},-500 ${cx},-510 C${cx},-500 ${cx + 46},-470 ${cx + 46},-400 L${cx + 46},-150Z`, '#5c4c50', { sh: 5 }); c.save(); c.beginPath(); c.moveTo(cx - 37, -158); c.lineTo(cx - 37, -398); c.bezierCurveTo(cx - 37, -460, cx, -486, cx, -494); c.bezierCurveTo(cx, -486, cx + 37, -460, cx + 37, -398); c.lineTo(cx + 37, -158); c.closePath(); c.clip(); for (let yy = -500; yy < -150; yy += 26) for (let k = 0; k < 3; k++) { c.fillStyle = lite(cols[(i + k + Math.floor(r() * 6)) % 6], 0.3 + r() * 0.2); c.fillRect(cx - 37 + k * 25, yy, 25, 26); } c.strokeStyle = INK; c.lineWidth = 2; for (let yy = -500; yy < -150; yy += 26) { c.beginPath(); c.moveTo(cx - 40, yy); c.lineTo(cx + 40, yy); c.stroke(); } for (const k of [-12, 13]) { c.beginPath(); c.moveTo(cx + k, -500); c.lineTo(cx + k, -150); c.stroke(); } c.restore();
        column(p, x - 34, 0, 600, 46, '#a08f8c', r); const q = cols[(i * 2) % 6]; banner(p, x + 204, -430, 58, 230, q, '#e2d4ae'); } break; }
  }
}
function drawFront(p: Pen, s: Span, kind: string) {
  const r = rng(77), c = p.c; c.filter = 'blur(1.6px)'; const y0 = 150;
  if (kind === 'grass') for (let x = s.x; x < s.x + s.w; x += 9 + r() * 26) { const h = 14 + r() * 26, k = (r() - 0.5) * 16; c.fillStyle = r() < 0.5 ? '#3d3a26' : '#4a4630'; c.beginPath(); c.moveTo(x - 3, y0); c.quadraticCurveTo(x, 130 - h * 0.5, x + k, 128 - h); c.quadraticCurveTo(x + 4, 130 - h * 0.4, x + 4, y0); c.fill(); }
  else for (let x = s.x; x < s.x + s.w; x += 80 + r() * 160) { const w = 60 + r() * 90, h = 18 + r() * 22; c.fillStyle = kind === 'snow' ? '#dfe8ec' : '#6e4f40'; c.beginPath(); c.ellipse(x, y0, w, h, 0, 0, 7); c.fill(); }
  c.filter = 'none';
}
// ---------------- Oyun düzlemi ----------------
const GROUND: Record<string, [string, string, string, string]> = { dirt: ['#b3915f', '#98764c', '#604731', '#c8a873'], cobble: ['#a89a84', '#8f8371', '#5f5449', '#c2b59c'], grass: ['#7f9150', '#7a6a42', '#4f402c', '#a3b368'], flag: ['#a29a8b', '#8b8376', '#5a544c', '#bdb5a4'], sand: ['#dcc083', '#c4a468', '#8d6f45', '#ecd59d'], snow: ['#eef3f3', '#d3dfe5', '#93a5b3', '#ffffff'], marble: ['#dcc09a', '#c09c76', '#80604a', '#efd8b2'], ash: ['#5c4a46', '#463835', '#2a2122', '#7a625a'], tiles: ['#94726a', '#77585a', '#4a383e', '#b38c7e'] };
function drawYard(p: Pen, a: Arena) {
  const r = rng(9), c = p.c, W = a.width, L = -260, R = W + 260, T = a.theme, G = GROUND[T.ground], night = !!T.moon;
  const g = c.createLinearGradient(0, -8, 0, 140); g.addColorStop(0, G[0]); g.addColorStop(0.25, G[1]); g.addColorStop(1, G[2]); c.fillStyle = g; c.fillRect(L, -4, R - L, 150); c.fillStyle = G[3]; c.fillRect(L, -6, R - L, 7);
  const soft = ['dirt', 'grass', 'sand', 'snow', 'ash'].includes(T.ground);
  if (soft) {
    for (let i = 0; i < 420; i++) { c.fillStyle = r() < 0.5 ? rgba(dark(G[1], 0.5), 0.08 + r() * 0.12) : rgba(lite(G[0], 0.5), 0.08 + r() * 0.12); c.beginPath(); c.ellipse(L + r() * (R - L), 4 + r() * 130, 10 + r() * 44, 1.4 + r() * 3.6, 0, 0, 7); c.fill(); }
    for (let i = 0; i < (T.ground === 'snow' ? 50 : T.ground === 'sand' ? 80 : 230); i++) { const y = 6 + Math.pow(r(), 0.8) * 118, q = 0.5 + y / 110, x = L + r() * (R - L), w = (10 + r() * 20) * q, h = (4 + r() * 5) * q; p.shape(`M${x - w / 2},${y} C${x - w / 2},${y - h} ${x + w / 2},${y - h} ${x + w / 2},${y} C${x + w / 2},${y + h * 0.7} ${x - w / 2},${y + h * 0.7} ${x - w / 2},${y}Z`, mix(mix('#9c9080', '#7f6f5c', r()), G[1], 0.3), { sh: 1.4 * q, hi: 1, line: 1, ink: rgba('#231914', 0.6) }); }
  } else for (let y = 0, j = 0; y < 146; j++) { const h = 16 + j * 8; for (let x = L - r() * 60; x < R; ) { const w = (T.ground === 'cobble' ? 26 : 60) * (1 + j * 0.3) * (0.7 + r() * 0.6); stone(c, x, y, w, h, T.ground === 'tiles' ? ((j + Math.floor(x / 90)) % 2 ? '#8d6a62' : '#6f5358') : mix(G[0], G[1], 0.3 + r() * 0.5), r, 0.5); x += w; } y += h; }
  p.line(`M${L},-5 L${R},-5`, 1.6, INK, 0.6);
  const tuft = (x: number, y: number, s: number) => { for (let i = 0; i < 6; i++) { const k = (i - 2.5) * 3 * s, h = (9 + r() * 9) * s; p.line(`M${x + k * 0.4},${y} Q${x + k * 0.6},${y - h * 0.6} ${x + k * 1.4},${y - h}`, 2.6 * s, '#3f4a28'); p.line(`M${x + k * 0.4},${y} Q${x + k * 0.6},${y - h * 0.6} ${x + k * 1.4},${y - h}`, 1.4 * s, r() < 0.5 ? '#7f8f4a' : '#96a256'); } };
  // --- Arenanın iki ucu --- (kapalı mekânda duvar tavana kadar sürer)
  const indoor = ['hall', 'rock'].includes(T.wall);
  for (const dy of indoor ? [-460, 0] : [0]) for (const s of [0, 1]) {
    c.save(); c.translate(0, dy);
    const x = s ? W - 14 : L, w = 274, e = s ? W - 14 : 14;
    if (T.bound === 'cliff') { const col = T.ground === 'snow' ? '#7f8c97' : '#4a3732'; c.fillStyle = dark(col, 0.35); c.fillRect(x, -470, w, 466); for (let y = -470; y < -10; y += 64) for (let k = 0; k < 4; k++) { const X = x + k * 66 - r() * 14; p.shape(`M${X},${y + 20} L${X + 26},${y - 4} L${X + 66},${y + 6} L${X + 80},${y + 40} L${X + 60},${y + 66} L${X + 14},${y + 62}Z`, r() < 0.5 ? dark(col, r() * 0.2) : col, { sh: 8, hi: 3, line: 1.4 }); } }
    else if (T.bound === 'trees') { c.fillStyle = '#33442a'; c.fillRect(x, -470, w, 466); for (let i = 0; i < 26; i++) { const X = x + r() * w, Y = -470 + r() * 440, q = 40 + r() * 26; p.shape(`M${X - q},${Y} C${X - q},${Y - q} ${X + q},${Y - q} ${X + q},${Y} C${X + q * 0.8},${Y + q * 0.7} ${X - q * 0.8},${Y + q * 0.7} ${X - q},${Y}Z`, r() < 0.5 ? '#4d6838' : '#5c7842', { sh: 9, hi: 3, line: 1.4 }); } p.shape(`M${e - 16},-4 C${e - 8},-120 ${e - 14},-300 ${e - 10},-470 L${e + 12},-470 C${e + 8},-300 ${e + 14},-120 ${e + 18},-4Z`, WOOD_D, { sh: 5, tex: grainTex(e - 18, -470, 40, 466, true, 5) }); }
    else { masonry(c, x, -470, w, 466, 34, T.bound === 'column' ? (T.ground === 'tiles' ? '#7f6e70' : '#c29c76') : T.bound === 'house' ? '#b59f80' : '#93897a', r, 0.75); c.fillStyle = 'rgba(40,24,34,.26)'; c.fillRect(x, -470, w, 466); if (T.bound === 'column') column(p, e, -4, 466, 40, T.ground === 'tiles' ? '#a08f8c' : '#dcbf96', r); else if (T.bound === 'gate' || T.bound === 'house') { beam(p, e - 11, -470, 22, 466, WOOD, 4); for (let y = -430; y < -40; y += 90) brace(p, e + (s ? 14 : -14), y, e + (s ? 90 : -90), y + 60, 11, WOOD); } else p.shape(`M${e - 9},-470 L${e + 9},-470 L${e + 9},-5 L${e - 9},-5Z`, '#b3a996', { sh: 3, tex: (q) => { q.strokeStyle = rgba(INK, 0.6); q.lineWidth = 1.2; for (let y = -450; y < 0; y += 38) { q.beginPath(); q.moveTo(e - 9, y); q.lineTo(e + 9, y); q.stroke(); } } }); }
    c.restore();
  }
  if (['dirt', 'grass'].includes(T.ground)) for (let x = 40; x < W; x += (T.ground === 'grass' ? 34 : 260) + r() * 60) tuft(x, -4, 0.7 + r() * 0.4);
  const top = (x: number, w: number, y: number) => p.line(`M${x},${y} L${x + w},${y}`, 1.6, '#f0dcae', 0.75);
  const LOOKS: Record<string, (x: number, w: number, y: number) => void> = { scaffold, cart, crates, roof, stall, stallbig: stall, log, treehut, arch, merlon: arch, hoard, stand, dais, ledge, ledgehigh: ledge, colonnade, slab, iron, crucible, balcony, throne };
  for (const q of a.platforms) LOOKS[q.look](q.x, q.w, q.y);
  for (const [t, x, k] of a.theme.props) prop(t as string, x as number, (k as number) ?? 1);
  if (night) haze(c, L, -470, R - L, 610, '#2a3557', 0.34);

  function prop(t: string, x: number, k: number) {
    switch (t) {
      case 'barrel': barrel(p, x, -4, k); break; case 'crate': crate(p, x, -58, 62, 54, 9); break; case 'rack': rack(x); break; case 'target': target(x); break;
      case 'tree': tree(p, x, -4, k, '#5f7c42', r); break; case 'pine': pine(p, x, -4, k, '#476357', true); break; case 'column': column(p, x, -4, 260 * k, 40, '#dcbf96', r, true); break;
      case 'banner': p.line(`M${x},-4 L${x},-250`, 7); p.line(`M${x},-4 L${x},-250`, 4, WOOD); banner(p, x, -244, 44, 104, k ? '#a63a31' : '#3b6592', '#e2d4ae'); break;
      case 'rock': p.shape(`M${x - 44 * k},-4 L${x - 38 * k},${-30 * k} L${x - 12 * k},${-52 * k} L${x + 22 * k},${-44 * k} L${x + 46 * k},${-4}Z`, T.ground === 'snow' ? '#8a96a0' : '#8c8678', { sh: 9 * k, hi: 4 }); if (T.ground === 'snow') p.shape(`M${x - 38 * k},${-30 * k} L${x - 12 * k},${-53 * k} L${x + 22 * k},${-45 * k} L${x + 32 * k},${-26 * k} C${x + 10 * k},${-36 * k} ${x - 16 * k},${-26 * k} ${x - 38 * k},${-30 * k}Z`, '#f2f6f6', { sh: 2 }); else p.line(`M${x - 10 * k},${-48 * k} l6,20 l14,10`, 1, INK, 0.4); break;
      case 'bush': for (const [dx, q] of [[-26, 24], [24, 26], [0, 32]]) p.shape(`M${x + dx - q},-4 C${x + dx - q * 1.2},${-q} ${x + dx - q * 0.3},${-q * 1.7} ${x + dx},${-q * 1.3} C${x + dx + q * 0.5},${-q * 1.8} ${x + dx + q * 1.3},${-q} ${x + dx + q},-4Z`, '#688347', { sh: 6, hi: 2 }); break;
      case 'sack': sack(x, -4, 1); sack(x + 34, -4, 0.86); break;
      case 'basket': for (const [dx, cc] of [[0, '#b4503c'], [46, '#a9b04c']] as const) { for (let i = 0; i < 6; i++) p.shape(`M${x + dx - 15 + i * 6},-26 a6,6 0 1 1 0.01,0Z`, cc, { sh: 2, line: 1.1 }); p.shape(`M${x + dx - 22},-28 L${x + dx + 22},-28 L${x + dx + 16},-4 L${x + dx - 16},-4Z`, '#a87d48', { sh: 4, tex: grainTex(x + dx - 24, -30, 48, 28, false, 3) }); } break;
      case 'lamp': p.line(`M${x},-4 L${x},-190`, 7); p.line(`M${x},-4 L${x},-190`, 4, IRON); p.line(`M${x},-186 l26,0`, 5); p.line(`M${x},-186 l26,0`, 2.6, IRON); p.shape(`M${x + 17},-180 L${x + 35},-180 L${x + 38},-150 L${x + 14},-150Z`, '#f0d48a', { sh: 3 }); p.line(`M${x + 26},-180 l0,30`, 1.4); p.shape(`M${x + 12},-180 L${x + 26},-192 L${x + 40},-180Z`, IRON, { sh: 2 }); break;
      case 'brazier': for (const d of [-14, 0, 14]) p.line(`M${x + d * 0.5},-50 L${x + d * 1.3},-4`, 6); for (const d of [-14, 0, 14]) p.line(`M${x + d * 0.5},-50 L${x + d * 1.3},-4`, 3.2, IRON); p.shape(`M${x - 25},-72 L${x + 25},-72 C${x + 22},-52 ${x + 10},-46 ${x},-46 C${x - 10},-46 ${x - 22},-52 ${x - 25},-72Z`, IRON, { sh: 4 }); for (let i = 0; i < 6; i++) p.shape(`M${x - 20 + i * 7},-71 l3,-7 l6,2 l1,5Z`, i % 2 ? '#e0672c' : '#4b2620', { sh: 1, line: 1 }); break;
      case 'candle': p.line(`M${x},-4 L${x},-128`, 7); p.line(`M${x},-4 L${x},-128`, 4, '#a8843f'); p.line(`M${x - 24},-110 C${x - 24},-96 ${x + 24},-96 ${x + 24},-110`, 6); p.line(`M${x - 24},-110 C${x - 24},-96 ${x + 24},-96 ${x + 24},-110`, 3, '#a8843f'); p.shape(`M${x - 16},-4 L${x - 6},-14 L${x + 6},-14 L${x + 16},-4Z`, '#a8843f', { sh: 2 }); for (const d of [-24, 0, 24]) p.shape(`M${x + d - 3.4},${d ? -112 : -128} l0,-14 l6.8,0 l0,14Z`, '#efe6d2', { sh: 1.4, line: 1.1 }); break;
      case 'lance': rack(x); break;
      case 'statue': p.shape(`M${x - 34},-4 L${x - 30},-40 L${x + 30},-40 L${x + 34},-4Z`, '#cfae86', { sh: 5 }); p.shape(`M${x - 18},-40 C${x - 26},-90 ${x - 24},-130 ${x - 10},-146 C${x - 14},-172 ${x + 14},-172 ${x + 10},-146 C${x + 26},-128 ${x + 24},-90 ${x + 18},-40Z`, '#d9bd97', { sh: 7 }); p.line(`M${x - 8},-140 C${x - 4},-110 ${x - 10},-80 ${x - 6},-44 M${x + 8},-134 C${x + 12},-104 ${x + 6},-80 ${x + 10},-44 M${x - 22},-110 C${x - 6},-98 ${x + 10},-100 ${x + 22},-112`, 1.3, INK, 0.45); break;
      case 'urn': p.shape(`M${x - 12},-4 C${x - 30},-26 ${x - 26},-50 ${x - 10},-60 L${x - 13},-70 L${x + 13},-70 L${x + 10},-60 C${x + 26},-50 ${x + 30},-26 ${x + 12},-4Z`, '#b86f4a', { sh: 5 }); p.line(`M${x - 23},-44 C${x - 8},-38 ${x + 8},-38 ${x + 23},-44 M${x - 25},-32 C${x - 8},-26 ${x + 8},-26 ${x + 25},-32`, 1.8, '#3a2826', 0.8); break;
      case 'anvil': anvil(x); break;
      case 'dye': { const cc = ['#7a3f6d', '#3c8f8a', '#c1974a', '#a63a31', '#3b6592'][Math.floor(x / 97) % 5]; p.shape(`M${x - 34},-44 L${x + 34},-44 L${x + 28},-4 L${x - 28},-4Z`, WOOD, { sh: 5, tex: grainTex(x - 36, -46, 72, 44, true, 4) }); p.shape(`M${x - 34},-44 C${x - 30},-52 ${x + 30},-52 ${x + 34},-44 C${x + 30},-37 ${x - 30},-37 ${x - 34},-44Z`, cc, { sh: 2, hi: 2 }); p.line(`M${x - 32},-30 C${x - 10},-25 ${x + 10},-25 ${x + 32},-30`, 3, IRON); p.shape(`M${x + 14},-44 C${x + 16},-34 ${x + 12},-26 ${x + 17},-20 C${x + 22},-26 ${x + 19},-36 ${x + 22},-44Z`, cc, { sh: 1, line: 1 }); p.line(`M${x - 6},-44 L${x - 20},-96`, 5); p.line(`M${x - 6},-44 L${x - 20},-96`, 2.8, WOOD); break; }
    }
  }
  function sack(sx: number, sy: number, s: number) { p.shape(`M${sx - 24 * s},${sy} C${sx - 30 * s},${sy - 24 * s} ${sx - 14 * s},${sy - 36 * s} ${sx - 4 * s},${sy - 36 * s} L${sx - 7 * s},${sy - 44 * s} L${sx + 8 * s},${sy - 43 * s} L${sx + 5 * s},${sy - 36 * s} C${sx + 20 * s},${sy - 34 * s} ${sx + 28 * s},${sy - 18 * s} ${sx + 24 * s},${sy}Z`, '#b79d6c', { sh: 5 }); p.line(`M${sx - 5 * s},${sy - 36 * s} L${sx + 6 * s},${sy - 36 * s}`, 2.4, WOOD_D); p.line(`M${sx - 10 * s},${sy - 24 * s} q${8 * s},${6 * s} ${4 * s},${16 * s}`, 1, INK, 0.35); }
  function anvil(ax: number) { p.shape(`M${ax - 20},-4 L${ax - 17},-34 L${ax + 17},-34 L${ax + 20},-4Z`, WOOD_D, { sh: 4, tex: grainTex(ax - 20, -36, 40, 34, true, 5) }); p.line(`M${ax - 18.6},-16 C${ax - 6},-13 ${ax + 6},-13 ${ax + 18.6},-16`, 3, IRON); p.shape(`M${ax - 16},-34 L${ax - 9},-44 L${ax - 10},-50 C${ax - 24},-50 ${ax - 34},-56 ${ax - 40},-62 L${ax + 24},-62 L${ax + 24},-52 L${ax + 11},-49 L${ax + 10},-44 L${ax + 17},-34Z`, IRON, { sh: 3, hi: 2, tex: steelTex(ax - 40, -62, 66, 30, 4) }); p.line(`M${ax - 36},-61 L${ax + 23},-61`, 1.6, '#d6dade', 0.85); }
  // --- Platformlar ---
  function stall(x: number, w: number, y: number) { const col = x % 40 < 20 ? '#a63a31' : '#5f7a4a'; for (const k of [0.03, 0.95]) beam(p, x + w * k, y + 10, 11, -y - 14, WOOD, 4 + k * 5); beam(p, x + 14, -62, w - 28, 12, WOOD, 6); for (const k of [0.12, 0.82]) beam(p, x + w * k, -52, 10, 48, WOOD_D, 5); for (let q = x + 26, i = 0; q < x + w - 46; q += 42, i++) { const cc = ['#b4503c', '#c9a24a', '#8fa04a', '#c77a3c'][i % 4]; for (let j = 0; j < 5; j++) p.shape(`M${q + j * 7},-66 a6,6 0 1 1 0.01,0Z`, cc, { sh: 2, line: 1 }); } p.shape(`M${x + 14},-50 L${x + w - 14},-50 L${x + w - 18},-14 L${x + 18},-14Z`, '#6f4b32', { sh: 4, tex: grainTex(x, -50, w, 40) }); const n = Math.round(w / 34); p.shape(`M${x + 6},${y + 8} L${x + w - 6},${y + 8} L${x + w + 10},${y + 44} ${Array.from({ length: n }, (_, i) => `Q${x + w + 10 - (i + 0.5) * ((w + 20) / n)},${y + 60} ${x + w + 10 - (i + 1) * ((w + 20) / n)},${y + 44}`).join(' ')}Z`, col, { sh: 5, tex: (q) => { q.fillStyle = '#e8dcc0'; for (let i = 0; i < n; i += 2) q.fillRect(x - 10 + i * ((w + 20) / n), y, (w + 20) / n, 70); } }); beam(p, x, y, w, 10, lite(WOOD, 0.08), 7); top(x, w, y); }
  function log(x: number, w: number, y: number) { for (const k of [0.1, 0.84]) { brace(p, x + w * k - 14, -4, x + w * k + 16, y + 14, 12, WOOD); brace(p, x + w * k + 30, -4, x + w * k, y + 14, 12, WOOD); } p.shape(`M${x},${y} L${x + w},${y} C${x + w + 14},${y + 6} ${x + w + 14},${y + 22} ${x + w},${y + 28} L${x},${y + 28} C${x - 12},${y + 22} ${x - 12},${y + 6} ${x},${y}Z`, '#7a5a3c', { sh: 6, hi: 2, tex: grainTex(x - 12, y, w + 26, 30, false, 8) }); p.shape(`M${x + w},${y} C${x + w + 14},${y + 6} ${x + w + 14},${y + 22} ${x + w},${y + 28} C${x + w - 11},${y + 22} ${x + w - 11},${y + 6} ${x + w},${y}Z`, '#c9a06a', { sh: 2 }); p.line(`M${x + w + 1},${y + 8} c5,3 5,10 0,13`, 1, INK, 0.6); if (T.ground === 'snow') p.shape(`M${x - 6},${y + 4} C${x + 10},${y - 7} ${x + w - 10},${y - 7} ${x + w + 4},${y + 3} C${x + w * 0.8},${y + 12} ${x + w * 0.6},${y + 5} ${x + w * 0.4},${y + 11} C${x + w * 0.2},${y + 4} ${x + 10},${y + 12} ${x - 6},${y + 4}Z`, '#f4f8f8', { sh: 2 }); else for (let i = 0; i < 26; i++) { c.fillStyle = r() < 0.5 ? '#7f9150' : '#667d4c'; c.beginPath(); c.ellipse(x + r() * w, y + 1 + r() * 5, 8, 3.4, 0, 0, 7); c.fill(); } top(x, w, y); }
  function treehut(x: number, w: number, y: number) { const m = x + w / 2; p.shape(`M${m - 26},-4 C${m - 14},-80 ${m - 20},${y + 60} ${m - 34},${y + 16} L${m + 34},${y + 16} C${m + 20},${y + 60} ${m + 14},-80 ${m + 30},-4Z`, WOOD_D, { sh: 9, tex: grainTex(m - 36, y, 74, -y, true, 5) }); brace(p, m - 10, y + 84, x + 24, y + 14, 11, WOOD); brace(p, m + 10, y + 84, x + w - 24, y + 14, 11, WOOD); for (const [dx, q] of [[-w * 0.3, 30], [w * 0.3, 30], [-w * 0.1, 26], [w * 0.14, 26]]) p.shape(`M${m + dx - q},${y + 14} C${m + dx - q},${y + 44} ${m + dx + q},${y + 46} ${m + dx + q},${y + 14}Z`, '#5f7c42', { sh: 6 }); deck(x, w, y); p.line(`M${x + w - 30},${y + 14} L${x + w - 34},-6 M${x + w - 14},${y + 14} L${x + w - 18},-6`, 3, '#b79d6c'); for (let q = y + 30; q < -10; q += 22) p.line(`M${x + w - 32},${q} l16,0`, 4, WOOD); }
  function arch(x: number, w: number, y: number) { const col = T.moon ? '#7f8494' : T.ground === 'grass' ? '#98957f' : '#a39a8a', h = -y; c.save(); c.beginPath(); c.rect(x, y, w, h - 4); const n = Math.max(1, Math.round(w / 150)); for (let i = 0; i < n; i++) { const q = x + (i + 0.5) * (w / n), R2 = w / n / 2 - 18; c.moveTo(q + R2, -4); c.lineTo(q + R2, y + 28 + R2 * 0.7); c.bezierCurveTo(q + R2, y + 22, q - R2, y + 22, q - R2, y + 28 + R2 * 0.7); c.lineTo(q - R2, -4); c.closePath(); } c.clip('evenodd'); masonry(c, x, y, w, h, 24, col, r, 0.8); c.restore(); for (let i = 0; i < n; i++) { const q = x + (i + 0.5) * (w / n), R2 = w / n / 2 - 18; c.fillStyle = 'rgba(30,20,28,.55)'; c.beginPath(); c.moveTo(q + R2, -4); c.lineTo(q + R2, y + 28 + R2 * 0.7); c.bezierCurveTo(q + R2, y + 22, q - R2, y + 22, q - R2, y + 28 + R2 * 0.7); c.lineTo(q - R2, -4); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); } p.shape(`M${x - 6},${y} L${x + w + 6},${y} L${x + w + 2},${y + 13} L${x - 2},${y + 13}Z`, lite(col, 0.16), { sh: 2.4 }); p.line(`M${x},${-4} L${x},${y + 13} M${x + w},-4 L${x + w},${y + 13}`, 1.8); top(x, w, y); }
  function hoard(x: number, w: number, y: number) { for (const k of [0.06, 0.9]) beam(p, x + w * k, y + 10, 13, -y - 14, WOOD_D, 5 + k * 3); brace(p, x + w * 0.1, y + 80, x + w * 0.42, y + 16, 10); brace(p, x + w * 0.92, y + 80, x + w * 0.6, y + 16, 10); beam(p, x + 14, y * 0.5, w - 28, 10, WOOD, 4); const lx = x + w * 0.42; p.line(`M${lx},-4 L${lx},${y + 12} M${lx + 26},-4 L${lx + 26},${y + 12}`, 7); p.line(`M${lx},-4 L${lx},${y + 12} M${lx + 26},-4 L${lx + 26},${y + 12}`, 4.4, WOOD); for (let q = -24; q > y + 14; q -= 24) { p.line(`M${lx},${q} l26,0`, 5.4); p.line(`M${lx},${q} l26,0`, 3, lite(WOOD, 0.12)); } deck(x, w, y); }
  function stand(x: number, w: number, y: number) { for (const k of [0.03, 0.34, 0.64, 0.94]) beam(p, x + w * k, y + 10, 12, -y - 14, WOOD_D, 4 + k * 9); const n = Math.round(w / 40); p.shape(`M${x + 4},${y + 12} L${x + w - 4},${y + 12} L${x + w - 4},${y + 52} ${Array.from({ length: n }, (_, i) => `L${x + w - 4 - (i + 0.5) * ((w - 8) / n)},${y + 72} L${x + w - 4 - (i + 1) * ((w - 8) / n)},${y + 52}`).join(' ')}Z`, x < W / 2 ? '#3b6592' : '#a63a31', { sh: 4, tex: (q) => { q.fillStyle = '#e2d4ae'; for (let i = 0; i < n; i += 2) q.fillRect(x + 4 + i * ((w - 8) / n), y, (w - 8) / n, 90); } }); deck(x, w, y); }
  function dais(x: number, w: number, y: number) { masonry(c, x + 16, y + 14, w - 32, -y - 18, 26, '#b8a98c', r, 0.75); for (let i = 0; i < 3; i++) p.shape(`M${x + 40 + i * ((w - 80) / 3)},-4 l0,${y * 0.55} c0,-26 ${(w - 80) / 3 - 16},-26 ${(w - 80) / 3 - 16},0 l0,${-y * 0.55}Z`, '#5e4a42', { sh: 5 }); banner(p, x + w / 2, y + 20, 60, 96, '#c1974a', '#70231f'); p.shape(`M${x - 4},${y} L${x + w + 4},${y} L${x + w - 4},${y + 15} L${x + 4},${y + 15}Z`, '#d3c4a4', { sh: 3 }); top(x, w, y); }
  function ledge(x: number, w: number, y: number) { const snow = T.ground === 'snow', col = snow ? '#7f8c97' : '#8c8678'; for (const k of [0.16, 0.8]) p.shape(`M${x + w * k - 30},-4 L${x + w * k - 18},${y * 0.5} L${x + w * k - 26},${y + 24} L${x + w * k + 28},${y + 24} L${x + w * k + 18},${y * 0.45} L${x + w * k + 32},-4Z`, dark(col, 0.14), { sh: 9, hi: 3 }); p.shape(`M${x - 8},${y} L${x + w + 8},${y} L${x + w - 4},${y + 24} L${x + w * 0.74},${y + 40} L${x + w * 0.5},${y + 28} L${x + w * 0.24},${y + 42} L${x + 8},${y + 24}Z`, col, { sh: 8, hi: 3 }); p.line(`M${x + 30},${y + 14} l26,8 M${x + w * 0.6},${y + 12} l20,10 l18,-4`, 1.1, INK, 0.45); if (snow) { p.shape(`M${x - 10},${y + 5} C${x + 6},${y - 7} ${x + w - 8},${y - 7} ${x + w + 10},${y + 5} C${x + w * 0.86},${y + 16} ${x + w * 0.7},${y + 6} ${x + w * 0.52},${y + 14} C${x + w * 0.36},${y + 6} ${x + w * 0.16},${y + 16} ${x - 10},${y + 5}Z`, '#f4f8f8', { sh: 3 }); for (let q = x + 20; q < x + w - 10; q += 26 + r() * 30) p.shape(`M${q - 4},${y + 24} L${q + 4},${y + 24} L${q},${y + 42 + r() * 18}Z`, '#cfe2ec', { sh: 1.4, line: 1 }); } top(x, w, y); }
  function colonnade(x: number, w: number, y: number) { const n = Math.round(w / 110); for (let i = 0; i <= n; i++) column(p, x + 24 + (i * (w - 48)) / n, -4, -y - 30, 30, '#dcbf96', r); p.shape(`M${x - 6},${y} L${x + w + 6},${y} L${x + w},${y + 12} L${x},${y + 12}Z`, '#ecd3aa', { sh: 2.4 }); p.shape(`M${x + 2},${y + 12} L${x + w - 2},${y + 12} L${x + w - 2},${y + 32} L${x + 2},${y + 32}Z`, '#cfae86', { sh: 4 }); for (let q = x + 14; q < x + w - 20; q += 26) p.line(`M${q},${y + 16} l0,12 l12,0 l0,-8 l-6,0`, 1.4, INK, 0.45); top(x, w, y); }
  function slab(x: number, w: number, y: number) { p.shape(`M${x + 16},-4 L${x + 10},${y + 18} L${x + w - 18},${y + 18} L${x + w - 12},-4Z`, '#c29c76', { sh: 8 }); p.line(`M${x + w * 0.4},${y + 20} l8,24 l-10,18`, 1.2, INK, 0.5); p.shape(`M${x},${y} L${x + w},${y} L${x + w - 6},${y + 18} L${x + 8},${y + 18}Z`, '#e3c79c', { sh: 3 }); top(x, w, y); }
  function iron(x: number, w: number, y: number) { for (const k of [0.08, 0.9]) { const q = x + w * k; for (let yy = y; yy > -640; yy -= 15) { p.line(`M${q},${yy} a4,7 0 1 0 0.01,0`, 4); p.line(`M${q},${yy} a4,7 0 1 0 0.01,0`, 1.8, '#8d8480'); } } brace(p, x + 30, y + 60, x + 80, y + 14, 9, '#4e4a4c'); brace(p, x + w - 30, y + 60, x + w - 80, y + 14, 9, '#4e4a4c'); p.shape(`M${x},${y} L${x + w},${y} L${x + w},${y + 17} L${x},${y + 17}Z`, '#6a6163', { sh: 4, hi: 2, tex: steelTex(x, y, w, 17, 6) }); for (let q = x + 12; q < x + w; q += 28) p.dots([[q, y + 9]], 2, '#8d8480'); for (let q = x + 8; q < x + w - 8; q += 22) p.line(`M${q},${y + 17} l11,14 l11,-14`, 3, INK, 0.9); for (let q = x + 8; q < x + w - 8; q += 22) p.line(`M${q},${y + 17} l11,14 l11,-14`, 1.4, '#6a6163'); top(x, w, y); }
  function crucible(x: number, w: number, y: number) { const m = x + w / 2; masonry(c, x + 26, -58, w - 52, 54, 18, '#6f5a54', r, 0.8); const g2 = c.createRadialGradient(m, -58, 6, m, -58, 130); g2.addColorStop(0, 'rgba(255,170,70,.8)'); g2.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g2; c.fillRect(x - 60, -190, w + 120, 190); p.shape(`M${m - 52},-60 C${m - 46},-74 ${m + 46},-74 ${m + 52},-60Z`, '#ffb14e', { sh: 0, ink: '#7a2f18' }); for (const k of [0.04, 0.9]) beam(p, x + w * k, y + 10, 14, -y - 14, '#4e4a4c', 5); p.shape(`M${x},${y} L${x + w},${y} L${x + w},${y + 15} L${x},${y + 15}Z`, '#6a6163', { sh: 3, tex: steelTex(x, y, w, 15, 3) }); for (let q = x + 12; q < x + w; q += 28) p.dots([[q, y + 8]], 1.8, '#8d8480'); top(x, w, y); }
  function balcony(x: number, w: number, y: number) { for (const k of [0.06, 0.94]) column(p, x + w * k, -4, -y - 16, 24, '#a08f8c', r); if (y > -200) p.shape(`M${x + w * 0.16},${y + 16} L${x + w * 0.84},${y + 16} C${x + w * 0.8},${y + 60} ${x + w * 0.74},-60 ${x + w * 0.8},-4 L${x + w * 0.2},-4 C${x + w * 0.26},-60 ${x + w * 0.2},${y + 60} ${x + w * 0.16},${y + 16}Z`, x < W / 2 ? '#7a3f6d' : '#3c8f8a', { sh: 9 }); p.shape(`M${x - 4},${y} L${x + w + 4},${y} L${x + w - 2},${y + 18} L${x + 2},${y + 18}Z`, '#c2a878', { sh: 3 }); for (let q = x + 14; q < x + w - 6; q += 24) p.dots([[q, y + 10]], 2.4, '#a63a31'); top(x, w, y); }
  function throne(x: number, w: number, y: number) { const m = x + w / 2; for (let i = 0; i < 3; i++) { const yy = y + (i * -y) / 3, e = i * 16; p.shape(`M${x - e},${yy} L${x + w + e},${yy} L${x + w + e},${yy - y / 3 - (i === 2 ? 4 : 0)} L${x - e},${yy - y / 3 - (i === 2 ? 4 : 0)}Z`, mix('#b8a08c', '#8b7470', i * 0.3), { sh: 4 }); } p.shape(`M${m - 44},-4 L${m - 36},${y} L${m + 36},${y} L${m + 44},-4Z`, '#a63a31', { sh: 4 }); p.line(`M${m - 38},-4 L${m - 31},${y} M${m + 38},-4 L${m + 31},${y}`, 2, '#d8b25c'); p.shape(`M${m - 34},${y} L${m - 38},${y - 130} C${m - 30},${y - 160} ${m - 14},${y - 150} ${m},${y - 176} C${m + 14},${y - 150} ${m + 30},${y - 160} ${m + 38},${y - 130} L${m + 34},${y}Z`, '#8a6a3a', { sh: 7, tex: grainTex(m - 40, y - 176, 80, 176, true, 5) }); p.shape(`M${m - 24},${y - 40} L${m - 26},${y - 122} C${m - 14},${y - 136} ${m + 14},${y - 136} ${m + 26},${y - 122} L${m + 24},${y - 40}Z`, '#7a3f6d', { sh: 5 }); p.shape(`M${m - 46},${y} L${m - 46},${y - 56} L${m - 30},${y - 56} L${m - 30},${y - 40} L${m + 30},${y - 40} L${m + 30},${y - 56} L${m + 46},${y - 56} L${m + 46},${y}Z`, '#a07c44', { sh: 5 }); p.dots([[m, y - 150], [m - 38, y - 58], [m + 38, y - 58]], 4, '#3c8f8a'); top(x, w, y); }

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
  return { box: [-26, -74, 52, 78] as [number, number, number, number], draw: (p: Pen, plain = false) => {
    p.shape('M-20,4 C-22,-18 -17,-32 -7,-35 L8,-35 C18,-32 22,-18 20,4Z', cloth, { sh: 4 }); p.line('M-6,-30 C-4,-18 -6,-8 -5,2 M8,-28 C6,-16 9,-6 8,2', 1, INK, 0.35);
    p.shape('M-5,-32 L-4.6,-40 L5,-40 L5,-32 C2,-29 -2,-29 -5,-32Z', dark(skin, 0.14), { sh: 1 }); p.shape('M-10,-50 C-10,-64 11,-64 11,-50 C11,-41 5,-36 0.6,-36 C-5,-36 -10,-41 -10,-50Z', skin, { sh: 2.6 });
    p.dots([[-2.4, -49], [6, -49]], 0.7, INK); p.line(i % 2 ? 'M0,-42 q2.4,1 4.6,0' : 'M0.6,-42 l3.6,0.2', 1.1);
    if (i % 3 === 0) p.shape('M-13,-51 C-14,-68 14,-68 14,-51 C10,-56 4,-58 -2,-57 C-7,-57 -11,-55 -13,-51Z', hair, { sh: 2.4 });
    else if (i % 3 === 1) { p.shape('M-14,-36 C-17,-58 -8,-68 1,-68 C11,-68 17,-58 15,-36 C12,-34 10,-38 11,-48 C8,-58 -6,-58 -9,-48 C-9,-38 -11,-34 -14,-36Z', lite(cloth, 0.3), { sh: 2.6 }); }
    else { p.shape('M-14,-55 C-10,-60 11,-60 16,-55 C12,-53 -9,-53 -14,-55Z', dark(cloth, 0.2), { sh: 1 }); p.shape('M-10,-56 C-10,-70 10,-70 11,-56Z', dark(cloth, 0.1), { sh: 2 }); }
    if (!plain) haze(p.c, -30, -80, 60, 90, '#cbb98f', 0.4 + r() * 0.06);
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
  moon: { box: [-60, -60, 120, 120] as [number, number, number, number], draw: (p: Pen) => { const g = p.c.createRadialGradient(0, 0, 30, 0, 0, 60); g.addColorStop(0, 'rgba(240,236,210,.5)'); g.addColorStop(1, 'rgba(240,236,210,0)'); p.c.fillStyle = g; p.c.fillRect(-60, -60, 120, 120); p.shape('M0,-34 a34,34 0 1 0 0.01,0Z', '#efe9cf', { sh: 7, line: 0, shc: 0.16 }); for (const [x, y, q] of [[-10, -8, 7], [12, 8, 5], [-4, 14, 4], [10, -14, 3]]) p.fill(`M${x},${y - q} a${q},${q} 0 1 0 0.01,0Z`, '#cfc9b4', 0.7); } },
  ring: { box: [-46, -14, 92, 28] as [number, number, number, number], draw: (p: Pen) => { const c = p.c; c.save(); c.scale(1, 0.26); c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, 42, 0, 7); c.stroke(); c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.stroke(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, X = Math.cos(a) * 37, Y = Math.sin(a) * 37; c.lineWidth = 2; c.beginPath(); c.moveTo(X - 3, Y - 5); c.lineTo(X, Y + 5); c.lineTo(X + 3, Y - 5); if (i % 2) { c.moveTo(X, Y - 5); c.lineTo(X, Y + 5); } c.stroke(); } c.restore(); } },
  beam: { box: [-26, -200, 52, 204] as [number, number, number, number], draw: (p: Pen) => { const c = p.c, g = c.createLinearGradient(-26, 0, 26, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-26, -200, 52, 204); c.globalCompositeOperation = 'destination-out'; const h = c.createLinearGradient(0, -200, 0, -40); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = h; c.fillRect(-26, -200, 52, 204); c.globalCompositeOperation = 'source-over'; } },
};
