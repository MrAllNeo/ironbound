import Phaser from 'phaser';
import { arenaOf, balance, type Arena, type Loadout } from '../data';
import { World } from '../core/World';
import { FixedLoop } from '../core/FixedLoop';
import { approach, clamp, type Vec } from '../core/math';
import { Fighter } from '../entities/Fighter';
import { RigRenderer, weaponAtlas } from '../entities/RigRenderer';
import { solveAngle } from '../combat/ballistics';
import type { DesktopInput } from '../input/DesktopInput';
import type { TouchInput } from '../input/TouchInput';
import type { Sfx } from '../audio/Sfx';
import type { Match } from '../game/match';
import type { Settings } from '../storage/save';
import { ArenaView, sceneryAtlas } from './ArenaView';
import { HazardView, hazardAtlas } from './HazardView';
import { YARD_TOP } from './art/arenaArt';
import { Effects } from './Effects';
import { t } from '../ui/i18n';
import { view } from '../ui/viewport';
import { clearPresses } from '../input/Command';

export type State = 'menu' | 'fight' | 'pause' | 'end';
export interface Stats { tries: number; hits: number; heads: number; blocks: number }
export interface Deps { desktop: DesktopInput; touch: TouchInput; sfx: Sfx; set: () => Settings; onReady: () => void; onFinish: (won: boolean, s: Stats) => void; onHud: () => void; onEmpty: () => void; onWave: (n: number) => void }
const CAM = balance.camera, FEEL = balance.feel, QUALITY = [0.6, 0.8, 1], BITS = [70, 130, 220];
const hard = (f: Fighter) => ['mail', 'plate'].includes(f.armor.look.base);
const TELE = { blue: 0xa9d4ff, red: 0xffb9a0, gold: 0xffe0a0, green: 0xbfe6a8 }, AURA = { armorUp: 0x9fd0ff, hitUp: 0xffe08a, damageUp: 0xff9a78 };

export class BattleScene extends Phaser.Scene {
  world!: World; player!: Fighter; match: Match | null = null; state: State = 'menu'; stats: Stats = { tries: 0, hits: 0, heads: 0, blocks: 0 };
  private loop!: FixedLoop; private arena: ArenaView | null = null; private fx!: Effects; private rigs = new Map<Fighter, RigRenderer>(); private arrows: Phaser.GameObjects.Image[] = []; private thrown: Phaser.GameObjects.Image[] = [];
  private cx = 430; private cy = 0; private zoom = 1; private shake = 0; private clock = 0; private dots = Array.from({ length: 16 }, () => ({ x: 0, y: 0 })); private dotImg: Phaser.GameObjects.Image[] = [];
  private tips = new Map<Fighter, Vec[]>(); private auraT = 0; private level = -1; private focus = 0; private slow = 0; private traps: HazardView | null = null;
  constructor(private deps: Deps, private hero: Loadout, private dyes: Record<string, string> = {}) { super('battle'); }

