/** Klavye, dokunmatik ve antrenman rakibi aynı komutu üretir; savaşçı kimin yönettiğini bilmez. */
export interface Command {
  move: number; jump: boolean; crouch: boolean;
  attack: boolean;        // basılı mı
  attackHit: boolean;     // bu adımda mı basıldı
  aim: number;            // dünya açısı (radyan, 0 = sağ)
  face: number;           // bakılacak yön, 0 = hareket yönü
  swap: boolean; throw: boolean; nextThrown: number;
}
export const emptyCommand = (): Command => ({ move: 0, jump: false, crouch: false, attack: false, attackHit: false, aim: 0, face: 0, swap: false, throw: false, nextThrown: 0 });
/** Tek seferlik basışları temizler, basılı tutulanlara dokunmaz. */
export function clearPresses(c: Command) { c.jump = c.attackHit = c.swap = c.throw = false; c.nextThrown = 0; }
