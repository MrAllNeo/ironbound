import { armorOf, balance, bowOf, meleeOf, swings, type Armor, type Bow, type Loadout, type Melee, type Team, type Zone } from '../data';
import { approach, clamp, moveTo } from '../core/math';
import { clearPresses, emptyCommand, type Command } from '../input/Command';
import type { World } from '../core/World';
import type { Body, Surface } from '../core/Terrain';
import { Bones } from './Skeleton';
import { solvePose } from './Pose';
import { Ragdoll } from './Ragdoll';

export type Mode = 'melee' | 'bow';
export interface SwingState { id: string; t: number; time: number; hit: Set<Fighter>; pierced: Set<Fighter>; tipX: number; tipY: number; fresh: boolean; wave: number }
const P = balance.physics, F = balance.fighter;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Savaşçının maç boyunca değişmeyen özellikleri. */
export interface Role {
  face?: string; hp?: number; power?: number;
  only?: Mode;                          // Paladin/Okçu modu ya da tek silahlı rakipler
  lives?: number;                       // yoksa sınırsız yeniden doğar
  block?: number;                       // kalkan şansı çarpanı
  forge?: Record<string, number>;       // ocakta güçlendirilmiş parçaların seviyesi
  dye?: string;                         // zırhın boyası (renk)
}

export class Fighter implements Body {
  x = 0; y = 0; px = 0; py = 0; vx = 0; vy = 0; dir = 1;
  hp: number; maxHp: number; alive = true; score = 0; deaths = 0; lives: number; fadeAt = 2; gone = false;
  readonly face: string;
  armor!: Armor; melee!: Melee; bow!: Bow;
  mode: Mode = 'melee';
  grounded = true; ground = 0; on: Surface | null = null; drop = 0; floorY = 0; tilt = 0;
  swing: SwingState | null = null;
  guard = 0;            // doğuş koruması (sn)
  stun = 0; dead = 0;
  readonly bones = new Bones();
  readonly rag = new Ragdoll();
  readonly cmd: Command = emptyCommand();

  // Poza giden yumuşatılmış değerler
  time = Math.random() * 9; phase = 0; runT = 0; crouchT = 0; airT = 0; bowT = 0; drawT = 0; aimRaise = 0; reach = 0;
  hurt = 0; private hurtV = 0; squash = 0; private squashV = 0; shieldKick = 0; localAim = 0;

  private combo = 0; private comboT = 0; private rest = 0; private lift = 0; private swapT = 0; private queued = false; private drawing = false;
  private coyote = 0; private want = { attack: 0, jump: 0, swap: 0 };
  private lastStep = 0;

  constructor(readonly name: string, readonly team: Team, gear: Loadout, readonly role: Role = {}) {
    this.face = role.face ?? 'foe0'; this.hp = this.maxHp = Math.round(F.health * (role.hp ?? 1)); this.lives = role.lives ?? Infinity; this.equip(gear);
  }
  get gear(): Loadout { return { armor: this.armor.id, melee: this.melee.id, bow: this.bow.id }; }

  equip(g: Loadout) { this.armor = armorOf(g.armor); this.melee = meleeOf(g.melee); this.bow = bowOf(g.bow); }

  spawn(x: number, dir: number, y = 0, guard = 0) {
    this.on = null; this.drop = this.tilt = 0; this.floorY = y;
    this.x = this.px = x; this.y = this.py = this.ground = y; this.vx = this.vy = 0; this.dir = dir;
    this.hp = this.maxHp; this.alive = true; this.dead = 0; this.guard = guard; this.mode = this.role.only ?? 'melee'; this.gone = false;
    this.swing = null; this.stun = this.hurt = this.hurtV = this.squash = this.squashV = this.drawT = this.rest = this.bowT = this.crouchT = this.airT = 0;
    this.grounded = true; this.drawing = this.queued = false; this.rag.active = false; if (this.mode === 'bow') this.bowT = 1;
    solvePose(this);
  }
  /** Üstündeki zırhın boyası. */
  get dye() { return this.role.dye ?? ''; }
  get blockChance() { return this.armor.shield.block * (this.role.block ?? 1); }
  private level(id: string) { return 1 + (this.role.forge?.[id] ?? 0) * balance.forge.perLevel; }
  /** Ocakta dövülmüş silahın keskinliği. */
  edge(by: 'melee' | 'arrow') { return this.level(by === 'melee' ? this.melee.id : this.bow.id); }
  get defense() { return this.armor.defense * this.level(this.armor.id); }
  get power() { return this.role.power ?? 1; }
  get speed() { return balance.speed[this.armor.speed]; }
  /** Kalkan otomatik bloklar; ama yay eldeyken ve silah savrulurken kapalıdır. */
  get shieldUp() {
    const [a, b] = balance.block.off;
    return this.alive && this.mode === 'melee' && this.bowT < 0.4 && !(this.swing && this.swing.t > a && this.swing.t < b);
  }
  worldX(lx: number) { return this.x + lx * this.dir; }
  worldY(ly: number) { return this.y + ly; }

