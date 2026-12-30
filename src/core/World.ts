import { balance, swings, type Arena, type Team, type Zone } from '../data';
import { damageOf, hitChance, type Kind } from '../combat/resolve';
import { shieldCross, zoneAt } from '../combat/Hitbox';
import { Fighter } from '../entities/Fighter';
import { Arrow, ThrownItem, hostFrame, type HostBone } from '../entities/Projectiles';
import { EventBus } from './EventBus';
import { clamp, lerp, rng } from './math';

export interface Controller { think(dt: number, me: Fighter, w: World): void }
const A = balance.arrow, S = balance.stagger;

/** Maçın tamamı. Phaser'ı bilmez; testlerde ekransız da çalışır. */
export class World {
  readonly bus = new EventBus();
  readonly fighters: Fighter[] = [];
  readonly arrows = Array.from({ length: 48 }, () => new Arrow());
  readonly thrown = Array.from({ length: 24 }, () => new ThrownItem());
  private brains = new Map<Fighter, Controller>();
  freeze = 0; time = 0; over = false; goal = 5; score: Record<Team, number> = { blue: 0, red: 0 };
  /** Kralı Koru modunda korunacak kişi; ölürse maç biter. */
  king: Fighter | null = null;
  random: () => number;
  private diff = balance.difficulty.balanced;

  constructor(readonly arena: Arena, seed = 1, readonly level: 'balanced' | 'classic' = 'balanced') { this.random = rng(seed); this.diff = balance.difficulty[level]; }
  get react() { return this.diff.react; }

  add(f: Fighter, brain?: Controller) {
    this.fighters.push(f); if (brain) this.brains.set(f, brain);
    this.place(f, this.fighters.filter((o) => o.team === f.team).length - 1); return f;
  }

  setBrain(f: Fighter, b: Controller | null) { if (b) this.brains.set(f, b); else this.brains.delete(f); }

  /** Maç başı yerleşimi: takım arkadaşları yan yana dizilir. */
  private place(f: Fighter, i: number) { const sp = this.arena.spawns[f.team], s = f.team === 'blue' ? 1 : -1; f.spawn(clamp(sp[0] - s * i * 78, 60, this.arena.width - 60), s, 0, 0); }

  step(dt: number) {
    // Vuruş anındaki minik donma: darbenin ağırlığı hissedilsin.
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.time += dt;
    for (const f of this.fighters) if (f.alive) this.brains.get(f)?.think(dt, f, this);
    for (const f of this.fighters) if (!f.gone) f.step(dt, this);
    for (const f of this.fighters) if (f.alive && f.swing && f.swing.id !== 'throw') this.blade(f, dt);
    this.separate();
    for (const a of this.arrows) if (a.active) this.stepArrow(a, dt);
    for (const t of this.thrown) if (t.active) this.stepThrown(t, dt);
    for (const f of this.fighters) if (!f.alive && !f.gone) {
      f.fadeAt = this.diff.respawn - 0.1;
      if (f.dead > f.fadeAt - 0.32 && f.dead - dt <= f.fadeAt - 0.32) this.bus.emit('vanish', { who: f });
      if (f.dead > this.diff.respawn && !this.over) { if (f.lives > 0) this.respawn(f); else { f.gone = true; } }
    }
  }

  // ---------- Zemin ----------
  private over_(x: number, p: { x: number; w: number }) { return x > p.x - 8 && x < p.x + p.w + 8; }
  /** Ayağın altındaki zemin; düşme tuşuna basılıysa platformları yok sayar. */
  floorAt(x: number, y: number, drop: boolean): number | null {
    if (y >= -0.5) return 0;
    if (!drop) for (const p of this.arena.platforms) if (Math.abs(p.y - y) < 2 && this.over_(x, p)) return p.y;
    return null;
  }
  landing(x: number, from: number, to: number, drop: boolean): number | null {
    let best: number | null = null;
    if (!drop) for (const p of this.arena.platforms) if (from <= p.y + 0.5 && to >= p.y && this.over_(x, p) && (best === null || p.y < best)) best = p.y;
    if (best === null && to >= 0) return 0;
    return best;
  }
  private separate() {
    const r = balance.fighter.bodyRadius * 2;
    for (let i = 0; i < this.fighters.length; i++) for (let j = i + 1; j < this.fighters.length; j++) {
      const a = this.fighters[i], b = this.fighters[j];
      if (!a.alive || !b.alive || Math.abs(a.y - b.y) > 90) continue;
      const d = b.x - a.x, k = r - Math.abs(d);
      if (k > 0) { const m = (d >= 0 ? 1 : -1) * k * 0.25; a.x = clamp(a.x - m, 40, this.arena.width - 40); b.x = clamp(b.x + m, 40, this.arena.width - 40); }
    }
  }
  enemiesOf(f: Fighter) { return this.fighters.filter((o) => o.team !== f.team && o.alive); }
  nearestEnemy(f: Fighter): Fighter | null {
    let best: Fighter | null = null, d = Infinity;
    for (const o of this.fighters) if (o.team !== f.team && o.alive) { const k = Math.hypot(o.x - f.x, o.y - f.y); if (k < d) { d = k; best = o; } }
    return best;
  }

