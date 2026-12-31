import { arenaOf, armorOf, bows, faces, type Slot, type Team } from '../../data';
import { LIMB_TIP, weaponParts } from './weaponArt';
import { armorParts, hairShown, type Part } from './fighterArt';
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

const icons = new Map<string, HTMLCanvasElement>();
type Job = [cv: HTMLCanvasElement, slot: Slot, id: string, S: number]; const jobs: Job[] = [];
/** Menü ikonları da oyundaki çizimin kendisidir. Her ikon bir kez çizilip saklanır; ilk çizimler karelere bölünür ki ekran takılmasın. */
export function drawIcon(cv: HTMLCanvasElement, slot: Slot, id: string, css: number) {
  const S = Math.round(css * Math.min(3, devicePixelRatio || 1)); cv.width = cv.height = S; cv.dataset.now = `${id}:${S}`;
  if (icons.has(`${id}:${S}`)) return stamp([cv, slot, id, S]); if (jobs.push([cv, slot, id, S]) === 1) requestAnimationFrame(work);
}
function stamp([cv, slot, id, S]: Job) {
  const key = `${id}:${S}`; let k = icons.get(key); if (!k) { k = document.createElement('canvas'); paintIcon(k, slot, id, S); icons.set(key, k); }
  if (cv.dataset.now === key) { cv.width = S; cv.getContext('2d')!.drawImage(k, 0, 0); }
}
function work() { const end = performance.now() + 5; do stamp(jobs[0]), jobs.shift(); while (jobs.length && performance.now() < end); if (jobs.length) requestAnimationFrame(work); }
function paintIcon(cv: HTMLCanvasElement, slot: Slot, id: string, S: number) {
  cv.width = cv.height = S; const c = cv.getContext('2d')!, p = new Pen(c); c.translate(S / 2, S / 2);
  if (slot === 'armor') { const A = armorOf(id), P = armorParts(A, 'blue', faces.foe0), k = S / 76; c.scale(k, k); c.translate(-2, 26); const q = (n: string, x: number, y: number) => { c.save(); c.translate(x, y); P[n].draw(p); c.restore(); }; q('skirtB', 0, 0); q('skirtF', 0, 0); q('torso', 0, 0); q('collar', 0, -56); q('pauldron', -8, -48); return; }
  if (slot === 'bow') { const b = bows.find((x) => x.id === id)!, t = LIMB_TIP[b.art.t], limb = weaponParts[`${id}Limb`], k = S / 122; c.rotate(-0.7); c.scale(k, k); c.translate(7, 0); limb.draw(p); c.save(); c.scale(1, -1); limb.draw(p); c.restore(); weaponParts.bowGrip.draw(p); p.line(`M${t.x},${t.y} L${t.x},${-t.y}`, 1.4, '#6b5a44'); return; }
  const part: Part = weaponParts[id], [l, t, w, h] = part.box, k = (S * 1.16) / Math.max(w, h); c.rotate(-Math.PI / 4); c.scale(k, k); c.translate(-(l + w / 2), -(t + h / 2)); part.draw(p);
}
