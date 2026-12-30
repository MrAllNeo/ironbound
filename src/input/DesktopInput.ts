import type { Command } from './Command';
import { local } from '../ui/viewport';

/** Klavye ve fare. event.code kullanılır: Caps Lock ya da klavye dili fark etmez. */
export class DesktopInput {
  private down = new Set<string>(); private mouse = false; mx = 0; my = 0; active = false; enabled = false;
  private q = { jump: false, attack: false, swap: false, throw: false, next: 0, armor: 0, boost: 0 };
  onPause: () => void = () => {};
  constructor(area: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onPause(); return; }
      if (!this.enabled) return;
      if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
      this.active = true; this.down.add(e.code); if (e.repeat) return;
      switch (e.code) { case 'KeyW': case 'ArrowUp': this.q.jump = true; break; case 'Space': this.q.swap = true; break; case 'KeyE': this.q.throw = true; break; case 'KeyR': this.q.next = 1; break; case 'KeyT': this.q.next = -1; break; case 'KeyB': this.q.armor = e.shiftKey ? -1 : 1; break; case 'Digit1': case 'Digit2': case 'Digit3': case 'Numpad1': case 'Numpad2': case 'Numpad3': this.q.boost = +e.code.slice(-1); break; }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.release());
    const at = (e: PointerEvent) => { const p = local(e.clientX, e.clientY); this.mx = p.x; this.my = p.y; };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { at(e); this.active = true; } });
    area.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || !this.enabled) return; at(e); this.active = true;
      if (e.button === 0) { this.mouse = true; this.q.attack = true; } else if (e.button === 1) { e.preventDefault(); this.q.throw = true; }
    });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) this.mouse = false; });
    area.addEventListener('wheel', (e) => { if (this.enabled) { e.preventDefault(); this.q.next = Math.sign(e.deltaY); } }, { passive: false });
    area.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** Ekrandaki düğmeler (güçlendirme, zırh) de aynı yoldan geçer. */
  press(k: 'armor' | 'boost', v: number) { this.q[k] = v; }
  release() { this.down.clear(); this.mouse = false; this.q = { jump: false, attack: false, swap: false, throw: false, next: 0, armor: 0, boost: 0 }; }
  /** aimAt: fare konumunun dünya açısı (sahne hesaplar). */
  write(c: Command, aim: number) {
    const d = this.down, on = (...k: string[]) => k.some((x) => d.has(x)), q = this.q;
    c.move = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0); c.crouch = on('KeyS', 'ArrowDown'); c.attack = this.mouse;
    c.aim = aim; c.face = Math.cos(aim) >= 0 ? 1 : -1;
    c.jump ||= q.jump; c.attackHit ||= q.attack; c.swap ||= q.swap; c.throw ||= q.throw; if (q.next) c.nextThrown = q.next; if (q.armor) c.armor = q.armor; if (q.boost) c.boost = q.boost;
    q.jump = q.attack = q.swap = q.throw = false; q.next = q.armor = q.boost = 0;
  }
}