  // ---------- Kılıç ----------
  private blade(f: Fighter, _dt: number) {
    const s = f.swing!, [t0, t1] = swings[s.id].hit, b = f.bones, m = f.melee;
    const c = Math.cos(b.weapon), n = Math.sin(b.weapon);
    const bx = f.worldX(b.handN.x + c * m.blade), by = f.worldY(b.handN.y + n * m.blade);
    const tx = f.worldX(b.handN.x + c * m.length), ty = f.worldY(b.handN.y + n * m.length);
    const ox = s.fresh ? tx : s.tipX, oy = s.fresh ? ty : s.tipY;
    s.tipX = tx; s.tipY = ty; s.fresh = false;
    if (s.t < t0 || s.t > t1) return;
    const hx = f.worldX(b.shoulderN.x), hy = f.worldY(b.shoulderN.y);
    for (const o of this.fighters) {
      if (o.team === f.team || !o.alive || o.guard > 0 || s.hit.has(o) || Math.abs(o.x - f.x) > 220) continue;
      const L = (x: number) => (x - o.x) * o.dir, Y = (y: number) => y - o.y;
      const front = (f.x - o.x) * o.dir > 0;
      if (front && o.shieldUp && !s.pierced.has(o)) {
        const half = o.armor.shield.h / 2, ob = o.bones;
        if (shieldCross(ob, half, L(bx), Y(by), L(tx), Y(ty)) >= 0 || shieldCross(ob, half, L(ox), Y(oy), L(tx), Y(ty)) >= 0 || shieldCross(ob, half, L(hx), Y(hy), L(tx), Y(ty)) >= 0) {
          if (this.random() < o.blockChance) { this.block(o, f, 'melee'); s.hit.add(o); f.interrupt(); f.vx -= f.dir * 90; continue; }
          s.pierced.add(o);
        }
      }
      const z = zoneAt(o.bones, L(bx), Y(by), L(tx), Y(ty), 2, true) ?? zoneAt(o.bones, L(ox), Y(oy), L(tx), Y(ty), 2, true);
      if (!z) continue;
      s.hit.add(o);
      this.strike(o, f, z, 'melee', m.damage, m.hit, 1, m.heavy, m.knock, 'melee', f.dir);
    }
  }

