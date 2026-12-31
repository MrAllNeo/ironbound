import { balance, type BossMove, type MoveId } from '../data';
import { solveAngle } from '../combat/ballistics';
import type { Controller, World } from '../core/World';
import type { Fighter } from '../entities/Fighter';
import type { Arrow } from '../entities/Projectiles';
import type { Hazard } from '../core/Hazards';
import { lerp } from '../core/math';
import { steer, type Edge, type Node } from './Nav';
import type { Surface } from '../core/Terrain';

export type Style = 'balanced' | 'melee' | 'archer' | 'dummy' | 'king' | 'assassin';
const C = balance.ai;
const mid = (r: number[], k: number) => lerp(r[0], r[1], k);

/**
 * Dost ve düşman aynı beyni kullanır. skill (0..1) nişanı, tepkiyi, atış sıklığını ve kaçınmayı belirler.
 * Komutları oyuncununkiyle aynı `Command` üzerinden verir; hile yapmaz: görmediğine atamaz.
 */
export class BotAI implements Controller {
  private foe: Fighter | null = null; private look = 0; private seen = 0; private wait = 0.5; private back = 0; private hop = 0; private hold = 0; private err = 0; private head = false;
  private strafe = 1; private strafeT = 0; private duck = 0; private tried: (Arrow | null)[] = Array(8).fill(null); private triedI = 0; private stuck = 0; private lastX = 0; private throwT = 2; private modeT = 0; private air: number | null = null; /* sıçrayışta yönelinen yer: inene kadar yolundan sapmaz */ private sightT = 0; private sight = false; private slide: number | null = null; private edge = 0; private lean = 1; private perch: Node | null = null; private perchT = 1; private hazT = 0; private trap: Hazard | null = null;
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
    if (me.grounded && me.vy === 0) { this.air = null; this.edge -= dt; if (this.edge <= 0) this.slide = null; } else if (this.air === null) this.air = this.slide;
    this.sightT -= dt; if (this.sightT <= 0) { this.sightT = 0.12; this.sight = w.terrain.sees(me.x, me.y - 120, foe.x, foe.y - 110); }
    const dx = foe.x - me.x, dy = foe.y - me.y, dist = Math.abs(dx), to = Math.sign(dx) || 1, level = Math.abs(dy) < 74 && this.sight && this.air === null;
    const vis = this.sight && dist < C.visibleRange && Math.abs(dy) < 420 && foe.guard <= 0; this.seen = vis ? this.seen + dt : 0;
    c.face = to; c.aim = Math.atan2(foe.worldY(foe.bones.hip.y) - me.worldY(me.bones.shoulderF.y), dx);
    this.dodge(me, w, k);
    if (this.duck > 0 && me.grounded) c.crouch = true;

