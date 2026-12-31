import { TEAMS, balance, swings, type Arena, type Team, type Zone } from '../data';
import { damageOf, hitChance, type Kind } from '../combat/resolve';
import { shieldCross, zoneAt } from '../combat/Hitbox';
import { Fighter } from '../entities/Fighter';
import { Arrow, hostFrame, type HostBone } from '../entities/Projectiles';
import { EventBus } from './EventBus';
import { clamp, lerp, rng } from './math';
import { Terrain } from './Terrain';
import { navOf, type Nav } from '../ai/Nav';

export interface Controller { think(dt: number, me: Fighter, w: World): void }
const A = balance.arrow, S = balance.stagger;
const terrains = new WeakMap<Arena, Terrain>();
/** Arenanın katı dünyası bir kez kurulur, sonraki maçlarda da kullanılır. */
function terrainOf(a: Arena) { let t = terrains.get(a); if (!t) terrains.set(a, (t = new Terrain(a))); return t; }

/** Maçın tamamı. Phaser'ı bilmez; testlerde ekransız da çalışır. */
export class World {
  readonly bus = new EventBus();
  readonly fighters: Fighter[] = [];
  readonly arrows = Array.from({ length: 48 }, () => new Arrow());
  private brains = new Map<Fighter, Controller>();
  freeze = 0; time = 0; over = false; goal = 5; score: Record<Team, number> = { blue: 0, red: 0, gold: 0, green: 0 };
  readonly terrain: Terrain;
  /** Kralı Koru modunda korunacak kişi; ölürse maç biter. */
  king: Fighter | null = null;
  random: () => number;
  private diff = balance.difficulty.balanced;

  constructor(readonly arena: Arena, seed = 1, readonly level: 'balanced' | 'classic' = 'balanced') {
    this.random = rng(seed); this.diff = balance.difficulty[level]; this.terrain = terrainOf(arena);
  }
  nav(f: Fighter): Nav { return navOf(this.arena, this.terrain, balance.speed[f.armor.speed]); }
  /** Maçta yer alan takımlar, sabit sırada. */
  get teams(): Team[] { return TEAMS.filter((t) => this.fighters.some((f) => f.team === t)); }
  get react() { return this.diff.react; }

  add(f: Fighter, brain?: Controller) {
    this.fighters.push(f); if (brain) this.brains.set(f, brain);
    this.place(f, this.fighters.filter((o) => o.team === f.team).length - 1); return f;
  }

  setBrain(f: Fighter, b: Controller | null) { if (b) this.brains.set(f, b); else this.brains.delete(f); }

  /** Maç başı yerleşimi: takım arkadaşları yan yana dizilir. */
  private place(f: Fighter, i: number) { const [sx, sy] = this.arena.spawns[f.team], mid = this.arena.width / 2, s = Math.abs(sx - mid) < 60 ? (i % 2 ? 1 : -1) : sx < mid ? 1 : -1, x = clamp(sx - s * i * 78, 60, this.arena.width - 60); f.spawn(x, s, this.terrain.floorUnder(x, sy - 40), 0); }

  step(dt: number) {
    // Vuruş anındaki minik donma: darbenin ağırlığı hissedilsin.
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.time += dt;
    for (const f of this.fighters) if (f.alive) this.brains.get(f)?.think(dt, f, this);
    for (const f of this.fighters) if (!f.gone) f.step(dt, this);
    for (const f of this.fighters) if (f.alive && f.swing) this.blade(f);
    this.separate();
    for (const a of this.arrows) if (a.active) this.stepArrow(a, dt);
    for (const f of this.fighters) if (!f.alive && !f.gone) {
      f.fadeAt = this.diff.respawn - 0.1;
      if (f.dead > f.fadeAt - 0.32 && f.dead - dt <= f.fadeAt - 0.32) this.bus.emit('vanish', { who: f });
      if (f.dead > this.diff.respawn && !this.over) { if (f.lives > 0) this.respawn(f); else { f.gone = true; } }
    }
  }

  // ---------- Zemin ----------
  private separate() {
    const r = balance.fighter.bodyRadius * 2;
    for (let i = 0; i < this.fighters.length; i++) for (let j = i + 1; j < this.fighters.length; j++) {
      const a = this.fighters[i], b = this.fighters[j];
      if (!a.alive || !b.alive || Math.abs(a.y - b.y) > 90) continue;
      const d = b.x - a.x, k = r - Math.abs(d);
      if (k > 0) { const m = (d >= 0 ? 1 : -1) * k * 0.25; this.shove(a, -m); this.shove(b, m); }
    }
  }
  private shove(f: Fighter, m: number) { if (!this.terrain.wall(f.x + m, f.y, Math.sign(m))) f.x += m; }
  enemiesOf(f: Fighter) { return this.fighters.filter((o) => o.team !== f.team && o.alive); }
  nearestEnemy(f: Fighter): Fighter | null {
    let best: Fighter | null = null, d = Infinity;
    for (const o of this.fighters) if (o.team !== f.team && o.alive) { const k = Math.hypot(o.x - f.x, o.y - f.y); if (k < d) { d = k; best = o; } }
    return best;
  }

