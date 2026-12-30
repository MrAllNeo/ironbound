import { balance, type Platform } from '../data';
import { solveAngle } from '../combat/ballistics';
import type { Controller, World } from '../core/World';
import type { Fighter } from '../entities/Fighter';
import type { Arrow } from '../entities/Projectiles';
import { clamp, lerp } from '../core/math';

export type Style = 'balanced' | 'melee' | 'archer' | 'dummy' | 'king' | 'assassin';
const C = balance.ai, GROUND = -1;
const mid = (r: number[], k: number) => lerp(r[0], r[1], k);

/**
 * Dost ve düşman aynı beyni kullanır. skill (0..1) nişanı, tepkiyi, atış sıklığını ve kaçınmayı belirler.
 * Komutları oyuncununkiyle aynı `Command` üzerinden verir; hile yapmaz: görmediğine atamaz.
 */
export class BotAI implements Controller {
  private foe: Fighter | null = null; private look = 0; private seen = 0; private wait = 0.5; private back = 0; private hop = 0; private hold = 0; private err = 0; private head = false;
  private strafe = 1; private strafeT = 0; private duck = 0; private tried: (Arrow | null)[] = Array(8).fill(null); private triedI = 0; private stuck = 0; private lastX = 0; private throwT = 2; private modeT = 0; private from = GROUND; private leap = false; // platforma sıçrıyor: inene kadar yolundan sapmaz
  constructor(readonly style: Style, readonly skill: number) {}

