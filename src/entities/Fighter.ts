import { armorOf, balance, boosts, bowOf, meleeOf, swings, thrownOf, throwns, type Armor, type Bow, type Loadout, type Melee, type MoveId, type Team, type Thrown, type Zone } from '../data';
import { approach, clamp, moveTo } from '../core/math';
import { clearPresses, emptyCommand, type Command } from '../input/Command';
import type { World } from '../core/World';
import type { Body, Surface } from '../core/Terrain';
import { Bones } from './Skeleton';
import { solvePose } from './Pose';
import { Ragdoll } from './Ragdoll';

export type Mode = 'melee' | 'bow';
export interface SwingState { id: string; t: number; time: number; done: boolean; hit: Set<Fighter>; pierced: Set<Fighter>; tipX: number; tipY: number; fresh: boolean; wave: number; move: MoveId | null; beat: number }
const P = balance.physics, F = balance.fighter;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Savaşçının maç boyunca değişmeyen özellikleri. */
export interface Role {
  face?: string; hp?: number; power?: number;
  only?: Mode;                          // Paladin/Okçu modu ya da tek silahlı rakipler
  lives?: number;                       // yoksa sınırsız yeniden doğar
  pool?: Record<string, number>;        // satın alınmış fırlatma stoku; yoksa sınırsız
  wardrobe?: string[];                  // maçta geçilebilecek zırhlar (yalnız oyuncu)
  kits?: number[];                      // satın alınmış güçlendirmeler
  block?: number;                       // kalkan şansı çarpanı
  forge?: Record<string, number>;       // ocakta güçlendirilmiş parçaların seviyesi
  dye?: string;                         // zırhın boyası (renk)
  dyes?: Record<string, string>;        // maçta zırh değişince kullanılacak boyalar
}
export type BoostId = (typeof boosts)[number]['id'];

export class Fighter implements Body {
  x = 0; y = 0; px = 0; py = 0; vx = 0; vy = 0; dir = 1;
  hp: number; maxHp: number; alive = true; score = 0; deaths = 0; lives: number; fadeAt = 2; gone = false;
  readonly face: string; readonly boost: Record<BoostId, number> = { armorUp: 0, hitUp: 0, damageUp: 0 }; armorT = 0;
  armor!: Armor; melee!: Melee; bow!: Bow; thrown!: Thrown;
  ammo: Record<string, number> = {};
  mode: Mode = 'melee';
  grounded = true; ground = 0; on: Surface | null = null; drop = 0; floorY = 0; tilt = 0;
  swing: SwingState | null = null;
  guard = 0;            // doğuş koruması (sn)
  stun = 0; dead = 0;
  openT = 0; riposteT = 0; bleedT = 0; bleedK = 0; bleedBy: Fighter | null = null; lastHit: Fighter | null = null; lastHitT = 0; burnT = 0; rush = 0; slip = false;
  readonly bones = new Bones();
  readonly rag = new Ragdoll();
  readonly cmd: Command = emptyCommand();

  // Poza giden yumuşatılmış değerler
  time = Math.random() * 9; phase = 0; runT = 0; crouchT = 0; airT = 0; bowT = 0; drawT = 0; aimRaise = 0; reach = 0;
  hurt = 0; private hurtV = 0; squash = 0; private squashV = 0; shieldKick = 0; localAim = 0;

  private combo = 0; private comboT = 0; private rest = 0; private lift = 0; private swapT = 0; private queued = false; private drawing = false;
  private coyote = 0; private want = { attack: 0, jump: 0, swap: 0, throw: 0 };
  private lastStep = 0;

  constructor(readonly name: string, readonly team: Team, gear: Loadout, readonly role: Role = {}) {
    this.face = role.face ?? 'foe0'; this.hp = this.maxHp = Math.round(F.health * (role.hp ?? 1)); this.lives = role.lives ?? Infinity; this.equip(gear);
  }
  get gear(): Loadout { return { armor: this.armor.id, melee: this.melee.id, bow: this.bow.id, thrown: this.thrown.id }; }

  equip(g: Loadout) {
    this.armor = armorOf(g.armor); this.melee = meleeOf(g.melee); this.bow = bowOf(g.bow); this.thrown = thrownOf(g.thrown);
    this.refill();
  }
  refill() { const p = this.role.pool; for (const t of throwns) this.ammo[t.id] = p ? Math.min(t.ammo, p[t.id] ?? 0) : t.ammo; }
  spend(id: string, n: number) { this.ammo[id] -= n; const p = this.role.pool; if (p) p[id] = Math.max(0, (p[id] ?? 0) - n); }

