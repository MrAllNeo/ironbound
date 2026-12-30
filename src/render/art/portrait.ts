import { arenaOf, armorOf, bows, faces, meleeOf, thrownOf, type Slot, type Team } from '../../data';
import { LIMB_TIP, weaponParts } from './weaponArt';
import { armorParts, hairShown, shieldPart, type Part } from './fighterArt';
import { arenaLayers } from './arenaArt';
import { Pen } from './Pen';

/** Omuzdan yukarı portre: çizgi roman kareleri ve takım sekmeleri oyundaki parçalarla çizilir. */
export function drawBust(c: CanvasRenderingContext2D, face: string, armor: string, team: Team, x: number, y: number, s: number, flip = false, bare = false) {
  const real = armorOf(armor), A = bare ? { ...real, look: { ...real.look, helm: 'none' } } : real, P = armorParts(A, team, faces[face]), hair = hairShown(A.look), full = ['great', 'visor', 'crown', 'black'].includes(A.look.helm), p = new Pen(c);
  const put = (n: string, dx: number, dy: number, a = 0) => { c.save(); c.translate(dx, dy); c.rotate(a); P[n].draw(p); c.restore(); };
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
  put('upper', 8, 7, -0.3); if (hair.back) put('hairB', 0, 0); if (!full) put('head', 0, 0); if (hair.front) put('hairF', 0, 0);
  put('torso', 0, 56); put('collar', 0, 0); if (A.look.helm !== 'none') put('helm', 0, 0); put('upper', -5, 6, 0.12); put('pauldron', -5, 6, 0.05); c.restore();
}
const backs = new Map<string, HTMLCanvasElement>();
/** Karenin arka planı: arenanın kendi katmanlarından kırpılır. */
function backdrop(id: string): HTMLCanvasElement {
  let b = backs.get(id); if (b) return b; const a = arenaOf(id); b = document.createElement('canvas'); b.width = 640; b.height = 420; const c = b.getContext('2d')!, g = c.createLinearGradient(0, 0, 0, 420); a.theme.sky.forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.fillRect(0, 0, 640, 420);
  for (const l of arenaLayers(a, 1500)) if (['far', 'town', 'wall'].includes(l.key)) { c.save(); c.translate(-l.x - l.w * 0.3, 410); c.beginPath(); c.rect(l.x + l.w * 0.3 - 10, -430, 660, 460); c.clip(); l.draw(new Pen(c)); c.restore(); }
  if (a.theme.grade) { c.globalCompositeOperation = 'multiply'; c.fillStyle = a.theme.grade[0]; c.fillRect(0, 0, 640, 420); c.globalCompositeOperation = 'source-over'; }
  backs.set(id, b); return b;
}
export function drawPanel(cv: HTMLCanvasElement, arena: string, chars: [string, string][]) {
  const k = Math.min(2, devicePixelRatio || 1), W = (cv.width = Math.max(120, cv.clientWidth * k)), H = (cv.height = Math.max(100, cv.clientHeight * k)), c = cv.getContext('2d')!, b = backdrop(arena), z = Math.max(W / 640, H / 420); c.drawImage(b, (W - 640 * z) / 2, H - 420 * z, 640 * z, 420 * z);
  const s = H / (chars.length > 1 ? 118 : 98); chars.forEach(([f, a], i) => drawBust(c, f, a, f === 'korkut' || f === 'elvan' ? 'red' : 'blue', chars.length === 1 ? W * 0.46 : W * (i ? 0.72 : 0.27), H - 34 * s * (chars.length > 1 ? 1 : 0.9), s, i === 1 || (chars.length === 1 && (f === 'korkut' || f === 'elvan')), true));
}
export function drawFace(cv: HTMLCanvasElement, face: string, armor: string, css: number) { const S = css * Math.min(3, devicePixelRatio || 1); cv.width = cv.height = S; drawBust(cv.getContext('2d')!, face, armor, 'blue', S * 0.5, S * 0.86, S / 60); }

/** Menü ikonları da oyundaki çizimin kendisidir. */
export function drawIcon(cv: HTMLCanvasElement, slot: Slot | 'boost', id: string, css: number) {
  const S = css * Math.min(3, devicePixelRatio || 1); cv.width = cv.height = S; const c = cv.getContext('2d')!, p = new Pen(c); c.translate(S / 2, S / 2);
  if (slot === 'boost') { const k = S / 44; c.scale(k, k); BOOST[id](p); return; }
  if (slot === 'armor') { const A = armorOf(id), P = armorParts(A, 'blue', faces.foe0), k = S / 76; c.scale(k, k); c.translate(-2, 26); const q = (n: string, x: number, y: number) => { c.save(); c.translate(x, y); P[n].draw(p); c.restore(); }; q('skirtB', 0, 0); q('skirtF', 0, 0); q('torso', 0, 0); q('collar', 0, -56); q('pauldron', -8, -48); return; }
  if (slot === 'bow') { const b = bows.find((x) => x.id === id)!, t = LIMB_TIP[b.art.t], limb = weaponParts[`${id}Limb`], k = S / 122; c.rotate(-0.7); c.scale(k, k); c.translate(7, 0); limb.draw(p); c.save(); c.scale(1, -1); limb.draw(p); c.restore(); weaponParts.bowGrip.draw(p); p.line(`M${t.x},${t.y} L${t.x},${-t.y}`, 1.4, '#6b5a44'); return; }
  const part: Part = weaponParts[slot === 'melee' ? meleeOf(id).id : thrownOf(id).id], [l, t, w, h] = part.box, long = slot === 'melee', k = (S * (long ? 1.16 : 0.9)) / Math.max(w, h); if (long) c.rotate(-Math.PI / 4); c.scale(k, k); c.translate(-(l + w / 2), -(t + h / 2)); part.draw(p);
}
const BOOST: Record<string, (p: Pen) => void> = {
  armorUp: (p) => { const A = armorOf('mail'), q = shieldPart({ ...A.shield, kind: 'heater', h: 34, w: 28, pattern: 'pale' }, 'blue', A.look); q.draw(p); p.shape('M9,3 h5 v-5 h5 v5 h5 v5 h-5 v5 h-5 v-5 h-5Z', '#e9f0f4', { sh: 0, hi: 0, line: 1.6 }); },
  hitUp: (p) => { p.shape('M-15,12 L-15,2 L15,-6 L15,5Z', '#a9b0b6', { sh: 3 }); p.shape('M-15,2 L-10,-5 L19,-12 L15,-6Z', '#c9d0d4', { sh: 1 }); p.line('M-4,-15 l3,5 M4,-18 l1,6 M12,-19 l-2,6', 1.8, '#c1974a'); },
  damageUp: (p) => { p.shape('M-5,-16 L5,-16 L5,-7 C14,-2 15,14 7,17 L-7,17 C-15,14 -14,-2 -5,-7Z', '#e9e2cc', { sh: 2 }); p.shape('M-9.600,2 L9.600,2 C12,9 10,14 6,15 L-6,15 C-10,14 -12,9 -9.600,2Z', '#c4442f', { sh: 3, line: 1 }); p.shape('M-6,-20 h12 v5 h-12Z', '#8d5c35', { sh: 1 }); },
};
