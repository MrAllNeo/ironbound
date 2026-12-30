import { shieldPart, type Part } from '../render/art/fighterArt';
import { weaponParts } from '../render/art/weaponArt';
import { Pen } from '../render/art/Pen';
import { armorOf, type Slot } from '../data';
/** Menü ikonları oyundaki çizimin kendisidir. */
export function drawIcon(cv: HTMLCanvasElement, slot: Slot, id: string, css: number) {
  const part: Part = slot === 'armor' ? shieldPart(armorOf(id).shield.kind, armorOf(id).shield.h, armorOf(id).shield.w * 1.25, 'blue') : weaponParts[slot === 'bow' ? `${id}Limb` : id];
  const S = css * Math.min(3, devicePixelRatio || 1); cv.width = cv.height = S; const c = cv.getContext('2d')!, p = new Pen(c); c.translate(S / 2, S / 2);
  if (slot === 'bow') { const k = S / 122; c.rotate(-0.7); c.scale(k, k); c.translate(7, 0); part.draw(p); c.save(); c.scale(1, -1); part.draw(p); c.restore(); weaponParts.bowGrip.draw(p); const x = id === 'longbow' ? -14 : -16.4, y = id === 'longbow' ? 60 : 58; p.line(`M${x},${-y} L${x},${y}`, 1.4, '#6b5a44'); return; }
  const [l, t, w, h] = part.box, long = slot === 'melee', k = (S * (long ? 1.12 : slot === 'armor' ? 0.96 : 0.9)) / Math.max(w, h); if (long) c.rotate(-Math.PI / 4); c.scale(k, k); c.translate(-(l + w / 2), -(t + h / 2)); part.draw(p);
}