  spawn(x: number, dir: number, y = 0, guard = 0) {
    this.on = null; this.drop = this.tilt = 0; this.floorY = y; this.openT = this.riposteT = this.bleedT = this.lastHitT = this.burnT = this.rush = 0; this.lastHit = null;
    this.x = this.px = x; this.y = this.py = this.ground = y; this.vx = this.vy = 0; this.dir = dir;
    this.hp = this.maxHp; this.alive = true; this.dead = 0; this.guard = guard; this.mode = this.role.only ?? 'melee'; this.gone = false; this.armorT = 0;
    this.swing = null; this.stun = this.hurt = this.hurtV = this.squash = this.squashV = this.drawT = this.rest = this.bowT = this.crouchT = this.airT = 0;
    this.grounded = true; this.drawing = this.queued = false; this.rag.active = false; this.refill();
    this.boost.armorUp = this.boost.hitUp = this.boost.damageUp = 0; if (this.mode === 'bow') this.bowT = 1;
    solvePose(this);
  }
  /** Oyuncuya özel: maç ortasında zırh değiştirme. Görünüm, savunma, hız ve kalkan o anda değişir. */
  private swapArmor(step: number, w: World) {
    const l = this.role.wardrobe; if (!l || l.length < 2 || this.armorT > 0 || this.swing || !this.alive) return;
    this.armor = armorOf(l[(l.indexOf(this.armor.id) + step + l.length) % l.length]); this.armorT = F.armorSwap; w.bus.emit('armor', { who: this });
  }
  private useBoost(i: number, w: World) {
    const k = this.role.kits, b = boosts[i]; if (!b || !k || !k[i] || this.boost[b.id] > 0) { w.bus.emit('empty', { who: this }); return; }
    k[i]--; this.boost[b.id] = b.time; w.bus.emit('boost', { who: this, id: b.id });
  }
  private up(id: BoostId) { return this.boost[id] > 0 ? boosts.find((b) => b.id === id)!.value : 0; }
  /** Üstündeki zırhın boyası. */
  get dye() { return this.role.dyes ? this.role.dyes[this.armor.id] ?? '' : this.role.dye ?? ''; }
  get blockChance() { return this.swing?.move === 'charge' ? 1 : this.armor.shield.block * (this.role.block ?? 1); }
  private level(id: string) { return 1 + (this.role.forge?.[id] ?? 0) * balance.forge.perLevel; }
  /** Ocakta dövülmüş silahın keskinliği. */
  edge(by: 'melee' | 'arrow') { return this.level(by === 'melee' ? this.melee.id : this.bow.id); }
  get defense() { return this.armor.defense * this.level(this.armor.id) * (this.up('armorUp') || 1); }
  get extraHit() { return this.up('hitUp'); }
  get power() { return (this.role.power ?? 1) * (this.up('damageUp') || 1); }
  get speed() { return balance.speed[this.armor.speed]; }
  /** Kalkan otomatik bloklar; ama yay eldeyken ve silah savrulurken kapalıdır. */
  get shieldUp() {
    const [a, b] = balance.block.off;
    if (this.swing?.move === 'charge') return this.alive;
    return this.alive && this.mode === 'melee' && this.bowT < 0.4 && this.openT <= 0 && !(this.swing && this.swing.t > a && this.swing.t < b);
  }
  worldX(lx: number) { return this.x + lx * this.dir; }
  worldY(ly: number) { return this.y + ly; }

  step(dt: number, w: World) {
    this.px = this.x; this.py = this.y; this.time += dt;
    if (!this.alive) { this.dead += dt; this.rag.step(dt, (lx, ly) => w.terrain.floorUnder(this.worldX(lx), this.y + ly) - this.y); this.rag.write(this.bones); clearPresses(this.cmd); return; }
    const c = this.cmd, want = this.want;
    // Basışlar kısa süre akılda kalır: hareket bitmeden basılan tuş boşa gitmez.
    if (c.attackHit) want.attack = F.buffer; if (c.jump) want.jump = F.buffer; if (c.swap) want.swap = F.buffer; if (c.throw) want.throw = F.buffer;
    if (c.nextThrown && !this.swing) {
      // Yalnız elinde kalanlar arasında dolaş.
      const n = throwns.length; let i = throwns.indexOf(this.thrown);
      for (let k = 0; k < n; k++) { i = (i + c.nextThrown + n) % n; if (this.ammo[throwns[i].id] > 0) break; }
      if (throwns[i] !== this.thrown) { this.thrown = throwns[i]; w.bus.emit('swap', { who: this }); }
    }
    if (c.boost) this.useBoost(c.boost - 1, w);
    if (c.armor) this.swapArmor(c.armor, w);
    for (const b of boosts) this.boost[b.id] = Math.max(0, this.boost[b.id] - dt);
    this.armorT = Math.max(0, this.armorT - dt);
    clearPresses(c);
    for (const k of ['attack', 'jump', 'swap', 'throw'] as const) want[k] = Math.max(0, want[k] - dt);
    this.guard = Math.max(0, this.guard - dt); this.stun = Math.max(0, this.stun - dt); this.comboT = Math.max(0, this.comboT - dt);
    this.rest = Math.max(0, this.rest - dt); this.swapT = Math.max(0, this.swapT - dt); this.drop = Math.max(0, this.drop - dt);
    this.slip = w.slippery(this); if (this.rush > 0) { this.rush -= dt; if (this.rush <= 0) { this.stun = 0; this.want.attack = F.buffer; } }
    const free = this.stun <= 0;

    this.move(dt, w, free);
    this.turn();
    if (free) this.act(w);
    this.updateBow(dt, w, free);
    this.updateSwing(dt, w);
    this.animate(dt, w);
    solvePose(this);
  }

