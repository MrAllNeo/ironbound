import type { Command } from './Command';
import { local } from '../ui/viewport';

/** Klavye ve fare. event.code kullanılır: Caps Lock ya da klavye dili fark etmez. */
export class DesktopInput {
  private down = new Set<string>(); private mouse = false; mx = 0; my = 0; active = false; enabled = false;
  private q = { jump: false, attack: false, swap: false };
  onPause: () => void = () => {};
  constructor(area: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onPause(); return; }
      if (!this.enabled) return;
      if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
      this.active = true; this.down.add(e.code); if (e.repeat) return;
      switch (e.code) { case 'KeyW': case 'ArrowUp': this.q.jump = true; break; case 'Space': this.q.swap = true; break; case 'KeyE': this.q.swap = true; break; }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.release());
    const at = (e: PointerEvent) => { const p = local(e.clientX, e.clientY); this.mx = p.x; this.my = p.y; };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { at(e); this.active = true; } });
    area.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || !this.enabled) return; at(e); this.active = true;
      if (e.button === 0) { this.mouse = true; this.q.attack = true; }
    });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) this.mouse = false; });
    area.addEventListener('wheel', (e) => { if (this.enabled) { e.preventDefault(); this.wheel(e.timeStamp); } }, { passive: false });
    area.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private wheelAt = 0;
  /** Tekerlek de silah değiştirir; bir çevirme tek değişiklik sayılır. */
  private wheel(t: number) { if (t - this.wheelAt > 260) this.q.swap = true; this.wheelAt = t; }
  release() { this.down.clear(); this.mouse = false; this.q = { jump: false, attack: false, swap: false }; }
  /** aimAt: fare konumunun dünya açısı (sahne hesaplar). */
  write(c: Command, aim: number) {
    const d = this.down, on = (...k: string[]) => k.some((x) => d.has(x)), q = this.q;
    c.move = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0); c.crouch = on('KeyS', 'ArrowDown'); c.attack = this.mouse;
    c.aim = aim; c.face = Math.cos(aim) >= 0 ? 1 : -1;
    c.jump ||= q.jump; c.attackHit ||= q.attack; c.swap ||= q.swap; q.jump = q.attack = q.swap = false;
  }
}