  // ---------- Isabet sonucu ----------
  /** true: isabet etti, false: ıskaladı. */
  private strike(o: Fighter, from: Fighter, z: Zone, kind: Kind, base: number, hit: number, power: number, heavy: boolean, knock: number, by: 'melee' | 'arrow' | 'thrown', dir: number): boolean {
    const b = o.bones, at = z === 'head' ? b.head : z === 'torso' ? { x: b.hip.x + 4, y: (b.hip.y + b.neck.y) / 2 } : b.kneeN;
    const x = o.worldX(at.x), y = o.worldY(at.y);
    if (this.random() >= hitChance(hit + from.extraHit, o.armor)) { this.bus.emit('miss', { target: o, x, y }); return false; }
    const bot = this.brains.has(from) && from.team === 'red' ? this.diff.botDamage : 1, damage = damageOf(base, kind, z, o.defense, power * from.power * bot), crit = z === 'head' || heavy;
    o.hp = Math.max(0, o.hp - damage);
    const kill = o.hp <= 0, poise = 1 - o.armor.poise;
    this.freeze = Math.max(this.freeze, crit || kill ? balance.feel.hitstop.heavy : balance.feel.hitstop.light);
    if (kill) {
      o.die(1 / balance.sim.hz, z, dir, 260 + 170 * knock * power);
      from.score++; this.score[from.team]++;
      this.bus.emit('hit', { target: o, from, zone: z, damage, x, y, dir, heavy: crit, kill, by });
      this.bus.emit('death', { who: o, by: from });
      this.judge(o, from);
    } else {
      o.vx += dir * S.knock * knock * poise * (z === 'legs' ? 0.6 : 1);
      // Ağır silahını savurmaya başlamış biri, kafadan vurulmadıkça durmaz.
      const steady = z !== 'head' && o.melee.heavy && o.swing !== null;
      o.flinch(dir, (crit ? 1 : 0.65) * (0.4 + poise * 0.6), steady ? 0 : (crit ? S.heavy : S.light) * poise);
      if (!steady && (poise > 0.6 || crit)) o.interrupt();
      this.bus.emit('hit', { target: o, from, zone: z, damage, x, y, dir, heavy: crit, kill, by });
    }
    return true;
  }
  /** Hedef öldürmeye ilk ulaşan takım kazanır; kral ölürse ya da takımın canı biterse kaybedilir. */
  private judge(o: Fighter, from: Fighter) {
    if (this.over) return;
    const end = (won: boolean) => { this.over = true; this.bus.emit('finish', { won }); };
    if (o === this.king) end(false); else if (this.score[from.team] >= this.goal) end(from.team === 'blue');
    // Sonsuz modda (hedef yok) rakiplerin bitmesi zafer sayılmaz: yenileri gelir.
    else if ((o.team === 'blue' || Number.isFinite(this.goal)) && this.fighters.filter((f) => f.team === o.team && f !== this.king).every((f) => !f.alive && f.lives <= 0)) end(o.team === 'red');
  }
  private block(o: Fighter, from: Fighter, by: 'melee' | 'arrow' | 'thrown', dir = from.dir) {
    o.shieldKick = 1; o.vx += dir * balance.block.push; o.stun = Math.max(o.stun, by === 'melee' ? balance.block.stun : 0.05);
    this.freeze = Math.max(this.freeze, by === 'melee' ? balance.feel.hitstop.block : 0);
    this.bus.emit('block', { target: o, from, x: o.worldX(o.bones.shield.x + 6), y: o.worldY(o.bones.shield.y), dir, by });
  }