  step(dt: number, w: World) {
    this.px = this.x; this.py = this.y; this.time += dt;
    if (!this.alive) { this.dead += dt; this.rag.step(dt, (lx, ly) => w.terrain.floorUnder(this.worldX(lx), this.y + ly) - this.y); this.rag.write(this.bones); clearPresses(this.cmd); return; }
    const c = this.cmd, want = this.want;
    // Basışlar kısa süre akılda kalır: hareket bitmeden basılan tuş boşa gitmez.
    if (c.attackHit) want.attack = F.buffer; if (c.jump) want.jump = F.buffer; if (c.swap) want.swap = F.buffer;
    clearPresses(c);
    for (const k of ['attack', 'jump', 'swap'] as const) want[k] = Math.max(0, want[k] - dt);
    this.guard = Math.max(0, this.guard - dt); this.stun = Math.max(0, this.stun - dt); this.comboT = Math.max(0, this.comboT - dt);
    this.rest = Math.max(0, this.rest - dt); this.swapT = Math.max(0, this.swapT - dt); this.drop = Math.max(0, this.drop - dt);
    const free = this.stun <= 0;

    this.move(dt, w, free);
    this.turn();
    if (free) this.act(w);
    this.updateBow(dt, w, free);
    this.updateSwing(dt);
    this.animate(dt, w);
    solvePose(this);
  }

  private move(dt: number, w: World, free: boolean) {
    const c = this.cmd, crouch = c.crouch && this.grounded && free;
    let top = this.speed * (crouch ? P.crouchSpeed : 1);
    if (this.drawing) top *= 0.62; else if (this.swing) top *= 0.72;
    const m = free ? clamp(c.move, -1, 1) : 0;
    if (m * this.dir < 0) top *= P.backpedal;
    const goal = m * top, acc = this.grounded ? (Math.abs(goal) > 1 ? P.accel : P.friction) : P.airAccel;
    // Savrulma sırasında hızı anında öldürme, itilme hissi kalsın.
    this.vx = moveTo(this.vx, goal, acc * dt * (free ? 1 : 0.3));
    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);
    if (this.want.jump > 0 && free && this.coyote > 0) {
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
    if (this.mode === 'melee' && !this.swing && this.swapT <= 0 && (want.attack > 0 || c.attack)) {
      want.attack = 0;
      const m = this.melee;
      let id: string;
      if (!this.grounded) id = m.air; else if (this.crouchT > 0.5) id = m.low;
      else { if (this.comboT <= 0) this.combo = 0; id = m.combo[this.combo % m.combo.length]; this.combo++; }
      this.begin(id, m.time);
      w.bus.emit('swing', { who: this, heavy: m.heavy });
    }
  }
  /** time: silahın vuruş süresi; hareketin kendi çarpanı varsa onunla uzar. */
  begin(id: string, time: number) {
    this.swing = { id, t: 0, time: time * (swings[id].slow ?? 1), wave: 0, hit: new Set(), pierced: new Set(), tipX: 0, tipY: 0, fresh: true };
  }
  private updateSwing(dt: number) {
    const s = this.swing; if (!s) return;
    const old = s.t, def = swings[s.id];
    s.t += dt / s.time;
    if (old < 0.3 && s.t >= 0.3 && this.grounded && def.step) this.vx += this.dir * def.step;
    if (s.t >= 1) { this.swing = null; this.comboT = 0.4; }
  }
  /** Vuruş yarıda kesilir (blok ya da darbe). */
  interrupt() { if (this.swing) this.swing.t = Math.max(this.swing.t, 0.72); this.drawing = this.queued = false; this.drawT = 0; }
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