  private move(dt: number, w: World, free: boolean) {
    const c = this.cmd, crouch = c.crouch && this.grounded && free && !this.swing?.move;
    let top = this.speed * (crouch ? P.crouchSpeed : 1);
    if (this.drawing) top *= 0.62; else if (this.swing) top *= this.swing.move === 'spin' ? 1.15 : 0.72;
    const m = free ? clamp(c.move, -1, 1) : 0, wild = this.swing?.move === 'charge' || this.swing?.move === 'leap'; // koşu ve sıçrayışta yön değiştiremez
    if (m * this.dir < 0 && this.swing?.move !== 'spin') top *= P.backpedal;
    const goal = m * top, acc = (this.grounded ? (Math.abs(goal) > 1 ? P.accel : P.friction) : P.airAccel) * (this.slip ? P.slip : 1);
    // Savrulma sırasında hızı anında öldürme, itilme hissi kalsın.
    if (!wild) this.vx = moveTo(this.vx, goal, acc * dt * (free ? 1 : 0.3));
    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);
    if (this.want.jump > 0 && free && this.coyote > 0 && !this.swing?.move) {
      this.want.jump = 0;
      if (c.crouch && this.grounded && this.on?.kind === 'plank') { this.drop = P.dropTime; this.grounded = false; this.on = null; this.coyote = 0; }
      else { this.vy = -P.jump; this.grounded = false; this.on = null; this.coyote = 0; this.squashV = -5; w.bus.emit('jump', { who: this }); }
    }
    const crouchTo = crouch ? 1 : 0;
    this.crouchT = approach(this.crouchT, crouchTo, 18, dt);
    const sp = w.terrain.move(this, dt);
    if (sp >= 0) { this.squashV = clamp(sp / 130, 1, 7); w.bus.emit('land', { who: this, speed: sp }); }
    if (this.grounded) this.ground = this.y;
    this.tilt = approach(this.tilt, this.grounded && this.on ? w.terrain.slope(this.on, this.x) * this.dir : 0, 16, dt);
    this.floorY = this.grounded ? this.y : w.terrain.floorUnder(this.x, this.y - 2);
  }
  private turn() {
    if (this.swing || this.stun > 0) return;
    const c = this.cmd;
    const f = c.face || Math.sign(c.move);
    if (f) this.dir = f;
  }
  private act(w: World) {
    const want = this.want, c = this.cmd;
    if (want.swap > 0 && this.role.only) { want.swap = 0; w.bus.emit('empty', { who: this }); }
    if (want.swap > 0 && !this.swing && this.swapT <= 0) {
      want.swap = 0; this.swapT = F.swapTime; this.mode = this.mode === 'melee' ? 'bow' : 'melee';
      this.drawing = this.queued = false; this.drawT = 0; w.bus.emit('swap', { who: this });
    }
    if (want.throw > 0 && !this.swing) {
      // Kural: fırlatma silahı yalnızca yakın dövüş modunda atılır.
      want.throw = 0;
      if (this.mode !== 'melee' || this.ammo[this.thrown.id] <= 0) w.bus.emit('empty', { who: this });
      else this.begin('throw', F.throwTime);
    }
    if (this.mode === 'melee' && !this.swing && this.swapT <= 0 && this.armorT <= 0 && (want.attack > 0 || c.attack)) {
      want.attack = 0;
      const m = this.melee;
      let id: string;
      if (!this.grounded) id = m.air; else if (this.crouchT > 0.5) id = m.low;
      else { if (this.comboT <= 0) this.combo = 0; id = m.combo[this.combo % m.combo.length]; this.combo++; }
      this.begin(id, m.time);
      w.bus.emit('swing', { who: this, heavy: m.heavy });
    }
  }
  /** time: silahın vuruş süresi; hareketin kendi çarpanı ya da sabit süresi varsa o geçer. */
  begin(id: string, time: number, move: MoveId | null = null) {
    const d = swings[id]; this.swing = { id, t: 0, time: d.time ?? time * (d.slow ?? 1), wave: 0, move, beat: 0, done: false, hit: new Set(), pierced: new Set(), tipX: 0, tipY: 0, fresh: true };
  }
  private updateSwing(dt: number, w: World) {
    const s = this.swing; if (!s) return;
    const old = s.t, def = swings[s.id];
    s.t += dt / s.time;
    if (old < 0.3 && s.t >= 0.3 && this.grounded && def.step) this.vx += this.dir * def.step;
    if (s.id === 'throw' && !s.done && s.t >= def.hit[0]) { s.done = true; w.launchThrown(this); }
    if (s.t >= 1) { this.swing = null; this.comboT = 0.4; }
  }
  /** Vuruş yarıda kesilir (blok ya da darbe). */
  interrupt() { if (this.swing?.move) return; if (this.swing) this.swing.t = Math.max(this.swing.t, 0.72); this.drawing = this.queued = false; this.drawT = 0; }
  cancel() { this.swing = null; this.drawing = this.queued = false; this.drawT = 0; }

  private updateBow(dt: number, w: World, free: boolean) {
    const b = this.bow, held = this.cmd.attack || this.want.attack > 0;
    if (this.mode === 'bow' && free) {
      if (!this.drawing && held && this.rest <= 0 && this.bowT > 0.6) { this.drawing = true; this.want.attack = 0; w.bus.emit('draw', { who: this, time: b.draw }); }
      if (this.drawing) {
        this.drawT = Math.min(1, this.drawT + dt / b.draw);
        if (!this.cmd.attack) this.queued = true;
        // Kısa dokunuş da ok atar: kiriş en az güce gelene kadar beklenir.
        if (this.queued && this.drawT >= balance.arrow.minPower) {
          w.launchArrow(this, this.drawT); this.drawing = this.queued = false; this.drawT = 0; this.rest = b.rest; this.lift = 0.6;
        }
      }
    } else { this.drawing = false; this.drawT = 0; }
    this.lift = this.drawing ? 0.6 : Math.max(0, this.lift - dt);
    this.aimRaise = approach(this.aimRaise, this.lift > 0 ? 1 : 0.35, 16, dt);
    const k = b.rest > 0 ? this.rest / b.rest : 0;
    this.reach = k > 0 && k < 0.85 ? Math.sin((k / 0.85) * Math.PI) : 0;
    this.bowT = approach(this.bowT, this.mode === 'bow' ? 1 : 0, 20, dt);
  }
  private animate(dt: number, w: World) {
    const a = wrap(this.cmd.aim);
    this.localAim = approach(this.localAim, clamp(this.dir > 0 ? a : wrap(Math.PI - a), -1.3, 1.2), 30, dt);
    const sp = Math.abs(this.vx);
    this.runT = approach(this.runT, this.grounded ? clamp(sp / 210, 0, 1) : 0, 14, dt);
    this.airT = approach(this.airT, this.grounded ? 0 : 1, this.grounded ? 22 : 12, dt);
    const stride = 35 * clamp(sp / 300, 0.45, 1.12);
    if (this.grounded) this.phase += (this.vx * this.dir * dt * 0.46) / (2 * stride);
    const n = Math.floor(this.phase * 2);
    if (n !== this.lastStep) { this.lastStep = n; if (this.grounded && sp > 120) w.bus.emit('step', { who: this }); }
    // Darbe ve iniş, yay gibi geri salınır.
    this.hurtV += (-this.hurt * 260 - this.hurtV * 20) * dt; this.hurt += this.hurtV * dt;
    this.squashV += (-this.squash * 420 - this.squashV * 30) * dt; this.squash = clamp(this.squash + this.squashV * dt * 2, -0.25, 1);
    this.shieldKick = approach(this.shieldKick, 0, 11, dt);
  }
  /** Isabet tepkisi: gövde darbenin yönüne savrulur. */
  flinch(dir: number, amount: number, stun: number) { this.hurtV += 13 * amount * (dir * this.dir < 0 ? 1 : -1); this.stun = Math.max(this.stun, stun); }

  die(dt: number, zone: Zone, dir: number, force: number) {
    this.alive = false; this.dead = 0; this.deaths++; this.lives--; this.cancel();
    this.rag.start(this.bones, this.vx * this.dir, this.vy, zone, dir * this.dir * force, dt);
  }
}