  create() {
    weaponAtlas(this); sceneryAtlas(this); hazardAtlas(this); this.level = this.deps.set().quality; this.fx = new Effects(this, BITS[this.level]);
    this.loop = new FixedLoop(1 / balance.sim.hz, balance.sim.maxFrame, (dt) => { this.world.step(dt); if (this.state === 'fight') this.match?.tick(dt); });
    this.arrows = Array.from({ length: 48 }, () => this.add.image(0, 0, 'weapons', 'arrow').setScale(1 / 3).setVisible(false).setDepth(11));
    this.thrown = Array.from({ length: 24 }, () => this.add.image(0, 0, 'weapons', 'kunai').setScale(1 / 3).setVisible(false).setDepth(11));
    this.dotImg = this.dots.map((_, i) => this.add.image(0, 0, 'scenery', 'puff').setScale(0.2 - i * 0.006).setTint(0xfff6dd).setVisible(false).setDepth(13));
    this.showMenu(this.hero, 'hero', this.dyes); this.snap(); this.deps.onReady();
  }
  private setArena(a: Arena) {
    const q = this.deps.set().quality; if (this.arena?.arena === a && this.level === q) return;
    if (this.level !== q) { this.level = q; this.fx.resize(this, BITS[q]); }
    this.arena?.destroy(); this.arena = new ArenaView(this, a, QUALITY[q]);
  }
  private setWorld(w: World, player: Fighter) {
    for (const r of this.rigs.values()) r.destroy(); this.rigs.clear(); this.tips.clear(); this.world = w; this.player = player; this.traps?.destroy(); this.traps = new HazardView(this, w, this.fx, QUALITY[this.deps.set().quality]); this.loop.reset(); this.fx.clear(); this.bind(w); this.sync();
  }
  /** Menü arkasında duran savaşçı: hangi yoldaşa bakılıyorsa o. */
  showMenu(g: Loadout, face: string, dyes: Record<string, string> = {}) {
    this.state = 'menu'; this.match = null; this.input_(false); this.setArena(arenaOf('smithy')); const w = new World(arenaOf('smithy'), 1), f = new Fighter('you', 'blue', g, { face, dyes }); w.add(f); f.spawn(196, 1, -432); f.cmd.face = 1; /* iskelenin en üst katı: arkası açık gökyüzü */ this.setWorld(w, f); for (const r of this.rigs.values()) r.setTagVisible(false);
  }
  /** Seçili ekipmanı satın almadan üstünde gösterir. */
  preview(g: Loadout, slot?: string) { const f = this.player; f.equip(g); if (slot && slot !== 'melee' && slot !== 'armor' ? f.mode !== (slot === 'bow' ? 'bow' : 'melee') : slot && f.mode === 'bow') f.cmd.swap = true; f.cmd.attack = slot === 'bow'; f.cmd.aim = -0.12; }
  pose(slot: string) { const f = this.player; f.cmd.attack = false; if (slot === 'melee') f.cmd.attackHit = true; if (slot === 'thrown') { f.refill(); f.cmd.throw = true; } }
  start(m: Match) { this.setArena(m.world.arena); this.match = m; this.stats = { tries: 0, hits: 0, heads: 0, blocks: 0 }; this.setWorld(m.world, m.player); this.fx.showNumbers = this.deps.set().numbers; this.enter('fight'); this.snap(); this.deps.sfx.play('horn'); }
  enter(s: State) { this.state = s; this.input_(s === 'fight'); }
  private input_(on: boolean) { this.deps.desktop.enabled = this.deps.touch.enabled = on; this.deps.desktop.release(); this.deps.touch.release(); if (this.player) { clearPresses(this.player.cmd); this.player.cmd.move = 0; this.player.cmd.attack = this.player.cmd.crouch = false; } }
  private snap() { const g = this.goal(); this.cx = g.x; this.cy = g.y; this.zoom = g.z; }
  /** Dalgalarda gelen giden savaşçıların çizimlerini eşitler. */
  private sync() {
    for (const f of this.world.fighters) if (!this.rigs.has(f)) this.rigs.set(f, new RigRenderer(this, f));
    for (const [f, r] of this.rigs) if (f.gone || !this.world.fighters.includes(f)) { r.destroy(); this.rigs.delete(f); this.tips.delete(f); }
  }
  /** Motorun olaylarını görüntü, ses ve titreşime çevirir. */
  private bind({ bus }: World) {
    const fx = this.fx, me = () => this.player, at = (x: number) => (x - this.cx) / 700, live = () => this.state !== 'menu';
    const sfx = (id: string, x: number, k = 1) => { const far = Math.abs(x - this.cx); if (live() && far < 1300) this.deps.sfx.play(id, at(x), k * clamp(1.25 - far / 1100, 0.25, 1)); };
    const buzz = (ms: number) => { if (this.deps.touch.active && this.deps.set().haptic) try { navigator.vibrate?.(ms); } catch { /* desteklenmiyor */ } };
    bus.on('hit', (e) => {
      const crit = e.zone === 'head', mine = e.from === me() || e.target === me(); fx.impact(e.x, e.y, e.dir, e.heavy); this.rigs.get(e.target)?.hitFlash(); if (hard(e.target)) fx.sparks(e.x, e.y, -e.dir, 5, true);
      sfx(crit ? 'head' : hard(e.target) ? 'hitMetal' : 'hitCloth', e.x); if (mine) this.kick(e.heavy ? FEEL.shake.heavy : FEEL.shake.light);
      if (mine || crit) fx.note(crit ? `${t('HEAD')} ${e.damage}` : String(e.damage), e.x, e.y - 40, crit ? '#ffcf5e' : e.target === me() ? '#ff9c86' : '#fff4dc', crit);
      if (e.from === me()) { this.stats.hits++; if (crit) { this.stats.heads++; buzz(26); } } else if (e.target === me()) buzz(16);
      if (this.arena) this.arena.excite = Math.min(1, this.arena.excite + (crit ? 0.7 : 0.25));
    });
    bus.on('block', (e) => { const metal = !['round'].includes(e.target.armor.shield.kind); fx.sparks(e.x, e.y, -e.dir, metal ? 12 : 9, metal); sfx(metal ? 'clang' : 'knock', e.x); if (e.target === me() || e.from === me()) { this.kick(FEEL.shake.block); fx.note(t('BLOCK'), e.x, e.y - 50, '#cfe0ee', false); } if (e.target === me()) { this.stats.blocks++; buzz(12); } });
    bus.on('miss', (e) => { fx.note(t('MISS'), e.x, e.y - 40, '#d9d2c0', false); sfx('miss', e.x); });
    bus.on('swing', (e) => { sfx(e.heavy ? 'heavySwing' : 'swing', e.who.x); if (e.who === me()) this.stats.tries++; }); bus.on('draw', (e) => sfx('draw', e.who.x, e.time / 0.5)); bus.on('shot', (e) => { sfx('shot', e.who.x, e.power); if (e.who === me()) this.stats.tries++; });
    bus.on('throw', (e) => { sfx('throw', e.who.x); if (e.who === me()) this.stats.tries++; }); bus.on('thud', (e) => { sfx('thud', e.x); fx.dust(e.x, e.y, 3, 0.6); }); bus.on('caught', (e) => sfx('caught', e.who.x)); bus.on('empty', (e) => { if (e.who === me() && live()) { sfx('empty', e.who.x); this.deps.onEmpty(); } });
    bus.on('swap', (e) => sfx('swap', e.who.x)); bus.on('armor', (e) => { sfx('armor', e.who.x); fx.dust(e.who.x, e.who.y, 5, 0.8); fx.sparks(e.who.x, e.who.y - 110, 1, 6, true); }); bus.on('boost', (e) => { sfx('boost', e.who.x); fx.teleport(e.who.x, e.who.y, AURA[e.id as 'hitUp'], true); });
    bus.on('step', (e) => { sfx('step', e.who.x, e.who === me() ? 1 : 0.5); if (Math.random() < 0.6) fx.dust(e.who.x - e.who.dir * 12, e.who.y, 1, 0.5); }); bus.on('jump', (e) => { fx.dust(e.who.x, e.who.y, 4, 0.7); sfx('step', e.who.x, 2); }); bus.on('land', (e) => { fx.dust(e.who.x, e.who.y, e.speed > 700 ? 7 : 3, 0.9); sfx('land', e.who.x, clamp(e.speed / 900, 0.3, 1)); });
    bus.on('death', (e) => { sfx('fall', e.who.x); if (this.arena) this.arena.excite = 1; if (this.arena?.arena.theme.crowd) this.deps.sfx.play('cheer'); if (e.who === me()) buzz(60); });
    bus.on('vanish', (e) => { fx.teleport(e.who.worldX(e.who.bones.hip.x), e.who.y, TELE[e.who.team], true); sfx('vanish', e.who.x); }); bus.on('spawn', (e) => { fx.teleport(e.who.x, e.who.y, TELE[e.who.team], false); sfx('teleport', e.who.x); });
    bus.on('wave', (e) => this.deps.onWave(e.n));
    // Düzenekler, çöken kalaslar, silah huyları ve boss hareketleri
    const near = (x: number) => clamp(1.2 - Math.abs(x - this.cx) / 800, 0, 1), note = (k: string, f: Fighter, col: string, big = false) => fx.note(t(k), f.x, f.y - 236, col, big), ours = (f: Fighter) => f === me() || this.world.nearestEnemy(me()) === f;
    bus.on('trap', (e) => {
      const d = e.h.def; if (e.what === 'back') return; if (e.what === 'start') { sfx(d.t === 'vat' ? 'splash' : d.t === 'brazier' ? 'fire' : 'snap', d.x); if (d.t === 'vat') fx.burst(d.x, d.y - 20, 0xffffff, 14); return; }
      sfx(d.look === 'ice' ? 'shatter' : d.look === 'sack' ? 'fall' : 'crash', d.x); this.kick(0.009 * near(d.x)); fx.dust(d.x, e.h.y + 40, 12, 2); fx.debris(d.x, e.h.y + 20, d.look === 'ice' ? 0xcfe6f0 : d.look === 'sack' ? 0xd9c08a : 0x7d6a52, 12); if (d.fire) sfx('fire', d.x);
    });
    bus.on('smash', (e) => { sfx(e.look === 'dye' ? 'splash' : e.look === 'snow' ? 'land' : 'crash', e.x, 0.7); if (e.look === 'dye') fx.burst(e.x, e.y - 8, 0xc98ac0, 12); else fx.debris(e.x, e.y, e.look === 'snow' ? 0xf2f7f8 : 0x7d6a52, 9); });
    bus.on('plank', (e) => { const p = this.world.arena.platforms.find((q) => q.id === e.id)!, x = p.x + p.w / 2; if (e.what === 'back') return; sfx(e.what === 'crack' ? 'crack' : 'crash', x); if (e.what === 'crack') fx.dust(x, p.y + 16, 5, 0.8); else fx.debris(x, p.y + 10, 0x7d6a52, 14, p.w * 0.7); });
    bus.on('quake', (e) => { sfx('quake', e.x); this.kick(0.004 + (e.r / 250) * 0.007 * near(e.x)); fx.shock(e.x, e.y, e.r); });
    bus.on('shieldbreak', (e) => { sfx('crack', e.who.x); if (ours(e.who)) note('SHIELD', e.who, '#ffb27a'); }); bus.on('riposte', (e) => { sfx('boost', e.who.x, 0.5); if (e.who === me()) note('RIPOSTE', e.who, '#cfe6ff'); }); bus.on('backstab', (e) => { if (e.who === me()) note('BACK', e.who, '#ffcf5e'); });
    bus.on('omen', (e) => { sfx('omen', e.who.x); fx.spawn('burst', e.who.x, e.who.y - 150, { tint: 0xffd0a0, life: 0.32, s0: 0.6, s1: 2.6, a: 0.8 }); note('m_' + e.id, e.who, '#ffb27a', true); });
    bus.on('rage', (e) => { sfx('roar', e.who.x); this.kick(0.006); fx.shock(e.who.x, e.who.y, 160); note('RAGE', e.who, '#ff8a6a', true); });
    bus.on('finish', (e) => { this.slow = 0.9; this.time.delayedCall(balance.match.finishDelay * 1000, () => { if (this.state === 'fight' && this.match?.world.bus === bus) { this.enter('end'); this.deps.sfx.play(e.won ? 'win' : 'lose'); this.deps.onFinish(e.won, this.stats); } }); });
  }
  private kick(v: number) { this.shake = Math.max(this.shake, v); }
  /** Menüde karakterin ekrandaki yeri: 0 = solda, 1 = daha ortada. */
  setFocus(v: number) { this.focus = v; }

