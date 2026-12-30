import type { Command } from './Command';
import type { Fighter } from '../entities/Fighter';
import { clamp } from '../core/math';
import { local, view } from '../ui/viewport';

type Btn = 'attack' | 'jump' | 'throw' | 'swap' | 'next';
/**
 * Telefonda deneyebilmek için temel dokunmatik. Sol: hareket çubuğu (aşağı çek = eğil).
 * Sağ: saldırı; yay elindeyken aynı düğme nişan çubuğudur. Boyut ve saydamlık ayarlardan değişir.
 */
export class TouchInput {
  readonly el: HTMLElement; active = false; enabled = false; aiming = false; aim = 0; dragged = false;
  private stick: { id: number; x: number; y: number } | null = null; private vec = { x: 0, y: 0 }; private held = new Map<number, Btn>(); private shot: { id: number; x: number; y: number } | null = null;
  private q = { jump: false, attack: false, swap: false, throw: false, next: 0, armor: 0, boost: 0 }; private btn = new Map<Btn, HTMLElement>(); private base: HTMLElement; private knob: HTMLElement;
  constructor(root: HTMLElement, private player: () => Fighter | null) {
    this.el = document.createElement('div'); this.el.id = 'touch';
    this.el.innerHTML = `<div class="stick"><i></i></div>` + (['next', 'throw', 'swap', 'jump', 'attack'] as Btn[]).map((b) => `<div class="tb ${b}" data-b="${b}"><canvas></canvas><b></b></div>`).join('');
    root.append(this.el); this.base = this.el.querySelector('.stick')!; this.knob = this.base.querySelector('i')!;
    this.el.querySelectorAll<HTMLElement>('.tb').forEach((b) => this.btn.set(b.dataset.b as Btn, b));
    this.el.addEventListener('pointerdown', (e) => this.start(e)); addEventListener('pointermove', (e) => this.moveTo(e)); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => this.end(e as PointerEvent));
    root.addEventListener('touchmove', (e) => { if (this.enabled) e.preventDefault(); }, { passive: false });
  }
  button(b: Btn) { return this.btn.get(b)!; }
  private start(e: PointerEvent) {
    if (e.pointerType === 'mouse' || !this.enabled) return; e.preventDefault(); this.active = true;
    const p = local(e.clientX, e.clientY);
    if (p.x < view.w * 0.42) { if (this.stick) return; this.stick = { id: e.pointerId, x: p.x, y: p.y }; this.vec.x = this.vec.y = 0; this.base.style.left = `${p.x}px`; this.base.style.top = `${p.y}px`; this.base.classList.add('on'); this.draw(); return; }
    // En yakın düğme sayılır: parmak kenara denk gelse de basış boşa gitmez.
    let best: Btn | null = null, bd = 1e9;
    for (const [n, el] of this.btn) { const r = el.getBoundingClientRect(), c = local(r.left + r.width / 2, r.top + r.height / 2), R = Math.max(r.width, r.height) / 2, d = Math.hypot(p.x - c.x, p.y - c.y) - R; if (d < bd) { bd = d; best = n; } }
    if (!best || bd > 46) return;
    this.held.set(e.pointerId, best); this.btn.get(best)!.classList.add('on');
    if (best === 'attack') { this.q.attack = true; if (this.player()?.mode === 'bow') { this.shot = { id: e.pointerId, ...p }; this.aiming = true; this.dragged = false; } }
    else if (best === 'jump') this.q.jump = true; else if (best === 'throw') this.q.throw = true; else if (best === 'swap') this.q.swap = true; else this.q.next = 1;
  }
  private moveTo(e: PointerEvent) {
    if (e.pointerType === 'mouse') return; const p = local(e.clientX, e.clientY);
    if (this.stick?.id === e.pointerId) { const R = 52; this.vec.x = clamp((p.x - this.stick.x) / R, -1, 1); this.vec.y = clamp((p.y - this.stick.y) / R, -1, 1); this.draw(); }
    if (this.shot?.id === e.pointerId) { const dx = p.x - this.shot.x, dy = p.y - this.shot.y; if (Math.hypot(dx, dy) > 14) { this.dragged = true; this.aim = Math.atan2(dy, dx); } }
  }
  private end(e: PointerEvent) {
    if (this.stick?.id === e.pointerId) { this.stick = null; this.vec.x = this.vec.y = 0; this.base.classList.remove('on'); this.base.style.left = this.base.style.top = ''; this.draw(); }
    const b = this.held.get(e.pointerId); if (b) { this.held.delete(e.pointerId); if (![...this.held.values()].includes(b)) this.btn.get(b)!.classList.remove('on'); }
    if (this.shot?.id === e.pointerId) { this.shot = null; this.aiming = false; }
  }
  private draw() { this.knob.style.transform = `translate(${this.vec.x * 40}px, ${this.vec.y * 40}px)`; }
  release() { this.stick = this.shot = null; this.vec.x = this.vec.y = 0; this.held.clear(); this.aiming = this.dragged = false; this.btn.forEach((b) => b.classList.remove('on')); this.base.classList.remove('on'); this.draw(); this.q = { jump: false, attack: false, swap: false, throw: false, next: 0, armor: 0, boost: 0 }; }
  /** auto: sürüklemeden basınca en yakın rakibe nişan. */
  write(c: Command, me: Fighter, auto: number | null) {
    const v = this.vec, q = this.q, down = v.y > 0.62 && Math.abs(v.x) < 0.75;
    c.move = Math.abs(v.x) < 0.24 ? 0 : Math.abs(v.x) > 0.7 ? Math.sign(v.x) : v.x; c.crouch = down; if (down) c.move *= 0.6;
    c.attack = [...this.held.values()].includes('attack');
    const bow = me.mode === 'bow';
    if (bow) { const a = this.dragged && (this.aiming || me.drawT > 0) ? this.aim : auto ?? (me.dir > 0 ? 0 : Math.PI); c.aim = a; c.face = this.aiming || me.drawT > 0 ? (Math.cos(a) >= 0 ? 1 : -1) : 0; }
    else { const near = auto !== null && (me.swing || c.attack || q.attack); const dir = c.move ? Math.sign(c.move) : near ? (Math.cos(auto!) >= 0 ? 1 : -1) : me.dir; c.aim = auto !== null && Math.sign(Math.cos(auto)) === dir ? auto : dir > 0 ? 0 : Math.PI; c.face = near && !c.move ? dir : 0; }
    c.jump ||= q.jump; c.attackHit ||= q.attack; c.swap ||= q.swap; c.throw ||= q.throw; if (q.next) c.nextThrown = q.next; if (q.armor) c.armor = q.armor; if (q.boost) c.boost = q.boost;
    q.jump = q.attack = q.swap = q.throw = false; q.next = q.armor = q.boost = 0;
  }
  press(k: 'armor' | 'boost', v: number) { this.q[k] = v; }
  /** Ayarlardaki düğme boyutu ve saydamlığı. */
  style(size: number, alpha: number) { this.el.style.setProperty('--size', String(size)); this.el.style.setProperty('--alpha', String(alpha)); }
}
