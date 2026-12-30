/**
 * Elle çizim kalemi. Her parça aynı kuralla boyanır:
 * düz renk + kenardan kesilen tek gölge bandı + ışık bandı + koyu kahve kontur.
 * Böylece bütün zırhlar, silahlar ve binalar aynı elden çıkmış gibi durur.
 */
export type RGB = [number, number, number];
export const INK = '#231914';
export function hex(c: string): RGB { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function mix(a: string, b: string, t: number): string {
  const x = hex(a), y = hex(b), k = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return '#' + k.map((v) => v.toString(16).padStart(2, '0')).join('');
}
export const dark = (c: string, t = 0.35) => mix(c, '#1c1524', t);
export const lite = (c: string, t = 0.35) => mix(c, '#fff4dc', t);
export interface Ops {
  sh?: number; hi?: number;          // gölge ve ışık bandının kalınlığı
  sx?: number; sy?: number;          // gölge yönü (ışık önden-üstten gelir)
  line?: number; ink?: string;       // kontur
  shc?: number; hic?: number;        // gölge/ışık koyuluğu
  tex?: (c: CanvasRenderingContext2D) => void; // kontur öncesi, şeklin içine kırpılmış desen
}
export class Pen {
  constructor(readonly c: CanvasRenderingContext2D) {}
  shape(d: string | Path2D, col: string, o: Ops = {}) {
    const c = this.c, p = typeof d === 'string' ? new Path2D(d) : d, B = 4000;
    const { sh = 3, hi = 1.6, sx = 1, sy = -0.7, line = 1.5, ink = INK, shc = 0.36, hic = 0.3 } = o;
    c.save(); c.clip(p);
    c.fillStyle = col; c.fillRect(-B, -B, 2 * B, 2 * B);
    o.tex?.(c);
    const band = (dx: number, dy: number, style: string) => {
      const q = new Path2D(); q.rect(-B, -B, 2 * B, 2 * B); q.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy]));
      c.fillStyle = style; c.fill(q, 'evenodd');
    };
    if (sh) { band(sx * sh, sy * sh, rgba('#1c1230', shc)); band(sx * sh * 0.45, sy * sh * 0.45, rgba('#1c1230', shc * 0.5)); }
    if (hi) band(-sx * hi, -sy * hi, rgba('#fff1d2', hic));
    c.restore();
    if (line) { c.strokeStyle = ink; c.lineWidth = line; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); }
    return this;
  }
  line(d: string, w = 1, col = INK, a = 1) {
    const c = this.c; c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(new Path2D(d)); c.restore(); return this;
  }
  fill(d: string, col: string, a = 1) { const c = this.c; c.save(); c.globalAlpha *= a; c.fillStyle = col; c.fill(new Path2D(d)); c.restore(); return this; }
  dots(pts: number[][], r: number, col: string) {
    const c = this.c;
    for (const [x, y] of pts) {
      c.beginPath(); c.arc(x, y, r + 0.55, 0, 7); c.fillStyle = INK; c.fill();
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill();
      c.beginPath(); c.arc(x + r * 0.3, y - r * 0.3, r * 0.4, 0, 7); c.fillStyle = lite(col, 0.6); c.fill();
    }
    return this;
  }
  /** Dikiş izi */
  stitch(d: string, col: string, a = 0.8) {
    const c = this.c; c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = 0.8; c.setLineDash([2, 1.8]); c.stroke(new Path2D(d)); c.restore(); return this;
  }
}
export const rgba = (h: string, a: number) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };

/** Zincir örgü: kaydırılmış küçük halkalar. */
export const mailTex = (x0: number, y0: number, w: number, h: number, s = 2.6) => (c: CanvasRenderingContext2D) => {
  c.lineWidth = 0.75;
  for (let j = 0, y = y0; y < y0 + h; y += s * 0.82, j++) for (let x = x0 + (j % 2 ? s / 2 : 0); x < x0 + w; x += s) {
    c.strokeStyle = 'rgba(24,22,32,.62)'; c.beginPath(); c.arc(x, y, s * 0.46, 0.15, Math.PI - 0.15); c.stroke();
    c.strokeStyle = 'rgba(238,240,235,.42)'; c.beginPath(); c.arc(x, y - 0.55, s * 0.42, 0.5, Math.PI - 0.9); c.stroke();
  }
};
/** Kapitone (gambeson) baklavaları */
export const quiltTex = (x0: number, y0: number, w: number, h: number, s = 8) => (c: CanvasRenderingContext2D) => {
  c.lineWidth = 0.9;
  for (const k of [1, -1]) for (let i = -h; i < w + h; i += s) {
    c.strokeStyle = 'rgba(40,24,20,.5)'; c.beginPath(); c.moveTo(x0 + i, y0); c.lineTo(x0 + i + k * h, y0 + h); c.stroke();
    c.strokeStyle = 'rgba(255,240,205,.26)'; c.beginPath(); c.moveTo(x0 + i + 1, y0); c.lineTo(x0 + i + 1 + k * h, y0 + h); c.stroke();
  }
};
/** Dövme çelikte hafif çekiç ve çizik izleri */
export const steelTex = (x0: number, y0: number, w: number, h: number, seed = 1) => (c: CanvasRenderingContext2D) => {
  const g = c.createLinearGradient(x0, y0, x0 + w, y0 + h * 0.4);
  g.addColorStop(0, 'rgba(38,40,58,.42)'); g.addColorStop(0.42, 'rgba(255,255,255,0)'); g.addColorStop(0.66, 'rgba(255,252,238,.6)'); g.addColorStop(0.8, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(38,40,58,.22)');
  c.fillStyle = g; c.fillRect(x0, y0, w, h);
  let s = seed * 99.7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  c.lineWidth = 0.45;
  for (let i = 0; i < (w * h) / 60; i++) { const x = x0 + r() * w, y = y0 + r() * h; c.strokeStyle = r() < 0.5 ? 'rgba(30,30,44,.3)' : 'rgba(255,255,255,.34)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r() * 5 - 1, y + r() * 4 - 2); c.stroke(); }
};
/** Ahşap damarı (yatay ya da dikey) */
export const grainTex = (x0: number, y0: number, w: number, h: number, vertical = false, seed = 3) => (c: CanvasRenderingContext2D) => {
  let s = seed * 131.3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = (vertical ? w : h) / 2.4;
  for (let i = 0; i < n; i++) {
    c.strokeStyle = r() < 0.65 ? `rgba(40,20,12,${0.16 + r() * 0.24})` : `rgba(255,225,175,${0.1 + r() * 0.16})`; c.lineWidth = 0.4 + r() * 0.7; c.beginPath();
    const a = r() * (vertical ? w : h), k = r() * 2 - 1;
    if (vertical) { c.moveTo(x0 + a, y0); c.bezierCurveTo(x0 + a + k, y0 + h * 0.3, x0 + a - k * 1.5, y0 + h * 0.6, x0 + a + k, y0 + h); }
    else { c.moveTo(x0, y0 + a); c.bezierCurveTo(x0 + w * 0.3, y0 + a + k, x0 + w * 0.6, y0 + a - k * 1.5, x0 + w, y0 + a + k); }
    c.stroke();
  }
};