  think(dt: number, me: Fighter, w: World) {
    const c = me.cmd, r = w.random, k = this.skill;
    c.move = 0; c.attack = false; c.crouch = false;
    if (this.style === 'dummy' || this.style === 'king') { const e = w.nearestEnemy(me); if (e) { c.face = Math.sign(e.x - me.x) || 1; c.aim = Math.atan2(0, c.face); if (this.style === 'king' && Math.abs(e.x - me.x) < me.melee.length + 40 && (this.wait -= dt) < 0) { c.attackHit = true; this.wait = 1.1; }
        // Kral itilse de tahtın önüne döner.
        const home = w.arena.width / 2; if (this.style === 'king' && Math.abs(me.x - home) > 40) c.move = Math.sign(home - me.x) * 0.6; } return; }
    this.look -= dt; if (this.look <= 0 || !this.foe?.alive) { this.foe = this.pick(me, w); this.look = 0.7 + r() * 0.6; }
    const foe = this.foe; if (!foe) { c.face = 0; return; }
    for (const q of ['wait', 'back', 'hop', 'duck', 'throwT', 'modeT', 'strafeT'] as const) this[q] -= dt;
    const dx = foe.x - me.x, dy = foe.y - me.y, dist = Math.abs(dx), to = Math.sign(dx) || 1, level = Math.abs(dy) < 70 && !(this.leap && !me.grounded); if (me.grounded) this.leap = false;
    const vis = dist < C.visibleRange && Math.abs(dy) < 420 && foe.guard <= 0; this.seen = vis ? this.seen + dt : 0;
    c.face = to; c.aim = Math.atan2(foe.worldY(foe.bones.hip.y) - me.worldY(me.bones.shoulderF.y), dx);
    this.dodge(me, w, k);
    if (this.duck > 0 && me.grounded) c.crouch = true;

    this.chooseMode(me, dist, level, vis, r);
    if (this.leap && !me.grounded) this.travel(me, foe, w);
    else if (me.mode === 'bow') this.shoot(dt, me, foe, w, dx, dist, to, vis);
    else this.brawl(me, foe, w, dist, to, level, vis);
    // Takılma: aynı yerde itişiyorsa zıplayarak yolunu açar.
    if (Math.abs(c.move) > 0.5 && Math.abs(me.x - this.lastX) < 20 * dt) this.stuck += dt; else this.stuck = 0; this.lastX = me.x;
    if (this.stuck > 0.6 && this.hop <= 0) { c.jump = true; this.hop = 0.9; this.stuck = 0; }
  }
  private pick(me: Fighter, w: World): Fighter | null {
    if (this.style === 'assassin' && w.king?.alive && w.random() < 0.72) return w.king;
    let best: Fighter | null = null, bd = Infinity;
    for (const o of w.fighters) if (o.team !== me.team && o.alive && !o.gone) { const d = Math.abs(o.x - me.x) + Math.abs(o.y - me.y) * 1.4 + (o.guard > 0 ? 300 : 0) - (o === this.foe ? 130 : 0) - (1 - o.hp / o.maxHp) * 90; if (d < bd) { bd = d; best = o; } }
    return best;
  }
  /** Mesafe, görüş ve cana göre silah seçimi. */
  private chooseMode(me: Fighter, dist: number, level: boolean, vis: boolean, r: () => number) {
    if (me.role.only || this.modeT > 0 || me.swing || me.drawT > 0) return;
    let want = me.mode; const weak = me.hp < me.maxHp * 0.4;
    if (this.style === 'archer') want = dist < C.closeRange && level ? 'melee' : 'bow';
    else if (this.style === 'melee' || this.style === 'assassin') want = 'melee';
    else if (dist < C.bowMin && level) want = 'melee'; else if (vis && (dist > C.bowMin + 90 || !level)) want = r() < (weak ? 0.9 : 0.62) ? 'bow' : 'melee';
    if (want !== me.mode) me.cmd.swap = true; this.modeT = 1.1 + r() * 1.3;
  }
  /** Gelen oku görür: başa geliyorsa eğilir, bacağa geliyorsa zıplar. */
  private dodge(me: Fighter, w: World, k: number) {
    for (const a of w.arrows) {
      if (!a.active || a.stuck || a.owner.team === me.team || this.tried.includes(a)) continue;
      const dx = me.x - a.x, t = dx / (a.vx || 1); if (t < 0 || t > C.dodgeWindow) continue;
      const y = a.y + a.vy * t + balance.arrow.gravity * t * t * 0.5 - me.y; if (y < -215 || y > 5) continue;
      this.tried[this.triedI = (this.triedI + 1) % this.tried.length] = a;
      if (w.random() > mid(C.dodge, k)) continue;
      if (y < -136) this.duck = t + 0.16; else if (y > -84 && me.grounded) me.cmd.jump = true;
    }
  }
  private brawl(me: Fighter, foe: Fighter, w: World, dist: number, to: number, level: boolean, vis: boolean) {
    const c = me.cmd, k = this.skill, r = w.random, reach = me.melee.length + 50;
    if (vis && level && this.throwT <= 0 && dist > 170 && dist < 430) { this.throwT = 1.6 + r() * 2.6; if (r() < mid(C.throwChance, k) && me.ammo[me.thrown.id] > 0) { c.throw = true; return; } }
    if (this.back > 0) { c.move = -to * 0.85; return; }
    if (!level) { this.travel(me, foe, w); return; }
    if (dist > reach * 0.88) { c.move = to; if (me.grounded && this.hop <= 0 && dist < 300 && r() < 0.004) { c.jump = true; this.hop = 2.4; } return; }
    if (this.wait <= 0) {
      // Rakip kalkanını açmışken ya da vuruşunu boşa atmışken fırsat kollar.
      const open = !foe.shieldUp || foe.stun > 0; c.attackHit = true; const q = r();
      if (q < 0.22 + k * 0.2) c.aim = to > 0 ? -0.55 : Math.PI + 0.55; else if (q > 0.78) c.crouch = true;
      this.wait = (open ? 0.55 : 1) * mid(C.swingPause, k) * (0.7 + r() * 0.6); if (r() < 0.12 + k * 0.14) this.back = 0.22 + r() * 0.26;
    } else if (dist < 72) c.move = -to * 0.5; else if (this.wait > 0.35 && k > 0.4) c.move = this.sway(r) * 0.4;
  }
  private sway(r: () => number) { if (this.strafeT <= 0) { this.strafe = r() < 0.5 ? -1 : 1; this.strafeT = 0.4 + r() * 0.7; } return this.strafe; }