  // ---------- Ok ----------
  arrowSpeed(f: Fighter, power: number) { return f.bow.speed * lerp(0.45, 1, power); }
  launchArrow(f: Fighter, power: number) {
    const a = this.arrows.find((q) => !q.active) ?? this.arrows.reduce((m, q) => (q.stuck && q.age > m.age ? q : m));
    a.reset(); a.active = true; a.owner = f; a.power = power; a.damage = f.bow.damage; a.hit = f.bow.hit;
    const b = f.bones, g = f.localAim, v = this.arrowSpeed(f, power);
    a.x = a.px = f.worldX(b.handF.x + Math.cos(g) * 14); a.y = a.py = f.worldY(b.handF.y + Math.sin(g) * 14);
    a.vx = Math.cos(g) * v * f.dir; a.vy = Math.sin(g) * v; a.a = Math.atan2(a.vy, a.vx);
    this.bus.emit('shot', { who: f, power });
  }
  /** Ok ya da fırlatılan şey bu adımda birine değdi mi? 'gone' = durdu, 'pass' = yoluna devam. */
  private flight(p: Arrow | ThrownItem, damage: number, hit: number, power: number, kind: Kind, by: 'arrow' | 'thrown', pad: number): Fighter | null {
    const dir = Math.sign(p.vx) || 1;
    for (const o of this.fighters) {
      if (o.team === p.owner.team || !o.alive || o.guard > 0 || p.passed.includes(o)) continue;
      if (Math.abs(o.x - p.x) > 150 || Math.abs(o.y - 95 - p.y) > 190) continue;
      const ax = (p.px - o.x) * o.dir, ay = p.py - o.y, bx = (p.x - o.x) * o.dir, by_ = p.y - o.y;
      if (dir * o.dir < 0 && o.shieldUp && !p.shieldPassed.includes(o)) {
        const t = shieldCross(o.bones, o.armor.shield.h / 2, ax, ay, bx, by_);
        if (t >= 0) {
          if (this.random() < o.blockChance) {
            this.block(o, p.owner, by, dir); this.stick(p, o, 'shield', lerp(p.px, p.x, t), lerp(p.py, p.y, t)); return o;
          }
          p.shieldPassed.push(o);
        }
      }
      const z = zoneAt(o.bones, ax, ay, bx, by_, pad);
      if (!z) continue;
      if (this.strike(o, p.owner, z, kind, damage, hit, power, false, 0.7, by, dir)) {
        const at = z === 'head' ? o.bones.head : z === 'torso' ? o.bones.hip : o.bones.kneeN;
        const k = clamp((o.worldX(at.x) - p.px) / (p.x - p.px || 1), 0, 1);
        this.stick(p, o, z, lerp(p.px, p.x, k), lerp(p.py, p.y, k)); return o;
      }
      p.passed.push(o);
    }
    return null;
  }
  private stick(p: Arrow | ThrownItem, o: Fighter | null, bone: HostBone, x: number, y: number) {
    p.stuck = true; p.age = 0; p.x = p.px = x; p.y = p.py = y; p.host = o; p.bone = bone;
    if (p instanceof Arrow) p.shake = 1;
    if (!o) return;
    const h = hostFrame(o.bones, bone), dx = (x - o.x) * o.dir - h.o.x, dy = y - o.y - h.o.y, c = Math.cos(-h.a), s = Math.sin(-h.a);
    p.ox = dx * c - dy * s; p.oy = dx * s + dy * c; p.oa = (o.dir > 0 ? p.a : Math.PI - p.a) - h.a;
  }
  /** Saplanan şey, saplandığı kemikle birlikte hareket eder. */
  private follow(p: Arrow | ThrownItem) {
    const o = p.host!, h = hostFrame(o.bones, p.bone), c = Math.cos(h.a), s = Math.sin(h.a);
    p.px = p.x = o.worldX(h.o.x + p.ox * c - p.oy * s); p.py = p.y = o.worldY(h.o.y + p.ox * s + p.oy * c);
    const a = p.oa + h.a; p.a = o.dir > 0 ? a : Math.PI - a;
  }
  private solid(p: { x: number; y: number; py: number }): number | null {
    if (p.y >= 0) return 0;
    for (const q of this.arena.platforms) if (p.py <= q.y && p.y >= q.y && p.x > q.x && p.x < q.x + q.w) return q.y;
    return null;
  }
  private stepArrow(a: Arrow, dt: number) {
    a.age += dt; a.shake = Math.max(0, a.shake - dt * 4);
    if (a.stuck) { if (a.host) this.follow(a); if (a.age > A.stick + A.fade) a.reset(); return; }
    a.px = a.x; a.py = a.y; a.vy += A.gravity * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.a = Math.atan2(a.vy, a.vx);
    if (this.flight(a, a.damage, a.hit, a.power, 'ranged', 'arrow', 3)) return;
    const f = this.solid(a), wall = a.x < 14 || a.x > this.arena.width - 14;
    if (f !== null || wall) {
      if (f !== null) { const k = (f - a.py) / (a.y - a.py || 1); this.stick(a, null, 'torso', lerp(a.px, a.x, k), f); } else this.stick(a, null, 'torso', a.x, a.y);
      this.bus.emit('thud', { x: a.x, y: a.y, what: 'arrow' });
    } else if (a.age > A.life) a.reset();
  }

