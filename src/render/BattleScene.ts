import Phaser from 'phaser';
import { arenas, balance, type Loadout } from '../data';
import { World } from '../core/World';
import { FixedLoop } from '../core/FixedLoop';
import { approach, clamp, type Vec } from '../core/math';
import { Fighter } from '../entities/Fighter';
import { RigRenderer, weaponAtlas } from '../entities/RigRenderer';
import { SparringPartner } from '../ai/SparringPartner';
import { solveAngle } from '../combat/ballistics';
import type { DesktopInput } from '../input/DesktopInput';
import type { TouchInput } from '../input/TouchInput';
import type { Sfx } from '../audio/Sfx';
import { ArenaView } from './ArenaView';
import { Effects } from './Effects';
import { t } from '../ui/i18n';
import { view } from '../ui/viewport';
import { clearPresses } from '../input/Command';

export type State = 'menu' | 'fight' | 'pause' | 'end';
export interface Stats { tries: number; hits: number; heads: number; blocks: number }
export interface Deps { desktop: DesktopInput; touch: TouchInput; sfx: Sfx; quality: number; onReady: () => void; onFinish: (won: boolean, s: Stats) => void; onHud: () => void }
const CAM = balance.camera, FEEL = balance.feel;
const hyp = (f: Fighter) => f.armor.id === 'mail' || f.armor.id === 'plate';

export class BattleScene extends Phaser.Scene {
  world!: World; player!: Fighter; rival!: Fighter; state: State = 'menu'; stats: Stats = { tries: 0, hits: 0, heads: 0, blocks: 0 }; practice = false;
  private loop!: FixedLoop; private arena!: ArenaView; private fx!: Effects; private rigs: RigRenderer[] = []; private arrows: Phaser.GameObjects.Image[] = []; private thrown: Phaser.GameObjects.Image[] = [];
  private cx = 430; private cy = 0; private zoom = 1; private shake = 0; private clock = 0; private dots: { x: number; y: number }[] = Array.from({ length: 16 }, () => ({ x: 0, y: 0 })); private dotImg: Phaser.GameObjects.Image[] = [];
  private tips = new Map<Fighter, Vec[]>();
  constructor(private deps: Deps, private gear: { player: Loadout; rival: Loadout }) { super('battle'); }

