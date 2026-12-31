import { TEAMS, balance, swings, type Arena, type MoveId, type Team, type Zone } from '../data';
import { damageOf, hitChance, type Kind } from '../combat/resolve';
import { shieldCross, zoneAt } from '../combat/Hitbox';
import { Fighter } from '../entities/Fighter';
import { Arrow, ThrownItem, hostFrame, type HostBone } from '../entities/Projectiles';
import { EventBus } from './EventBus';
import { clamp, lerp, rng } from './math';
import { Terrain } from './Terrain';
import { DYES, Hazard, stepRollers, stepZones, type Roller, type Zone as Patch } from './Hazards';
import { stepSpecial } from '../combat/specials';
import { navOf, type Nav } from '../ai/Nav';

export interface Controller { think(dt: number, me: Fighter, w: World): void }
const A = balance.arrow, S = balance.stagger, TR = balance.trait;
const terrains = new WeakMap<Arena, Terrain>();
/** Arenanın katı dünyası bir kez kurulur; yeni maçta çöken kalaslar yerine gelir. */
function terrainOf(a: Arena) { let t = terrains.get(a); if (!t) terrains.set(a, (t = new Terrain(a))); for (const s of t.list) s.off = false; t.version = 0; return t; }

/** Maçın tamamı. Phaser'ı bilmez; testlerde ekransız da çalışır. */
export class World {
  readonly bus = new EventBus();
  readonly fighters: Fighter[] = [];
  readonly arrows = Array.from({ length: 48 }, () => new Arrow());
  readonly thrown = Array.from({ length: 24 }, () => new ThrownItem());
  private brains = new Map<Fighter, Controller>();
  freeze = 0; time = 0; over = false; goal = 5; score: Record<Team, number> = { blue: 0, red: 0, gold: 0, green: 0 };
  readonly terrain: Terrain; readonly hazards: Hazard[]; readonly zones: Patch[] = []; readonly rollers: Roller[] = [];
  /** Çürük kalaslar: ne kadar basıldı, ne zaman onarılacak. */
  readonly rot: { i: number; id: string; load: number; back: number; cracked: boolean }[] = [];
  /** Kralı Koru modunda korunacak kişi; ölürse maç biter. */
  king: Fighter | null = null;
  random: () => number;
  private diff = balance.difficulty.balanced;