  private shoot(dt: number, me: Fighter, foe: Fighter, w: World, dx: number, dist: number, to: number, vis: boolean) {
    const c = me.cmd, k = this.skill, r = w.random;
    if (!vis) { this.hold = 0; this.travel(me, foe, w); return; }
    if (dist < C.closeRange && Math.abs(foe.y - me.y) < 70 && me.role.only !== 'bow') { this.modeT = 0; c.move = -to; return; }
    if (dist < 210) c.move = -to * 0.9; else if (this.wait > 0) c.move = this.sway(r) * 0.55;
    if (this.wait > 0 || this.seen < mid(C.react, k) + w.react) { this.hold = 0; return; }
    if (this.hold === 0) { const e = mid(C.aimError, k); this.err = (r() + r() - 1) * e; this.head = r() < mid(C.headChance, k); }
    this.hold += dt; if (dist >= 210) c.move = 0;
    // Yerçekimi yayını ve hedefin hızını hesaba katar.
    const b = foe.bones, y = foe.worldY(this.head ? b.head.y : b.hip.y - 26), v = w.arrowSpeed(me, 1), t = dist / v;
    const a = solveAngle(dx + foe.vx * t * (0.4 + k * 0.6) - to * 60, y - me.worldY(me.bones.shoulderF.y), v, balance.arrow.gravity); if (a !== null) c.aim = a + this.err;
    c.attack = true;
    if (me.drawT >= 1 && this.hold > me.bow.draw + 0.08 + w.react * 0.5) { c.attack = false; this.hold = 0; this.wait = mid(C.pause, k) * (0.7 + r() * 0.6); }
  }

  // ---------- Platformlar arası yol ----------
  private surface(f: Fighter, w: World) { return f.ground < -0.5 ? w.arena.platforms.findIndex((p) => Math.abs(p.y - f.ground) < 3 && f.x > p.x - 12 && f.x < p.x + p.w + 12) : GROUND; }
  private span(i: number, w: World): Platform { return i === GROUND ? { id: '', look: '', x: 40, w: w.arena.width - 80, y: 0 } : w.arena.platforms[i]; }
  private linked(a: number, b: number, w: World, v: number) {
    const A = this.span(a, w), B = this.span(b, w), rise = A.y - B.y, gap = Math.max(B.x - (A.x + A.w), A.x - (B.x + B.w), 0);
    // Havada kalış süresi x koşu hızı: ağır zırhlı bot geçemeyeceği boşluğu denemez.
    const P = balance.physics, q = P.jump * P.jump - 2 * P.gravity * rise; if (rise > C.jumpReach || q < 0) return false;
    return b === GROUND || gap < ((P.jump + Math.sqrt(q)) / P.gravity) * v - 14;
  }
  /** Genişlik öncelikli arama: hedefin durduğu yere giden sıradaki basamak. */
  private route(from: number, goal: number, w: World, v: number): number {
    if (from === goal) return goal; const n = w.arena.platforms.length, prev = new Map<number, number>([[from, from]]), q = [from];
    while (q.length) { const s = q.shift()!; for (let t = GROUND; t < n; t++) if (!prev.has(t) && this.linked(s, t, w, v)) { prev.set(t, s); if (t === goal) { let x = t; while (prev.get(x) !== from) x = prev.get(x)!; return x; } q.push(t); } }
    return goal;
  }
  private travel(me: Fighter, foe: Fighter, w: World) {
    const c = me.cmd, a = me.grounded ? (this.from = this.surface(me, w)) : this.from, g = this.surface(foe, w), n = this.route(a, g, w, me.speed), T = this.span(n, w), A = this.span(a, w);
    if (n === a) { c.move = Math.sign(foe.x - me.x); return; }
    const x = clamp(foe.x, T.x + 26, T.x + T.w - 26), tx = clamp(me.x, T.x + 22, T.x + T.w - 22), rise = A.y - T.y;
    if (!me.grounded) { c.move = Math.abs(tx - me.x) > 8 ? Math.sign(tx - me.x) : Math.sign(x - me.x) * 0.3; return; }
    if (rise > 0) {
      const d = Math.abs(tx - me.x); c.move = d > 6 ? Math.sign(tx - me.x) : 0;
      const edge = a !== GROUND && ((c.move > 0 && me.x > A.x + A.w - 9) || (c.move < 0 && me.x < A.x + 9)); // boşluğu kenardan atla
      if ((d < Math.max(20, 110 - rise * 0.3) || edge) && this.hop <= 0) { c.jump = true; this.hop = 0.55; this.leap = true; }
    } else {
      // Aşağı: altta kalan yere platformun içinden düş ya da kenardan atla.
      const over = me.x > T.x && me.x < T.x + T.w; c.move = Math.sign((over ? foe.x : tx) - me.x);
      if (over && this.hop <= 0) { c.crouch = true; c.jump = true; this.hop = 0.6; } else if (!over && this.hop <= 0 && (me.x < A.x + 16 || me.x > A.x + A.w - 16)) { c.jump = true; this.hop = 0.6; }
    }
  }
}