  create() {
    const a = arenas[0]; weaponAtlas(this);
    this.arena = new ArenaView(this, a, this.deps.quality); this.fx = new Effects(this, this.deps.quality < 1 ? 90 : 170);
    this.world = new World(a, (Date.now() % 1e6) + 1); this.loop = new FixedLoop(1 / balance.sim.hz, balance.sim.maxFrame, (dt) => this.world.step(dt));
    this.player = this.world.add(new Fighter('player', 'blue', this.gear.player)); this.rival = this.world.add(new Fighter('rival', 'red', this.gear.rival)); this.rival.cmd.face = -1; this.rival.cmd.aim = Math.PI;
    this.rigs = [new RigRenderer(this, this.player, false), new RigRenderer(this, this.rival, true)];
    this.arrows = this.world.arrows.map(() => this.add.image(0, 0, 'weapons', 'arrow').setScale(1 / 3).setVisible(false).setDepth(11));
    this.thrown = this.world.thrown.map(() => this.add.image(0, 0, 'weapons', 'kunai').setScale(1 / 3).setVisible(false).setDepth(11));
    this.dotImg = this.dots.map((_, i) => this.add.image(0, 0, 'scenery', 'puff').setScale(0.2 - i * 0.006).setTint(0xfff6dd).setVisible(false).setDepth(13));
    this.events_(); this.enter('menu'); this.cx = this.goal().x; this.cy = this.goal().y; this.zoom = this.goal().z; this.deps.onReady();
  }
  /** Motorun olaylarını görüntü, ses ve titreşime çevirir. */
  private events_() {
    const { bus } = this.world, fx = this.fx, me = this.player, at = (x: number) => (x - this.cx) / 700;
    const sfx = (id: string, x: number, k = 1) => { if (this.state !== 'menu') this.deps.sfx.play(id, at(x), k); };
    const buzz = (ms: number) => { if (this.deps.touch.active) try { navigator.vibrate?.(ms); } catch { /* desteklenmiyor */ } };
    bus.on('hit', (e) => {
      const crit = e.zone === 'head'; fx.impact(e.x, e.y, e.dir, e.heavy); this.rigs.find((r) => r.f === e.target)?.hitFlash();
      if (hyp(e.target)) fx.sparks(e.x, e.y, -e.dir, 5, true);
      sfx(crit ? 'head' : hyp(e.target) ? 'hitMetal' : 'hitCloth', e.x); this.kick(e.heavy ? FEEL.shake.heavy : FEEL.shake.light);
      fx.note(crit ? `${t('HEAD')} ${e.damage}` : String(e.damage), e.x, e.y - 40, crit ? '#ffcf5e' : e.target === me ? '#ff9c86' : '#fff4dc', crit);
      if (e.from === me) { this.stats.hits++; if (crit) { this.stats.heads++; buzz(26); } } else buzz(16);
      this.arena.excite = Math.min(1, this.arena.excite + (crit ? 0.7 : 0.25));
    });
    bus.on('block', (e) => { const metal = e.target.armor.shield.kind !== 'round'; fx.sparks(e.x, e.y, -e.dir, metal ? 12 : 9, metal); sfx(metal ? 'clang' : 'knock', e.x); this.kick(FEEL.shake.block); fx.note(t('BLOCK'), e.x, e.y - 50, '#cfe0ee', false); if (e.target === me) { this.stats.blocks++; buzz(12); } });
    bus.on('miss', (e) => { fx.note(t('MISS'), e.x, e.y - 40, '#d9d2c0', false); sfx('miss', e.x); });
    bus.on('swing', (e) => { sfx(e.heavy ? 'heavySwing' : 'swing', e.who.x); if (e.who === me) this.stats.tries++; });
    bus.on('draw', (e) => sfx('draw', e.who.x, e.time / 0.5)); bus.on('shot', (e) => { sfx('shot', e.who.x, e.power); if (e.who === me) this.stats.tries++; });
    bus.on('throw', (e) => { sfx('throw', e.who.x); if (e.who === me) this.stats.tries++; this.deps.onHud(); });
    bus.on('thud', (e) => { sfx('thud', e.x); fx.dust(e.x, e.y, 3, 0.6); }); bus.on('caught', (e) => { sfx('caught', e.who.x); this.deps.onHud(); }); bus.on('empty', (e) => { if (e.who === me) sfx('empty', e.who.x); });
    bus.on('swap', (e) => { sfx('swap', e.who.x); this.deps.onHud(); }); bus.on('step', (e) => { sfx('step', e.who.x, e.who === me ? 1 : 0.6); if (Math.random() < 0.6) fx.dust(e.who.x - e.who.dir * 12, e.who.y, 1, 0.5); });
    bus.on('jump', (e) => { fx.dust(e.who.x, e.who.y, 4, 0.7); sfx('step', e.who.x, 2); }); bus.on('land', (e) => { fx.dust(e.who.x, e.who.y, e.speed > 700 ? 7 : 3, 0.9); sfx('land', e.who.x, clamp(e.speed / 900, 0.3, 1)); });
    bus.on('death', (e) => { sfx('fall', e.who.x); this.arena.excite = 1; this.deps.sfx.play('cheer'); if (e.who === me) buzz(60); this.deps.onHud(); }); bus.on('spawn', (e) => { fx.rune(e.who.x, e.who.y); this.deps.onHud(); });
    bus.on('finish', (e) => { this.time.delayedCall(1500, () => { if (this.state === 'fight') { this.enter('end'); this.deps.sfx.play(e.won ? 'horn' : 'empty'); this.deps.onFinish(e.won, this.stats); } }); });
  }
  private kick(v: number) { this.shake = Math.max(this.shake, v); }