    this.chooseMode(me, dist, level, vis, r);
    this.wary(me, w);
    if (this.air !== null) { c.move = steer(me.x, this.air); if (c.move) c.face = c.move; }
    else if (this.special(me, foe, w, dist, level, vis, dt)) { /* boss hareketi başladı */ }
    else if (me.mode === 'bow') this.shoot(dt, me, foe, w, dx, dist, to, vis);
    else this.brawl(me, foe, w, dist, to, level, vis);
    // Takılma: aynı yerde itişiyorsa zıplayarak yolunu açar.
    if (Math.abs(c.move) > 0.5 && !me.swing && Math.abs(me.x - this.lastX) < 20 * dt) this.stuck += dt; else this.stuck = 0; this.lastX = me.x;
    if (this.stuck > 0.7 && this.hop <= 0) { c.jump = true; this.hop = 0.9; this.stuck = 0; }
  }
  private pick(me: Fighter, w: World): Fighter | null {
    if (this.style === 'assassin' && w.king?.alive && w.random() < 0.72) return w.king;
    let best: Fighter | null = null, bd = Infinity;
    for (const o of w.fighters) if (o.team !== me.team && o.alive && !o.gone) { const d = Math.abs(o.x - me.x) + Math.abs(o.y - me.y) * 1.4 + (o.guard > 0 ? 300 : 0) - (o === this.foe ? 130 : 0) - (1 - o.hp / o.maxHp) * 90; if (d < bd) { bd = d; best = o; } }
    return best;
  }
  /** Boss alt sınıfı doldurur. */
  protected special(_me: Fighter, _foe: Fighter, _w: World, _dist: number, _level: boolean, _vis: boolean, _dt: number) { return false; }
  /** Düşen ağırlığın altından, yanan yerden kaçar; ustası tuzağı kendisi kullanır. */
  private wary(me: Fighter, w: World) {
    const c = me.cmd; this.hazT -= 1 / balance.sim.hz; if (!me.grounded || w.random() > 0.3 + this.skill * 0.7) return;
    for (const z of w.zones) if (z.kind === 'fire' && z.by?.team !== me.team && Math.abs(z.x - me.x) < z.w / 2 + 30 && Math.abs(z.y - me.y) < 60) { c.move = Math.sign(me.x - z.x) || 1; return; } else if (z.kind === 'wave' && z.by?.team !== me.team && Math.abs(z.x - me.x) < 130 && Math.sign(z.vx) === Math.sign(me.x - z.x) && Math.abs(z.y - me.y) < 70) c.jump = true;
    for (const h of w.hazards) if (h.def.t === 'drop' && h.state === 'live' && h.by!.team !== me.team && Math.abs(h.def.x - me.x) < 110 && h.y < me.y) c.move = Math.sign(me.x - h.def.x) || 1;
    for (const r of w.rollers) if (r.by.team !== me.team && (me.x - r.x) * r.dir > 0 && Math.abs(me.x - r.x) < 90 + r.vx * 0.12 && Math.abs(r.y + 20 - me.y) < 60) c.jump = true;
  }
  /** Yaydaki bot, rakibin üstünde asılı duran bir şey görürse bazen onu hedef alır. */
  private bait(me: Fighter, foe: Fighter, w: World) {
    for (const h of w.hazards) if (h.state === 'ready' && h.def.t === 'drop' && Math.abs(h.def.x - foe.x) < 50 && foe.y > h.def.y && w.terrain.sees(me.x, me.y - 120, h.def.x, h.def.y + 26) && Math.abs(h.def.x - me.x) < C.visibleRange) return h;
    return null;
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
    if (dist > reach * 0.88) { this.travel(me, foe, w); if (c.jump) return; if (me.grounded && this.hop <= 0 && dist < 300 && r() < 0.004) { c.jump = true; this.hop = 2.4; } return; }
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
    if ((this.style === 'archer' || me.role.only === 'bow') && this.hold === 0 && this.climb(dt, me, foe, w)) return;
    if (!vis) { this.hold = 0; this.travel(me, foe, w); return; }
    if (this.hazT <= 0) { this.hazT = 0.5; this.trap = r() < k * 0.35 ? this.bait(me, foe, w) : null; }
    if (dist < C.closeRange && Math.abs(foe.y - me.y) < 70 && me.role.only !== 'bow') { this.modeT = 0; c.move = -to; return; }
    if (dist < 210) c.move = -to * 0.9; else if (this.wait > 0) c.move = this.sway(r) * 0.55;
    if (this.wait > 0 || this.seen < mid(C.react, k) + w.react) { this.hold = 0; return; }
    if (this.hold === 0) { const e = mid(C.aimError, k); this.err = (r() + r() - 1) * e; this.head = r() < mid(C.headChance, k); }
    this.hold += dt; if (dist >= 210) c.move = 0;
    // Yerçekimi yayını ve hedefin hızını hesaba katar.
    const b = foe.bones, y = foe.worldY(this.head ? b.head.y : b.hip.y - 26), v = w.arrowSpeed(me, 1), t = dist / v;
    const a = solveAngle(dx + foe.vx * t * (0.4 + k * 0.6) - to * 60, y - me.worldY(me.bones.shoulderF.y), v, balance.arrow.gravity); if (a !== null) c.aim = a + this.err;
    if (this.trap?.state === 'ready') { const q = solveAngle(this.trap.def.x - me.x, this.trap.def.y + 20 - me.worldY(me.bones.shoulderF.y), v, balance.arrow.gravity); if (q !== null) c.aim = q; }
    c.attack = true;
    if (me.drawT >= 1 && this.hold > me.bow.draw + 0.08 + w.react * 0.5) { c.attack = false; this.hold = 0; this.wait = mid(C.pause, k) * (0.7 + r() * 0.6); }
  }

  // ---------- Katlar arası yol ----------
  /** Okçu, rakibi gören ve ona uzak kalan yüksek bir yer seçer; oraya çıkınca bir süre orada kalır. */
  private climb(dt: number, me: Fighter, foe: Fighter, w: World): boolean {
    this.perchT -= dt; const nav = w.nav(me);
    if (this.perchT <= 0) {
      this.perchT = 4 + w.random() * 4; this.perch = null; if (w.random() > 0.35 + this.skill * 0.5) return false; let best = 90;
      for (const n of nav.nodes) { if (n.s.off || n.s.kind === 'ground' || n.y > foe.y - 100) continue; const d = Math.abs(n.x - foe.x), run = Math.abs(n.x - me.x) + Math.abs(n.y - me.y); if (d < 200 || d > C.visibleRange - 60 || run > 620) continue; const v = 420 - run * 0.5 - Math.abs(d - 330) * 0.4 + w.random() * 90; if (v > best && w.terrain.sees(n.x, n.y - 120, foe.x, foe.y - 110)) { best = v; this.perch = n; } }
    }
    const p = this.perch; if (!p) return false; if (Math.abs(me.x - p.x) < 40 && Math.abs(me.y - p.y) < 30) { this.perch = null; return false; }
    this.go(me, p.x, p.y, p.s, w); return true;
  }
  /** Yol haritasındaki sıradaki adımı uygular: yürü, sıçra, kenardan düş ya da kalastan aşağı in. */
  private travel(me: Fighter, foe: Fighter, w: World) { this.go(me, foe.x, foe.grounded ? foe.y : foe.floorY, foe.grounded ? foe.on : null, w); }
  private go(me: Fighter, X: number, Y: number, on: Surface | null, w: World) {
    const c = me.cmd; if (!me.grounded || !me.on) { c.move = steer(me.x, X); return; }
    if (this.slide !== null) { c.move = c.face = this.lean; return; } // kenardan inmeye karar verdi
    const nav = w.nav(me), a = nav.near(me.x, me.y, me.on), g = nav.near(X, Y, on); if (!a || !g) { c.move = Math.sign(X - me.x); return; }
    let e: Edge | null = nav.next(a, g), n = a, hops = 0; if (!e) { c.move = a === g ? steer(me.x, X) : Math.sign(X - me.x); return; }
    while (e && e.kind === 'walk' && hops++ < 60) { n = nav.nodes[e.to]; e = nav.next(n, g); }
    const d = n.x - me.x; c.face = Math.sign(d) || c.face;
    if (!e) { c.move = steer(me.x, X); c.face = Math.sign(X - me.x) || 1; return; }
    if (Math.abs(d) > 9) { c.move = Math.sign(d); return; }
    const go = Math.sign(e.tx - me.x) || 1; c.face = go;
    if (me.vx * go < -40 || Math.abs(me.vx) > 40 && me.vx * go <= 0) { c.move = 0; return; } // önce dur
    if (e.kind === 'fall') { c.move = go; this.slide = e.tx; this.lean = go; this.edge = 0.6; return; }
    if (this.hop > 0) return;
    c.jump = true; if (e.kind === 'drop') c.crouch = true; this.hop = 0.3; this.air = e.tx; c.move = e.kind === 'drop' ? 0 : steer(me.x, e.tx);
  }
}

