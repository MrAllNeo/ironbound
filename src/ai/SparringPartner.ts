import { balance, sparring, type Sparring } from '../data';
import { solveAngle } from '../combat/ballistics';
import type { Controller, World } from '../core/World';
import type { Fighter } from '../entities/Fighter';
import { lerp } from '../core/math';

/**
 * Faz 1 antrenman rakibi: çekirdek dövüşü deneyebilmek için basit bir eş.
 * Gerçek takım yapay zekâsı Faz 2'de aynı Command arayüzüne bağlanacak.
 */
export class SparringPartner implements Controller {
  private wait = 0.8; private back = 0; private strafe = 1; private error = 0; private head = false; private jumpT = 1; private hold = 0;
  private def: Sparring;
  constructor(kind: string) { this.def = sparring[kind]; }

  think(dt: number, me: Fighter, w: World) {
    const c = me.cmd, foe = w.nearestEnemy(me), d = this.def, r = w.random;
    c.move = 0; c.attack = false; c.crouch = false;
    if (!foe) return;
    const dx = foe.x - me.x, dy = foe.y - me.y, dist = Math.abs(dx), to = Math.sign(dx) || 1;
    c.face = to; c.aim = Math.atan2(dy, dx);
    if (d.style === 'dummy') return;
    this.wait -= dt; this.back -= dt; this.jumpT -= dt;
    // Rakip yukarıdaysa peşinden zıpla, aşağıdaysa platformdan in.
    if (this.jumpT <= 0 && dist < 420) {
      if (dy < -60) { c.jump = true; this.jumpT = 0.75; } else if (dy > 60 && me.ground < 0) { c.crouch = true; c.jump = true; this.jumpT = 0.8; }
      else if (r() < (d.jump ?? 0) * 0.02) { c.jump = true; this.jumpT = 1.6; }
    }
    if (d.style === 'archer') return this.archer(dt, me, foe, w, dx, dist, to);
    if (me.mode === 'bow') c.swap = true;
    const reach = me.melee.length + 52;
    if (this.back > 0) { c.move = -to * 0.8; return; }
    if (dist > reach * d.reach!) c.move = to;
    else if (this.wait <= 0 && Math.abs(dy) < 120) {
      c.attackHit = true;
      if (r() < 0.3) c.crouch = true;
      this.wait = lerp(d.pause![0], d.pause![1], r());
      if (r() < d.retreat!) this.back = 0.35 + r() * 0.3;
    } else if (dist < 78) c.move = -to * 0.5;
  }
  private archer(dt: number, me: Fighter, foe: Fighter, w: World, dx: number, dist: number, to: number) {
    const c = me.cmd, d = this.def, seen = dist < balance.ai.visibleRange, close = dist < 120;
    if (close !== (me.mode === 'melee') && !me.swing && me.drawT === 0) { c.swap = true; }
    if (close) { if (this.wait <= 0) { c.attackHit = true; this.wait = 0.8; } else c.move = -to; return; }
    // Ekranda görünmüyorsa ok atamaz, sadece yaklaşır.
    if (!seen) { c.move = to; this.hold = 0; return; }
    if (dist < 260) c.move = -to * 0.9; else if (this.wait > 0) c.move = this.strafe * 0.45;
    if (this.wait > 0) { this.hold = 0; return; }
    if (this.hold === 0) { this.error = (w.random() * 2 - 1) * d.aimError!; this.head = w.random() < d.headChance!; }
    this.hold += dt; c.move = 0;
    const b = foe.bones, y = foe.worldY(this.head ? b.head.y : b.hip.y - 30), v = w.arrowSpeed(me, 1), t = dist / v;
    const a = solveAngle(dx + foe.vx * t * 0.8 - to * 60, y - me.worldY(me.bones.shoulderF.y), v, balance.arrow.gravity);
    if (a !== null) c.aim = a + this.error;
    c.attack = true;
    if (me.drawT >= 1 && this.hold > me.bow.draw + 0.18) { c.attack = false; this.wait = lerp(d.pause![0], d.pause![1], w.random()); this.strafe = w.random() < 0.5 ? -1 : 1; }
  }
}