  setGear(player: Loadout, rival: Loadout) { this.gear = { player, rival }; this.player.equip(player); this.rival.equip(rival); }
  enter(s: State) {
    this.state = s; const on = s === 'fight'; this.deps.desktop.enabled = this.deps.touch.enabled = on; this.deps.desktop.release(); this.deps.touch.release(); clearPresses(this.player.cmd);
    if (s === 'menu') { this.world.reset(); this.world.setBrain(this.rival, null); this.player.cmd.move = 0; this.player.cmd.attack = this.player.cmd.crouch = false; this.player.cmd.face = 1; this.player.cmd.aim = 0; Object.assign(this.rival.cmd, { move: 0, attack: false, crouch: false }); }
    for (const r of this.rigs) r.setTagVisible(s !== 'menu');
  }
  start(kind: string) { this.world.reset(); this.practice = kind === 'dummy'; this.world.goal = this.practice ? Infinity : balance.match.goal; this.stats = { tries: 0, hits: 0, heads: 0, blocks: 0 }; this.world.setBrain(this.rival, new SparringPartner(kind)); if (this.practice) { this.rival.spawn(860, -1); this.rival.guard = 0; } this.enter('fight'); this.deps.sfx.play('horn'); this.deps.onHud(); }

  private goal() {
    const H = this.scale.height, W = this.scale.width, me = this.player;
    if (this.state === 'menu') { const units = clamp(view.h < 460 ? 300 : 380, 200, 640), z = H / units; return { x: me.x + (W / z) * (0.5 - (view.w < 760 ? 0.2 : 0.22)), y: -units * 0.5 + (view.h < 460 ? 34 : 62), z }; }
    const units = view.h < CAM.smallHeight ? CAM.viewSmall : CAM.view, z = H / units, half = W / z / 2, foe = this.world.nearestEnemy(me); let lead = 0, up = 0;
    if (foe) { lead = clamp((foe.x - me.x) * CAM.lead, -Math.min(CAM.maxLead, half * 0.5), Math.min(CAM.maxLead, half * 0.5)); up = clamp((foe.y - me.y) * 0.25, -80, 40); }
    const w = this.world.arena.width, m = 150; const x = half * 2 > w + m * 2 ? w / 2 : clamp(me.x + lead, half - m, w - half + m);
    return { x, y: Math.min(0, me.y * 0.72 + up) - units / 2 + CAM.groundRoom, z };
  }
  update(_: number, ms: number) {
    const dt = Math.min(ms / 1000, 0.1), me = this.player, d = this.deps; this.clock += dt;
    if (this.state === 'fight') {
      if (d.touch.active) d.touch.write(me.cmd, me, this.autoAim());
      else { const c = this.cameras.main, z = c.zoom, r = this.scale.height / view.h, wx = this.cx + (d.desktop.mx * r - this.scale.width / 2) / z, wy = this.cy + (d.desktop.my * r - this.scale.height / 2) / z; d.desktop.write(me.cmd, Math.atan2(wy - me.worldY(me.bones.shoulderF.y), wx - me.x)); }
    }
    const run = this.state !== 'pause', alpha = run ? this.loop.advance(dt) : 1, vis = run ? dt : 0;
    const g = this.goal(), k = this.state === 'menu' ? 5 : CAM.stiffness; this.cx = approach(this.cx, g.x, k, dt); this.cy = approach(this.cy, g.y, k * 0.8, dt); this.zoom = approach(this.zoom, g.z, 6, dt); if (Math.abs(this.zoom - g.z) < 0.002) this.zoom = g.z;
    this.shake = Math.max(0, this.shake - dt * 0.03); const cam = this.cameras.main, s = this.shake * 1600; cam.setZoom(this.zoom); const ox = (Math.random() - 0.5) * s, oy = (Math.random() - 0.5) * s; cam.centerOn(this.cx + ox, this.cy + oy);
    const vw = this.scale.width / this.zoom, vh = this.scale.height / this.zoom;
    this.arena.update(this.cx + ox, this.cy + oy, vw, vh, -vh / 2 + CAM.groundRoom, this.clock, vis);
    if (vis) this.fx.ambient(this.cx, vw, this.cy - vh / 2 - 20, this.arena.forgeX, vis); this.fx.update(vis);
    for (const r of this.rigs) r.update(alpha, vis, this.clock);
    this.missiles(alpha); this.trails(); this.preview(); d.onHud();
  }
  private autoAim(): number | null {
    const me = this.player, foe = this.world.nearestEnemy(me); if (!foe) return null; const b = foe.bones, dx = foe.x - me.x, sy = me.worldY(me.bones.shoulderF.y);
    if (me.mode === 'bow') { const v = this.world.arrowSpeed(me, Math.max(0.6, me.drawT)), tt = Math.abs(dx) / v; return solveAngle(dx + foe.vx * tt * 0.6 - Math.sign(dx) * 60, foe.worldY(b.hip.y - 26) - sy, v, balance.arrow.gravity) ?? (dx > 0 ? -0.6 : -Math.PI + 0.6); }
    return Math.abs(dx) < 420 ? Math.atan2(foe.worldY(b.hip.y - 30) - sy, dx) : null;
  }
  private missiles(al: number) {
    this.world.arrows.forEach((a, i) => { const m = this.arrows[i]; m.setVisible(a.active); if (!a.active) return; const wob = a.shake * Math.sin(a.age * 90) * 0.06; m.setPosition(a.px + (a.x - a.px) * al, a.py + (a.y - a.py) * al).setRotation(a.a + wob).setAlpha(a.stuck ? clamp((balance.arrow.stick + balance.arrow.fade - a.age) / balance.arrow.fade, 0, 1) * (a.host && !a.host.alive ? clamp((2.5 - a.host.dead) * 2.5, 0, 1) : 1) : 1); });
    this.world.thrown.forEach((q, i) => { const m = this.thrown[i]; m.setVisible(q.active); if (!q.active) return; if (m.frame.name !== q.def.id) m.setTexture('weapons', q.def.id); m.setPosition(q.px + (q.x - q.px) * al, q.py + (q.y - q.py) * al).setRotation(q.a).setAlpha(q.stuck ? clamp((balance.arrow.stick * 0.6 + balance.arrow.fade - q.age) / balance.arrow.fade, 0, 1) : 1); m.scaleY = (q.dir < 0 ? -1 : 1) / 3; });
  }
  private trails() {
    this.fx.trail(true, [], 0, 0);
    for (const f of this.world.fighters) {
      let p = this.tips.get(f); if (!p) this.tips.set(f, (p = [])); const s = f.swing, on = f.alive && s && s.id !== 'throw' && s.t > 0.3 && s.t < 0.74, b = f.bones;
      if (on) { const c = Math.cos(b.weapon), n = Math.sin(b.weapon), L = f.melee.length; p.push({ x: f.worldX(b.handN.x + c * L * 0.62), y: f.worldY(b.handN.y + n * L * 0.62) }, { x: f.worldX(b.handN.x + c * L), y: f.worldY(b.handN.y + n * L) }); while (p.length > 16) p.shift(); } else if (p.length) p.splice(0, 4);
      if (p.length > 3) this.fx.trail(false, p, 0xfff3d8, 0.34);
    }
    for (const q of this.world.thrown) if (q.active && !q.stuck && q.def.spin) { this.fx.spawn('puff', q.x, q.y, { tint: 0xf0dfb6, life: 0.16, s0: 0.5, s1: 0.2, a: 0.3, depth: 10.5 }); }
  }
  private preview() {
    const me = this.player, on = this.state === 'fight' && this.deps.touch.active && me.alive && me.mode === 'bow' && me.drawT > 0.05;
    if (on) this.world.preview(me, me.drawT, this.dots); this.dotImg.forEach((m, i) => m.setVisible(on && this.dots[i].y < 0).setPosition(this.dots[i].x, this.dots[i].y).setAlpha(0.8 - i * 0.045));
  }
}