  // ---------- Fırlatma silahları ----------
  launchThrown(f: Fighter) {
    const d = f.thrown; if (f.ammo[d.id] <= 0) return;
    f.spend(d.id, 1);
    const t = this.thrown.find((q) => !q.active) ?? this.thrown[0];
    t.reset(); t.active = true; t.owner = f; t.def = d; t.dir = f.dir;
    const g = clamp(f.localAim, -1, 0.7) - (d.kind === 'arc' ? 0.16 : 0);
    t.x = t.px = f.worldX(f.bones.handN.x + 8); t.y = t.py = f.worldY(f.bones.handN.y);
    t.vx = Math.cos(g) * d.speed * f.dir; t.vy = Math.sin(g) * d.speed; t.a = Math.atan2(t.vy, t.vx);
    this.bus.emit('throw', { who: f, id: d.id });
  }
  private stepThrown(t: ThrownItem, dt: number) {
    const d = t.def; t.age += dt;
    if (t.stuck) { if (t.host) this.follow(t); if (t.age > A.stick * 0.6 + A.fade) t.reset(); return; }
    t.px = t.x; t.py = t.y;
    if (d.kind === 'return') {
      // Bumerang: yavaşlar, tepe noktasında döner, sonra atanın eline süzülür.
      const o = t.owner, hx = o.worldX(o.bones.shoulderF.x), hy = o.worldY(o.bones.shoulderF.y + 14);
      if (!t.back) {
        const k = d.speed / d.turn!;
        t.vx -= t.dir * k * dt; t.vy -= d.rise! * dt * 2;
        if (t.vx * t.dir <= 0) { t.back = true; t.passed.length = t.shieldPassed.length = 0; }
      } else {
        const dx = hx - t.x, dy = hy - t.y, l = Math.hypot(dx, dy) || 1, sp = d.speed;
        t.vx += clamp((dx / l) * sp - t.vx, -d.home! * dt, d.home! * dt); t.vy += clamp((dy / l) * sp - t.vy, -d.home! * dt, d.home! * dt);
        if (l < 38 && o.alive) { o.spend(d.id, -1); this.bus.emit('caught', { who: o }); t.reset(); return; }
      }
      if (t.age > d.life!) { t.vy += 1600 * dt; }
    } else t.vy += d.gravity * dt;
    t.x += t.vx * dt; t.y += t.vy * dt;
    if (d.spin) t.a += d.spin * t.dir * dt; else t.a = Math.atan2(t.vy, t.vx);
    const victim = this.flight(t, d.damage, d.hit, 1, 'thrown', 'thrown', d.radius);
    if (victim) {
      // Bumerang saplanmaz, sekip geri döner.
      if (d.kind === 'return') { t.stuck = false; t.host = null; if (!t.back) { t.back = true; t.vx *= -0.35; } t.passed.push(victim); t.age = 0; }
      return;
    }
    const f = this.solid(t), wall = t.x < 16 || t.x > this.arena.width - 16;
    if (d.kind === 'return' && t.age <= d.life!) {
      if (wall) { t.x = clamp(t.x, 17, this.arena.width - 17); t.back = true; t.vx *= -0.5; }
      if (t.y > -10) { t.y = -10; t.vy = -Math.abs(t.vy) * 0.4; }
      return;
    }
    if (f !== null || wall) { this.stick(t, null, 'torso', clamp(t.x, 15, this.arena.width - 15), f ?? t.y); this.bus.emit('thud', { x: t.x, y: t.y, what: 'thrown' }); }
  }

  // ---------- Yeniden doğuş ----------
  /** Yeni gelen (dalga) savaşçıyı uygun bir noktada ışınlar. */
  enter(f: Fighter) { this.respawn(f); }
  private respawn(f: Fighter) {
    for (const a of this.arrows) if (a.host === f) a.reset();
    for (const t of this.thrown) if (t.host === f) t.reset();
    // En yakın düşmanın en uzağında kalan noktayı seç: zemin ya da platform.
    const spots = [...this.arena.spawns.blue, ...this.arena.spawns.red].map((x) => ({ x, y: 0 })).concat(this.arena.platforms.map((p) => ({ x: p.x + p.w / 2, y: p.y })));
    const foes = this.enemiesOf(f), room = (q: { x: number; y: number }) => foes.reduce((m, e) => Math.min(m, Math.hypot(e.x - q.x, e.y - q.y)), 900) + this.random() * 260;
    let best = spots[0], bd = -1; for (const q of spots) { const r = room(q); if (r > bd) { bd = r; best = q; } }
    const e = this.nearestEnemy(f); f.spawn(best.x, e && e.x < best.x ? -1 : 1, best.y, this.diff.spawnGuard);
    this.bus.emit('spawn', { who: f });
  }
  /** Ok yolunun önizlemesi (dokunmatik nişan için). */
  preview(f: Fighter, power: number, out: { x: number; y: number }[]) {
    const b = f.bones, g = f.localAim, v = this.arrowSpeed(f, power), dt = 0.045;
    let x = f.worldX(b.handF.x), y = f.worldY(b.handF.y); const vx = Math.cos(g) * v * f.dir; let vy = Math.sin(g) * v;
    for (const p of out) { vy += A.gravity * dt; x += vx * dt; y += vy * dt; p.x = x; p.y = y; }
  }
  /** Sahneden çıkan savaşçıları listeden düşürür (sonsuz modlar). */
  sweep() { for (let i = this.fighters.length - 1; i >= 0; i--) if (this.fighters[i].gone) { this.brains.delete(this.fighters[i]); this.fighters.splice(i, 1); } }
}