  constructor(readonly arena: Arena, seed = 1, readonly level: 'balanced' | 'classic' = 'balanced') {
    this.random = rng(seed); this.diff = balance.difficulty[level]; this.terrain = terrainOf(arena); this.hazards = arena.hazards.map((h, i) => new Hazard(h, i));
    for (const p of arena.platforms) if (p.rot) this.rot.push({ i: this.terrain.list.find((s) => s.id === p.id)!.i, id: p.id, load: 0, back: 0, cracked: false });
    if (arena.ice) this.zones.push({ kind: 'slip', x: (arena.ice[0] + arena.ice[1]) / 2, y: this.terrain.h(this.terrain.ground, arena.ice[0] + 20), w: arena.ice[1] - arena.ice[0], t: 0, life: Infinity, by: null, tint: 0, vx: 0, hit: new Set(), tick: 0 });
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
    for (const f of this.fighters) if (!f.gone) { f.step(dt, this); if (f.alive) this.ail(f, dt); }
    for (const f of this.fighters) if (f.alive && f.swing && f.swing.id !== 'throw') { if (f.swing.move) stepSpecial(this, f, dt); if (f.swing) this.blade(f, dt); }
    for (const h of this.hazards) h.step(this, dt); stepRollers(this, dt); stepZones(this, dt); this.planks(dt);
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
  /** Zemindeki kaygan alan (boya, buz) ayağın altında mı? */
  slippery(f: Fighter) { return f.grounded && this.zones.some((z) => z.kind === 'slip' && Math.abs(z.x - f.x) < z.w / 2 && Math.abs(z.y - f.y) < 26); }
  addZone(kind: Patch['kind'], x: number, y: number, w: number, life: number, by: Fighter | null, tint: number, vx = 0) { this.zones.push({ kind, x, y, w, t: 0, life, by, tint, vx, hit: new Set(), tick: 0 }); }
  /** Üstünde fazla durulan çürük kalas önce çatırdar, sonra çöker, bir süre sonra onarılır. */
  private planks(dt: number) {
    for (const r of this.rot) {
      const s = this.terrain.list[r.i];
      if (s.off) { r.back -= dt; if (r.back <= 0) { s.off = false; this.terrain.version++; r.load = 0; r.cracked = false; this.bus.emit('plank', { id: r.id, what: 'back' }); } continue; }
      const n = this.fighters.filter((f) => f.alive && f.grounded && f.on === s).length; r.load = Math.max(0, r.load + (n ? dt * (0.6 + n * 0.4) : -dt * 0.35));
      if (r.load > 0.7 && !r.cracked) { r.cracked = true; this.bus.emit('plank', { id: r.id, what: 'crack' }); }
      if (r.load > 1.9) { s.off = true; this.terrain.version++; r.back = 8; this.bus.emit('plank', { id: r.id, what: 'fall' }); }
    }
  }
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
  private blade(f: Fighter, _dt: number) {
    const s = f.swing!, sw = swings[s.id], b = f.bones, m = f.melee;
    const c = Math.cos(b.weapon), n = Math.sin(b.weapon);
    const bx = f.worldX(b.handN.x + c * m.blade), by = f.worldY(b.handN.y + n * m.blade);
    const tx = f.worldX(b.handN.x + c * m.length), ty = f.worldY(b.handN.y + n * m.length);
    const ox = s.fresh ? tx : s.tipX, oy = s.fresh ? ty : s.tipY;
    s.tipX = tx; s.tipY = ty; s.fresh = false;
    let k = s.t >= sw.hit[0] && s.t <= sw.hit[1] ? 0 : -1; if (sw.more) sw.more.forEach((h, i) => { if (s.t >= h[0] && s.t <= h[1]) k = i + 1; });
    if (k < 0) return; if (k !== s.wave) { s.wave = k; s.hit.clear(); s.pierced.clear(); }
    if (sw.pull === undefined && s.id === 'smash' && !s.done && s.t > 0.62) { s.done = true; this.quake(f, tx, 150, 0.35); }
    const hx = f.worldX(b.shoulderN.x), hy = f.worldY(b.shoulderN.y);
    for (const h of this.hazards) if (h.touches(hx, hy, tx, ty)) h.trigger(this, f);
    for (const o of this.fighters) {
      if (o.team === f.team || !o.alive || o.guard > 0 || s.hit.has(o) || Math.abs(o.x - f.x) > 220 || !this.terrain.sees(hx, hy, o.x, o.y - 100)) continue;
      const L = (x: number) => (x - o.x) * o.dir, Y = (y: number) => y - o.y;
      const front = (f.x - o.x) * o.dir > 0;
      if (front && o.shieldUp && !s.pierced.has(o)) {
        const half = o.armor.shield.h / 2, ob = o.bones;
        if (shieldCross(ob, half, L(bx), Y(by), L(tx), Y(ty)) >= 0 || shieldCross(ob, half, L(ox), Y(oy), L(tx), Y(ty)) >= 0 || shieldCross(ob, half, L(hx), Y(hy), L(tx), Y(ty)) >= 0) {
          if (this.random() < o.blockChance) { this.block(o, f, 'melee'); s.hit.add(o); this.parried(o, f); continue; }
          s.pierced.add(o);
        }
      }
      const z = zoneAt(o.bones, L(bx), Y(by), L(tx), Y(ty), 2, true) ?? zoneAt(o.bones, L(ox), Y(oy), L(tx), Y(ty), 2, true);
      if (!z) continue;
      s.hit.add(o);
      this.strike(o, f, z, 'melee', m.damage * (s.id === 'flurry' ? 0.62 : s.id === 'spin' ? 0.55 : s.id === 'leap' || s.id === 'wave' ? 0.7 : 1), m.hit, 1, m.heavy, sw.pull ? -m.knock * 1.1 : m.knock, 'melee', f.dir);
    }
  }
  /** Bloklanan vuruşun sonrası: balta kalkanı savurur, geniş kılıç iter, blok yapan karşı hamle fırsatı kazanır. */
  private parried(o: Fighter, f: Fighter) {
    const t = f.melee.trait;
    if (t === 'breaker') { o.openT = TR.open; this.bus.emit('shieldbreak', { who: o }); f.vx -= f.dir * 40; return; }
    if (t === 'push') { o.vx += f.dir * 330; o.stun = Math.max(o.stun, 0.26); return; }
    if (o.melee.trait === 'riposte') o.riposteT = TR.riposte;
    if (!f.swing?.move) f.interrupt(); f.vx -= f.dir * 90;
  }
  /** Yere inen ağır darbe: yakındakilerin ayağını yerden keser. Havada olan etkilenmez. */
  quake(f: Fighter, x: number, r: number, k = 1) {
    this.bus.emit('quake', { who: f, x, y: f.y, r });
    for (const o of this.fighters) if (o.alive && o.team !== f.team && o.guard <= 0 && o.grounded && Math.abs(o.x - x) < r && Math.abs(o.y - f.y) < 46) { this.harm(o, f, Math.round(24 * k), Math.sign(o.x - f.x) || 1, 1.4 * k + 0.3, 0.3 + 0.35 * k); o.vy = -260 * k - 120; o.grounded = false; o.on = null; }
    if (k >= 1) for (const h of this.hazards) if (h.def.t === 'drop' && h.state === 'ready' && Math.abs(h.def.x - x) < 460) h.trigger(this, f); // tavandakiler sallanıp düşer
  }

  // ---------- Isabet sonucu ----------
  /** true: isabet etti, false: ıskaladı. */
  private strike(o: Fighter, from: Fighter, z: Zone, kind: Kind, base: number, hit: number, power: number, heavy: boolean, knock: number, by: 'melee' | 'arrow' | 'thrown', dir: number): boolean {
    const b = o.bones, at = z === 'head' ? b.head : z === 'torso' ? { x: b.hip.x + 4, y: (b.hip.y + b.neck.y) / 2 } : b.kneeN;
    const x = o.worldX(at.x), y = o.worldY(at.y), t = by === 'melee' ? from.melee.trait : 'none';
    if (this.random() >= hitChance(hit + from.extraHit, o.armor)) { this.bus.emit('miss', { target: o, x, y }); return false; }
    let mult = 1, def = o.defense, stun = 0;
    if (t === 'backstab' && (from.x - o.x) * o.dir < 0) { mult = TR.backstab; this.bus.emit('backstab', { who: from }); }
    if (t === 'riposte' && from.riposteT > 0) { mult = TR.counter; from.riposteT = 0; this.bus.emit('riposte', { who: from }); }
    if (t === 'pierce') def *= 1 - TR.pierce; if (t === 'daze') { def *= 0.8; stun = TR.daze; }
    if (t === 'brace' && o.vx * dir < -120) { mult = TR.brace; knock *= 1.8; }
    const bot = this.brains.has(from) && from.team !== 'blue' ? this.diff.botDamage : 1, damage = damageOf(base * (by === 'melee' || by === 'arrow' ? from.edge(by) : 1), kind, z, def, power * from.power * bot * mult), crit = z === 'head' || heavy;
    if (t === 'bleed' && damage < o.hp) { o.bleedT = TR.bleed; o.bleedBy = from; o.bleedK = Math.max(2, Math.round(damage * 0.09)); this.bus.emit('bleed', { who: o }); }
    this.wound(o, from, damage, z, dir, knock, crit, by, x, y, stun, power); return true;
  }
  /** Düzenek, sarsıntı ya da boss hareketinin verdiği zarar: ıskalamaz, savunma yarı etkilidir. */
  harm(o: Fighter, by: Fighter | null, base: number, dir: number, knock: number, stun: number) {
    const foe = by && by.team !== o.team ? by : o.lastHitT > 0 && o.lastHit ? o.lastHit : this.nearestEnemy(o) ?? this.fighters.find((f) => f.team !== o.team)!; if (!foe) return;
    const bot = this.brains.has(foe) && foe.team !== 'blue' ? this.diff.botDamage : 1, y = o.worldY(o.bones.hip.y - 20);
    this.wound(o, foe, damageOf(base, 'melee', 'torso', o.defense * 0.5, bot), 'torso', dir, knock, knock > 1.2, 'trap', o.x, y, stun, 1);
  }
  burn(x: number, y: number, w: number, h: number, by: Fighter | null, dt: number) {
    for (const f of this.fighters) if (f.alive && f.guard <= 0 && !(by && f.team === by.team) && Math.abs(f.x - x) < w / 2 + 8 && f.y > y - h && f.y < y + 24) { f.burnT -= dt; if (f.burnT <= 0) { f.burnT = 0.3; this.harm(f, by, 11, 0, 0.1, 0.05); } }
  }
  private wound(o: Fighter, from: Fighter, damage: number, z: Zone, dir: number, knock: number, crit: boolean, by: 'melee' | 'arrow' | 'thrown' | 'trap', x: number, y: number, stun: number, power: number) {
    o.hp = Math.max(0, o.hp - damage); o.lastHit = from; o.lastHitT = 5;
    const kill = o.hp <= 0, poise = 1 - o.armor.poise;
    if (by !== 'trap' || knock > 1) this.freeze = Math.max(this.freeze, crit || kill ? balance.feel.hitstop.heavy : balance.feel.hitstop.light);
    if (kill) {
      o.die(1 / balance.sim.hz, z, dir, 260 + 170 * Math.abs(knock) * power);
      from.score++; this.score[from.team]++;
      this.bus.emit('hit', { target: o, from, zone: z, damage, x, y, dir, heavy: crit, kill, by });
      this.bus.emit('death', { who: o, by: from });
      this.judge(o, from);
    } else {
      o.vx += dir * S.knock * knock * poise * (z === 'legs' ? 0.6 : 1);
      // Ağır silahını savurmaya başlamış ya da özel hareketteki biri, kafadan vurulmadıkça durmaz.
      const steady = !!o.swing?.move || (z !== 'head' && o.melee.heavy && o.swing !== null && stun < 0.5);
      if (by !== 'trap' || knock > 0.5) o.flinch(dir || 1, (crit ? 1 : 0.65) * (0.4 + poise * 0.6), steady ? 0 : Math.max((crit ? S.heavy : S.light) * poise, stun));
      if (!steady && (poise > 0.6 || crit)) o.interrupt();
      this.bus.emit('hit', { target: o, from, zone: z, damage, x, y, dir, heavy: crit, kill, by });
    }
  }
  /** Süren etkiler: kanama, açılan kalkan, karşı hamle penceresi. */
  private ail(f: Fighter, dt: number) {
    f.lastHitT = Math.max(0, f.lastHitT - dt); f.openT = Math.max(0, f.openT - dt); f.riposteT = Math.max(0, f.riposteT - dt); f.burnT = Math.max(0, f.burnT - dt * 0.5);
    if (f.bleedT > 0 && f.bleedBy) { const n = Math.ceil(f.bleedT / 0.7); f.bleedT -= dt; if (Math.ceil(f.bleedT / 0.7) < n) { if (f.hp > f.bleedK) { f.hp -= f.bleedK; this.bus.emit('bleed', { who: f }); } else f.bleedT = 0; } }
  }
  /** Boss hareketi başlatır. */
  special(f: Fighter, id: MoveId) { if (!f.alive || f.swing) return false; f.begin(id === 'dye' || id === 'storm' || id === 'vanish' ? 'cast' : id, 1, id); this.bus.emit('omen', { who: f, id }); return true; }
  /** Hedef öldürmeye ilk ulaşan takım kazanır; kral ölürse ya da takımın canı biterse kaybedilir. */
  private judge(o: Fighter, from: Fighter) {
    if (this.over) return;
    const end = (won: boolean) => { this.over = true; this.bus.emit('finish', { won }); }, out = (t: Team) => this.fighters.filter((f) => f.team === t && f !== this.king).every((f) => !f.alive && f.lives <= 0);
    if (o === this.king) end(false); else if (this.score[from.team] >= this.goal) end(from.team === 'blue');
    // Sonsuz modda (hedef yok) rakiplerin bitmesi zafer sayılmaz: yenileri gelir.
    else if (out('blue')) end(false); else if (Number.isFinite(this.goal) && this.teams.every((t) => t === 'blue' || out(t))) end(true);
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
  /** Uçan şey bir düzeneğe değdiyse onu tetikler. */
  private trip(p: { x: number; y: number; px: number; py: number; owner: Fighter }) { for (const h of this.hazards) if (h.touches(p.px, p.py, p.x, p.y)) h.trigger(this, p.owner); }
  private stepArrow(a: Arrow, dt: number) {
    a.age += dt; a.shake = Math.max(0, a.shake - dt * 4);
    if (a.stuck) { if (a.host) this.follow(a); if (a.age > A.stick + A.fade) a.reset(); return; }
    a.px = a.x; a.py = a.y; a.vy += A.gravity * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.a = Math.atan2(a.vy, a.vx); this.trip(a);
    if (this.flight(a, a.damage, a.hit, a.power, 'ranged', 'arrow', 3)) return;
    const f = this.terrain.pierce(a.px, a.py, a.x, a.y), wall = a.x < 14 || a.x > this.arena.width - 14;
    if (f || wall) { this.stick(a, null, 'torso', f?.x ?? a.x, f?.y ?? a.y); this.bus.emit('thud', { x: a.x, y: a.y, what: 'arrow' }); } else if (a.age > A.life) a.reset();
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
  /** Cephaneden düşmeden fırlatır (boss hareketleri). */
  lob(f: Fighter, d: ThrownItem['def'], angle: number, power: number) {
    const t = this.thrown.find((q) => !q.active) ?? this.thrown[0]; t.reset(); t.active = true; t.owner = f; t.def = d; t.dir = f.dir; t.free = true;
    t.x = t.px = f.worldX(f.bones.handN.x + 8); t.y = t.py = f.worldY(f.bones.handN.y); t.vx = Math.cos(angle) * d.speed * power * f.dir; t.vy = Math.sin(angle) * d.speed * power; t.a = Math.atan2(t.vy, t.vx); this.bus.emit('throw', { who: f, id: d.id });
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
        if (l < 38 && o.alive) { if (!t.free) o.spend(d.id, -1); this.bus.emit('caught', { who: o }); t.reset(); return; }
      }
      if (t.age > d.life!) { t.vy += 1600 * dt; }
    } else t.vy += d.gravity * dt;
    t.x += t.vx * dt; t.y += t.vy * dt; this.trip(t);
    if (d.spin) t.a += d.spin * t.dir * dt; else t.a = Math.atan2(t.vy, t.vx);
    const victim = d.id === 'flask' ? this.fighters.find((o) => o.alive && o.guard <= 0 && o.team !== t.owner.team && Math.abs(o.x - t.x) < 26 && t.y > o.y - 180 && t.y < o.y) ?? null : this.flight(t, d.damage, d.hit, 1, 'thrown', 'thrown', d.radius);
    if (victim) {
      if (d.id === 'flask') { this.harm(victim, t.owner, 14, t.dir, 0.8, 0.2); this.splash(t, t.x, this.terrain.floorUnder(t.x, victim.y - 20)); return; }
      // Bumerang saplanmaz, sekip geri döner.
      if (d.kind === 'return') { t.stuck = false; t.host = null; if (!t.back) { t.back = true; t.vx *= -0.35; } t.passed.push(victim); t.age = 0; }
      return;
    }
    const f = this.terrain.pierce(t.px, t.py, t.x, t.y), wall = t.x < 16 || t.x > this.arena.width - 16;
    if (d.kind === 'return' && t.age <= d.life!) {
      if (wall) { t.x = clamp(t.x, 17, this.arena.width - 17); t.back = true; t.vx *= -0.5; }
      if (this.terrain.inside(t.x, t.y + 8)) { t.x = t.px; t.y = t.py; t.back = true; t.vx *= -0.4; t.vy = -Math.abs(t.vy) * 0.5 - 60; }
      return;
    }
    if (f || wall) { if (d.id === 'flask') { this.splash(t, f?.x ?? t.x, f?.y ?? t.y); return; } this.stick(t, null, 'torso', clamp(f?.x ?? t.x, 15, this.arena.width - 15), f?.y ?? t.y); this.bus.emit('thud', { x: t.x, y: t.y, what: 'thrown' }); }
  }

  /** Boya şişesi kırılır: yer kayganlaşır. */
  private splash(t: ThrownItem, x: number, y: number) { t.reset(); this.addZone('slip', x, y, 230, 6, t.owner, DYES[Math.floor(this.random() * DYES.length)]); this.bus.emit('smash', { x, y, look: 'dye' }); }

  // ---------- Yeniden doğuş ----------
  /** Yeni gelen (dalga) savaşçıyı uygun bir noktada ışınlar. */
  enter(f: Fighter) { this.respawn(f); }
  private respawn(f: Fighter) {
    for (const a of this.arrows) if (a.host === f) a.reset();
    for (const t of this.thrown) if (t.host === f) t.reset();
    // En yakın düşmanın en uzağında kalan noktayı seç: zemin, kat ya da kalas.
    const T = this.terrain, spots: { x: number; y: number }[] = [];
    for (const s of T.list) { if (s.off || this.rot.some((r) => r.i === s.i)) continue; const n = Math.max(1, Math.round((s.x1 - s.x0) / 320)); for (let k = 0; k < n; k++) { const x = clamp(s.x0 + ((s.x1 - s.x0) * (k + 0.5)) / n, 60, T.width - 60), y = T.h(s, x); if (Math.abs(T.slope(s, x)) < 0.2 && !T.wall(x, y, 1) && !T.wall(x, y, -1) && T.floorUnder(x, y - 30, false) >= y - 0.5) spots.push({ x, y }); } }
    const foes = this.enemiesOf(f), room = (q: { x: number; y: number }) => foes.reduce((m, e) => Math.min(m, Math.hypot(e.x - q.x, e.y - q.y)), 900) + this.random() * 260;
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