  private goal() {
    const H = this.scale.height, W = this.scale.width, me = this.player;
    if (this.state === 'menu') { const units = view.h < 460 ? 300 : 380, z = H / units; return { x: me.x + (W / z) * (0.5 - (view.w < 760 ? 0.2 : 0.22) - this.focus * 0.06), y: me.y - units * 0.5 + (view.h < 460 ? 34 : 62), z }; }
    const units = view.h < CAM.smallHeight ? CAM.viewSmall : CAM.view, z = H / units, half = W / z / 2, foe = this.world.nearestEnemy(me); let lead = 0, up = 0;
    if (foe) { lead = clamp((foe.x - me.x) * CAM.lead, -Math.min(CAM.maxLead, half * 0.5), Math.min(CAM.maxLead, half * 0.5)); up = clamp((foe.y - me.y) * 0.3, -130, 90); }
    const w = this.world.arena.width, m = 150, x = half * 2 > w + m * 2 ? w / 2 : clamp(me.x + lead, half - m, w - half + m);
    return { x, y: Math.max(YARD_TOP + 10 + units / 2, Math.min(0, me.y * 0.86 + up) - units / 2 + CAM.groundRoom), z };
  }
  update(_: number, ms: number) {
    let dt = Math.min(ms / 1000, 0.1); const me = this.player, d = this.deps; this.clock += dt;
    if (this.slow > 0) { this.slow -= dt; dt *= 0.35; } // son vuruş bir an yavaşlar
    if (this.state === 'fight') {
      if (d.touch.active) d.touch.write(me.cmd, me, this.autoAim());
      else { const c = this.cameras.main, z = c.zoom, r = this.scale.height / view.h, wx = this.cx + (d.desktop.mx * r - this.scale.width / 2) / z, wy = this.cy + (d.desktop.my * r - this.scale.height / 2) / z; d.desktop.write(me.cmd, Math.atan2(wy - me.worldY(me.bones.shoulderF.y), wx - me.x)); }
    }
    const run = this.state !== 'pause', alpha = run ? this.loop.advance(dt) : 1, vis = run ? dt : 0; this.sync();
    const g = this.goal(), k = this.state === 'menu' ? 5 : CAM.stiffness; this.cx = approach(this.cx, g.x, k, dt); this.cy = approach(this.cy, g.y, k * 0.8, dt); this.zoom = approach(this.zoom, g.z, 6, dt); if (Math.abs(this.zoom - g.z) < 0.002) this.zoom = g.z;
    this.shake = Math.max(0, this.shake - dt * 0.03); const cam = this.cameras.main, s = this.shake * 1600; cam.setZoom(this.zoom); const X = this.cx + (Math.random() - 0.5) * s, Y = this.cy + (Math.random() - 0.5) * s; cam.centerOn(X, Y);
    const vw = this.scale.width / this.zoom, vh = this.scale.height / this.zoom, T = this.world.arena.theme;
    this.arena?.update(X, Y, vw, vh, -vh / 2 + CAM.groundRoom, this.clock, vis);
    if (vis) this.fx.weather(T.weather, this.cx, vw, this.cy, vh, vis); this.fx.update(vis);
    this.auraT -= vis; const glow = this.auraT <= 0; if (glow) this.auraT = 0.07;
    for (const [f, r] of this.rigs) { r.update(alpha, vis, this.clock); if (glow && f.alive) for (const b of ['armorUp', 'hitUp', 'damageUp'] as const) if (f.boost[b] > 0) this.fx.aura(f.x, f.y, AURA[b]); }
    this.traps?.update(vis); this.ailments(vis); this.missiles(alpha); this.trails(); this.preview_(); d.onHud();
  }
  private autoAim(): number | null {
    const me = this.player; let foe = this.world.nearestEnemy(me); if (!foe) return null; const see = (o: Fighter) => (this.world.terrain.sees(me.x, me.y - 120, o.x, o.y - 110) ? 0 : 420);
    if (see(foe)) { let bd = 1e9; for (const o of this.world.enemiesOf(me)) { const q = Math.hypot(o.x - me.x, o.y - me.y) + see(o); if (q < bd) { bd = q; foe = o; } } }
    // Nişan yardımı: koşulan yöndeki en yakın rakip öncelikli.
    if (me.cmd.move) { let bd = 1e9; for (const o of this.world.enemiesOf(me)) { const dx = o.x - me.x, q = Math.hypot(dx, o.y - me.y) + (Math.sign(dx) === Math.sign(me.cmd.move) ? 0 : 500) + see(o); if (q < bd) { bd = q; foe = o; } } }
    const b = foe.bones, dx = foe.x - me.x, sy = me.worldY(me.bones.shoulderF.y);
    if (me.mode === 'bow') { const v = this.world.arrowSpeed(me, Math.max(0.6, me.drawT)), tt = Math.abs(dx) / v; return solveAngle(dx + foe.vx * tt * 0.6 - Math.sign(dx) * 60, foe.worldY(b.hip.y - 26) - sy, v, balance.arrow.gravity) ?? (dx > 0 ? -0.6 : -Math.PI + 0.6); }
    return Math.abs(dx) < 420 ? Math.atan2(foe.worldY(b.hip.y - 30) - sy, dx) : null;
  }
  /** Kanama, açılan kalkan, sersemleme: savaşçının üstünde küçük işaretler. */
  private ailT = 0;
  private ailments(dt: number) {
    this.ailT -= dt; if (this.ailT > 0) return; this.ailT = 0.1;
    for (const f of this.world.fighters) { if (!f.alive) continue; if (f.bleedT > 0) this.fx.spawn('chip', f.x + (Math.random() - 0.5) * 20, f.y - 90 - Math.random() * 30, { tint: 0xa8302a, vy: 40, g: 700, life: 0.5, s0: 0.9, s1: 0.3, a: 0.95, aim: true, floor: f.floorY }); if (f.stun > 0.35) this.fx.spawn('chip', f.x + Math.cos(this.clock * 9) * 22, f.y - 200 + Math.sin(this.clock * 9) * 6, { tint: 0xffe08a, life: 0.3, s0: 1, s1: 0.4, a: 1, depth: 14 }); if (f.riposteT > 0) this.fx.aura(f.x + f.dir * 20, f.y, 0xcfe6ff); }
  }
  private missiles(al: number) {
    const keep = this.deps.set().arrows;
    this.world.arrows.forEach((a, i) => { const m = this.arrows[i], on = a.active && (keep || !a.stuck); m.setVisible(on); if (!on) return; const wob = a.shake * Math.sin(a.age * 90) * 0.06; m.setPosition(a.px + (a.x - a.px) * al, a.py + (a.y - a.py) * al).setRotation(a.a + wob).setAlpha(a.stuck ? clamp((balance.arrow.stick + balance.arrow.fade - a.age) / balance.arrow.fade, 0, 1) * (a.host && !a.host.alive ? clamp((a.host.fadeAt - a.host.dead) * 3, 0, 1) : 1) : 1); });
    this.world.thrown.forEach((q, i) => { const m = this.thrown[i], on = q.active && (keep || !q.stuck); m.setVisible(on); if (!on) return; if (m.frame.name !== q.def.id) m.setTexture('weapons', q.def.id); m.setPosition(q.px + (q.x - q.px) * al, q.py + (q.y - q.py) * al).setRotation(q.a).setAlpha(q.stuck ? clamp((balance.arrow.stick * 0.6 + balance.arrow.fade - q.age) / balance.arrow.fade, 0, 1) : 1); m.scaleY = (q.dir < 0 ? -1 : 1) / 3; if (!q.stuck && q.def.spin && keep) this.fx.spawn('puff', q.x, q.y, { tint: 0xf0dfb6, life: 0.16, s0: 0.5, s1: 0.2, a: 0.3, depth: 10.5 }); });
  }
  private trails() {
    this.fx.trail(true, [], 0, 0);
    for (const f of this.world.fighters) {
      let p = this.tips.get(f); if (!p) this.tips.set(f, (p = [])); const s = f.swing, on = f.alive && s && s.id !== 'throw' && (s.move === 'spin' ? s.t > 0.24 && s.t < 0.86 : s.t > 0.3 && s.t < 0.74), b = f.bones;
      if (on) { const c = Math.cos(b.weapon), n = Math.sin(b.weapon), L = f.melee.length; p.push({ x: f.worldX(b.handN.x + c * L * 0.62), y: f.worldY(b.handN.y + n * L * 0.62) }, { x: f.worldX(b.handN.x + c * L), y: f.worldY(b.handN.y + n * L) }); while (p.length > 16) p.shift(); } else if (p.length) p.splice(0, 4);
      if (p.length > 3) this.fx.trail(false, p, f.boost.damageUp > 0 || f.swing?.move ? 0xffb090 : f.riposteT > 0 ? 0xcfe6ff : 0xfff3d8, 0.34);
    }
  }
  private preview_() {
    const me = this.player, on = this.state === 'fight' && this.deps.touch.active && me.alive && me.mode === 'bow' && me.drawT > 0.05;
    if (on) this.world.preview(me, me.drawT, this.dots); this.dotImg.forEach((m, i) => m.setVisible(on && this.dots[i].y < 9e4).setPosition(this.dots[i].x, this.dots[i].y).setAlpha(0.8 - i * 0.045));
  }
}