  // ---------- Kılıç ----------
  private blade(f: Fighter) {
    const s = f.swing!, sw = swings[s.id], b = f.bones, m = f.melee;
    const c = Math.cos(b.weapon), n = Math.sin(b.weapon);
    const bx = f.worldX(b.handN.x + c * m.blade), by = f.worldY(b.handN.y + n * m.blade);
    const tx = f.worldX(b.handN.x + c * m.length), ty = f.worldY(b.handN.y + n * m.length);
    const ox = s.fresh ? tx : s.tipX, oy = s.fresh ? ty : s.tipY;
    s.tipX = tx; s.tipY = ty; s.fresh = false;
    let k = s.t >= sw.hit[0] && s.t <= sw.hit[1] ? 0 : -1; if (sw.more) sw.more.forEach((h, i) => { if (s.t >= h[0] && s.t <= h[1]) k = i + 1; });
    if (k < 0) return; if (k !== s.wave) { s.wave = k; s.hit.clear(); s.pierced.clear(); }
    const hx = f.worldX(b.shoulderN.x), hy = f.worldY(b.shoulderN.y);
    for (const o of this.fighters) {
      if (o.team === f.team || !o.alive || o.guard > 0 || s.hit.has(o) || Math.abs(o.x - f.x) > 220 || !this.terrain.sees(hx, hy, o.x, o.y - 100)) continue;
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
      this.strike(o, f, z, 'melee', m.damage * (sw.more ? 0.62 : 1), m.hit, 1, m.heavy, m.knock, 'melee', f.dir);
    }
  }
  // ---------- Isabet sonucu ----------
  /** true: isabet etti, false: ıskaladı. */
  private strike(o: Fighter, from: Fighter, z: Zone, kind: Kind, base: number, hit: number, power: number, heavy: boolean, knock: number, by: 'melee' | 'arrow', dir: number): boolean {
    const b = o.bones, at = z === 'head' ? b.head : z === 'torso' ? { x: b.hip.x + 4, y: (b.hip.y + b.neck.y) / 2 } : b.kneeN;
    const x = o.worldX(at.x), y = o.worldY(at.y);
    if (this.random() >= hitChance(hit, o.armor)) { this.bus.emit('miss', { target: o, x, y }); return false; }
    const bot = this.brains.has(from) && from.team !== 'blue' ? this.diff.botDamage : 1, damage = damageOf(base * from.edge(by), kind, z, o.defense, power * from.power * bot), crit = z === 'head' || heavy;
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
    const end = (won: boolean) => { this.over = true; this.bus.emit('finish', { won }); }, out = (t: Team) => this.fighters.filter((f) => f.team === t && f !== this.king).every((f) => !f.alive && f.lives <= 0);
    if (o === this.king) end(false); else if (this.score[from.team] >= this.goal) end(from.team === 'blue');
    // Sonsuz modda (hedef yok) rakiplerin bitmesi zafer sayılmaz: yenileri gelir.
    else if (out('blue')) end(false); else if (Number.isFinite(this.goal) && this.teams.every((t) => t === 'blue' || out(t))) end(true);
  }
  private block(o: Fighter, from: Fighter, by: 'melee' | 'arrow', dir = from.dir) {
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
  /** Ok bu adımda birine değdi mi? */
  private flight(p: Arrow): Fighter | null {
    const dir = Math.sign(p.vx) || 1;
    for (const o of this.fighters) {
      if (o.team === p.owner.team || !o.alive || o.guard > 0 || p.passed.includes(o)) continue;
      if (Math.abs(o.x - p.x) > 150 || Math.abs(o.y - 95 - p.y) > 190) continue;
      const ax = (p.px - o.x) * o.dir, ay = p.py - o.y, bx = (p.x - o.x) * o.dir, by_ = p.y - o.y;
      if (dir * o.dir < 0 && o.shieldUp && !p.shieldPassed.includes(o)) {
        const t = shieldCross(o.bones, o.armor.shield.h / 2, ax, ay, bx, by_);
        if (t >= 0) {
          if (this.random() < o.blockChance) {
            this.block(o, p.owner, 'arrow', dir); this.stick(p, o, 'shield', lerp(p.px, p.x, t), lerp(p.py, p.y, t)); return o;
          }
          p.shieldPassed.push(o);
        }
      }
      const z = zoneAt(o.bones, ax, ay, bx, by_, 3);
      if (!z) continue;
      if (this.strike(o, p.owner, z, 'ranged', p.damage, p.hit, p.power, false, 0.7, 'arrow', dir)) {
        const at = z === 'head' ? o.bones.head : z === 'torso' ? o.bones.hip : o.bones.kneeN;
        const k = clamp((o.worldX(at.x) - p.px) / (p.x - p.px || 1), 0, 1);
        this.stick(p, o, z, lerp(p.px, p.x, k), lerp(p.py, p.y, k)); return o;
      }
      p.passed.push(o);
    }
    return null;
  }
  private stick(p: Arrow, o: Fighter | null, bone: HostBone, x: number, y: number) {
    p.stuck = true; p.age = 0; p.x = p.px = x; p.y = p.py = y; p.host = o; p.bone = bone;
    p.shake = 1;
    if (!o) return;
    const h = hostFrame(o.bones, bone), dx = (x - o.x) * o.dir - h.o.x, dy = y - o.y - h.o.y, c = Math.cos(-h.a), s = Math.sin(-h.a);
    p.ox = dx * c - dy * s; p.oy = dx * s + dy * c; p.oa = (o.dir > 0 ? p.a : Math.PI - p.a) - h.a;
  }
  /** Saplanan şey, saplandığı kemikle birlikte hareket eder. */
  private follow(p: Arrow) {
    const o = p.host!, h = hostFrame(o.bones, p.bone), c = Math.cos(h.a), s = Math.sin(h.a);
    p.px = p.x = o.worldX(h.o.x + p.ox * c - p.oy * s); p.py = p.y = o.worldY(h.o.y + p.ox * s + p.oy * c);
    const a = p.oa + h.a; p.a = o.dir > 0 ? a : Math.PI - a;
  }
  private stepArrow(a: Arrow, dt: number) {
    a.age += dt; a.shake = Math.max(0, a.shake - dt * 4);
    if (a.stuck) { if (a.host) this.follow(a); if (a.age > A.stick + A.fade) a.reset(); return; }
    a.px = a.x; a.py = a.y; a.vy += A.gravity * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.a = Math.atan2(a.vy, a.vx);
    if (this.flight(a)) return;
    const f = this.terrain.pierce(a.px, a.py, a.x, a.y), wall = a.x < 14 || a.x > this.arena.width - 14;
    if (f || wall) { this.stick(a, null, 'torso', f?.x ?? a.x, f?.y ?? a.y); this.bus.emit('thud', { x: a.x, y: a.y }); } else if (a.age > A.life) a.reset();
  }

  // ---------- Yeniden doğuş ----------
  /** Yeni gelen (dalga) savaşçıyı uygun bir noktada ışınlar. */
  enter(f: Fighter) { this.respawn(f); }
  private respawn(f: Fighter) {
    for (const a of this.arrows) if (a.host === f) a.reset();
    // En yakın düşmanın en uzağında kalan noktayı seç: zemin, kat ya da kalas.
    const T = this.terrain, spots: { x: number; y: number }[] = [];
    for (const s of T.list) { const n = Math.max(1, Math.round((s.x1 - s.x0) / 540)); for (let k = 0; k < n; k++) { const x = clamp(s.x0 + ((s.x1 - s.x0) * (k + 0.5)) / n, 60, T.width - 60), y = T.h(s, x); if (Math.abs(T.slope(s, x)) < 0.2 && !T.wall(x, y, 1) && !T.wall(x, y, -1) && T.floorUnder(x, y - 30, false) >= y - 0.5) spots.push({ x, y }); } }
    const foes = this.enemiesOf(f), room = (q: { x: number; y: number }) => foes.reduce((m, e) => Math.min(m, Math.hypot(e.x - q.x, e.y - q.y)), 1100) + this.random() * 420;
    let best = spots[0], bd = -1; for (const q of spots) { const r = room(q); if (r > bd) { bd = r; best = q; } }
    const e = this.nearestEnemy(f); f.spawn(best.x, e && e.x < best.x ? -1 : 1, best.y, this.diff.spawnGuard);
    this.bus.emit('spawn', { who: f });
  }
  /** Ok yolunun önizlemesi (dokunmatik nişan için). */
  preview(f: Fighter, power: number, out: { x: number; y: number }[]) {
    const b = f.bones, g = f.localAim, v = this.arrowSpeed(f, power), dt = 0.045; let done = false;
    let x = f.worldX(b.handF.x), y = f.worldY(b.handF.y); const vx = Math.cos(g) * v * f.dir; let vy = Math.sin(g) * v;
    for (const p of out) { if (!done) { vy += A.gravity * dt; x += vx * dt; y += vy * dt; done = this.terrain.inside(x, y); } p.x = x; p.y = done ? 1e5 : y; }
  }
  /** Sahneden çıkan savaşçıları listeden düşürür (sonsuz modlar). */
  sweep() { for (let i = this.fighters.length - 1; i >= 0; i--) if (this.fighters[i].gone) { this.brains.delete(this.fighters[i]); this.fighters.splice(i, 1); } }
}