/** Turnuvanın büyük rakipleri: can azaldıkça yeni hareketler açılır, her hareketten önce haber verir. */
export class BossAI extends BotAI {
  private cool = new Map<MoveId, number>(); private gap = 2.2; private stage = 0;
  constructor(skill: number, private moves: BossMove[]) { super('balanced', skill); }
  protected special(me: Fighter, foe: Fighter, w: World, dist: number, level: boolean, vis: boolean, dt: number) {
    for (const [k, v] of this.cool) this.cool.set(k, v - dt); this.gap -= dt;
    // Her ölümünde biraz daha öfkeli döner: hareketleri daha erken açılır.
    const hp = me.hp / me.maxHp - me.deaths * 0.22, open = this.moves.filter((m) => hp <= m.hp); if (open.length > this.stage) { if (this.stage) { w.bus.emit('rage', { who: me }); this.gap = Math.min(this.gap, 0.5); } this.stage = open.length; }
    if (this.gap > 0 || me.swing || !me.grounded || me.stun > 0 || foe.guard > 0) return false;
    const fits: Record<MoveId, boolean> = { charge: level && dist > 170 && dist < 560, spin: level && dist < 170, leap: vis && dist < 440 && dist > 90 && Math.abs(foe.y - me.y) < 230 && w.terrain.floorUnder(me.x, me.y - 420, false) >= me.y - 1, dye: vis && dist > 120, vanish: dist > 220 || !level, storm: vis && dist > 200, wave: level && dist > 130 && dist < 640 };
    const l = open.filter((q) => fits[q.id] && (this.cool.get(q.id) ?? 0) <= 0), m = l[Math.floor(w.random() * l.length)]; if (!m) return false;
    if (me.mode === 'bow') { me.cmd.swap = true; this.gap = 0.3; return false; }
    me.dir = Math.sign(foe.x - me.x) || me.dir; if (!w.special(me, m.id)) return false;
    this.cool.set(m.id, m.cd); this.gap = 1.5 + w.random() * 1.3; return true;
  }
}
