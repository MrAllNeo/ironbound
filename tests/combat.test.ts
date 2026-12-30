import { describe, expect, it } from 'vitest';
import { armors, arenas, balance, bows, loadouts, melees, swings, throwns, armorOf } from '../src/data';
import { World } from '../src/core/World';
import { FixedLoop } from '../src/core/FixedLoop';
import { Fighter } from '../src/entities/Fighter';
import { damageOf, hitChance } from '../src/combat/resolve';
import { solveAngle } from '../src/combat/ballistics';
import { SparringPartner } from '../src/ai/SparringPartner';

const DT = 1 / balance.sim.hz;
function duel(gap = 100, seed = 3, brain?: string) {
  const w = new World(arenas[0], seed);
  const a = w.add(new Fighter('A', 'blue', { ...loadouts.player }));
  const b = w.add(new Fighter('B', 'red', { ...loadouts.rival }), brain ? new SparringPartner(brain) : undefined);
  // Platformsuz düz bir alan
  a.spawn(1430, 1); b.spawn(1430 + gap, -1); a.guard = b.guard = 0;
  a.cmd.face = 1; b.cmd.face = -1; b.cmd.aim = Math.PI;
  return { w, a, b };
}
const run = (w: World, s: number, f?: (t: number) => void) => { for (let t = 0; t < s; t += DT) { f?.(t); w.step(DT); } };
const always = (v: number) => () => v;

describe('veri', () => {
  it('her silahın bütün hareketleri tanımlı', () => { for (const m of melees) for (const s of [...m.combo, m.low, m.air]) expect(swings[s], s).toBeTruthy(); });
  it('zırh ağırlaştıkça hız düşer, savunma ve kalkan artar', () => {
    for (let i = 1; i < armors.length; i++) {
      expect(armors[i].defense).toBeGreaterThan(armors[i - 1].defense);
      expect(armors[i].shield.block).toBeGreaterThan(armors[i - 1].shield.block);
      expect(balance.speed[armors[i].speed]).toBeLessThan(balance.speed[armors[i - 1].speed]);
    }
  });
});
describe('hasar', () => {
  it('kafa > gövde > bacak', () => { for (const k of ['melee', 'ranged', 'thrown'] as const) { const d = (z: 'head' | 'torso' | 'legs') => damageOf(40, k, z, armors[1]); expect(d('head')).toBeGreaterThan(d('torso')); expect(d('torso')).toBeGreaterThan(d('legs')); } });
  it('zayıf yay plakayı kafadan tek atamaz, çırağı atar', () => {
    expect(damageOf(bows[0].damage, 'ranged', 'head', armorOf('apprentice'))).toBeGreaterThanOrEqual(100);
    expect(damageOf(bows[0].damage, 'ranged', 'head', armorOf('plate'))).toBeLessThan(100);
  });
  it('100 isabet asla ıskalamaz', () => { for (const a of armors) expect(hitChance(100, a)).toBe(1); });
});
describe('savaş', () => {
  it('kılıç yalnız menzildeyken değer', () => {
    for (const [gap, hits] of [[95, true], [260, false]] as const) {
      const { w, a, b } = duel(gap); w.random = always(0.0); b.armor = { ...b.armor, shield: { ...b.armor.shield, block: 0 } };
      a.cmd.attackHit = true; run(w, 0.6);
      expect(b.hp < 100).toBe(hits);
    }
  });
  it('her yakın silahın her hareketi önündeki rakibe ulaşır', () => {
    for (const m of melees) for (const id of [...m.combo, m.low]) {
      const { w, a, b } = duel(92); w.random = always(0); a.melee = { ...m, combo: [id], low: id }; b.armor = { ...b.armor, shield: { ...b.armor.shield, block: 0 } };
      a.cmd.crouch = id === m.low; run(w, 0.2); a.cmd.attackHit = true; run(w, 0.8);
      expect(b.hp, `${m.id} ${id}`).toBeLessThan(100);
    }
  });
  it('yukarı nişan alınan kılıç kafaya, düz vuruş gövdeye iner', () => {
    const go = (aim: number) => { const { w, a, b } = duel(96); w.random = always(0); b.armor = { ...b.armor, shield: { ...b.armor.shield, block: 0 } }; const z: string[] = []; w.bus.on('hit', (e) => z.push(e.zone)); a.cmd.aim = aim; run(w, 0.3); a.cmd.attackHit = true; run(w, 0.6); return z[0]; };
    expect(go(-0.7)).toBe('head'); expect(go(0)).toBe('torso');
  });
  it('kalkan önden bloklar, arkadan bloklamaz', () => {
    const go = (face: number) => { const { w, a, b } = duel(230); w.random = always(0.01); b.cmd.face = face; let bl = 0; w.bus.on('block', () => bl++); a.mode = 'bow'; a.bowT = 1; run(w, 0.3); a.cmd.attack = true; a.cmd.aim = 0.02; run(w, 0.8); a.cmd.attack = false; run(w, 0.6); return { bl, hp: b.hp }; };
    expect(go(-1)).toEqual({ bl: 1, hp: 100 });
    const back = go(1); expect(back.bl).toBe(0); expect(back.hp).toBeLessThan(100);
  });
  it('kalkanın üstünden kafaya giden ok kritik vurur', () => {
    const { w, a, b } = duel(300); w.random = always(0.01); const zones: string[] = []; w.bus.on('hit', (e) => zones.push(e.zone));
    a.mode = 'bow'; a.bowT = 1; run(w, 0.3);
    a.cmd.attack = true; a.cmd.aim = solveAngle(b.x - a.x - 60, b.bones.head.y - a.bones.shoulderF.y, w.arrowSpeed(a, 1), balance.arrow.gravity)!; run(w, 0.9); a.cmd.attack = false; run(w, 0.6);
    expect(zones).toEqual(['head']);
  });
  it('eğilince baş hizasındaki ok üstten geçer', () => {
    const { w, a, b } = duel(300); w.random = always(0.01); let n = 0; w.bus.on('hit', () => n++); w.bus.on('block', () => n++);
    a.mode = 'bow'; a.bowT = 1; b.cmd.crouch = true; const y = b.bones.head.y; run(w, 0.4);
    a.cmd.attack = true; a.cmd.aim = solveAngle(b.x - a.x - 60, y - a.bones.shoulderF.y, w.arrowSpeed(a, 1), balance.arrow.gravity)!; run(w, 0.9); a.cmd.attack = false; run(w, 0.6);
    expect(n).toBe(0);
  });
  it('bumerang geri döner ve cephane eksilmez', () => {
    const { w, a } = duel(900); a.thrown = throwns.find((t) => t.kind === 'return')!; a.cmd.throw = true;
    run(w, 0.4); expect(a.ammo.boomerang).toBe(1); run(w, 2.6); expect(a.ammo.boomerang).toBe(2);
  });
  it('yay elindeyken fırlatma yapılamaz', () => { const { w, a } = duel(500); a.mode = 'bow'; a.cmd.throw = true; run(w, 0.8); expect(w.thrown.every((t) => !t.active)).toBe(true); });
  it('ağır zırh daha yavaş koşar', () => {
    const dist = (id: string) => { const { w, a } = duel(1000); a.armor = armorOf(id); a.cmd.move = 1; run(w, 1); return a.x - 1430; };
    expect(dist('apprentice')).toBeGreaterThan(dist('plate') + 90);
  });
  it('platforma çıkılır ve aşağı inilir', () => {
    const { w, a } = duel(900); a.spawn(700, 1); a.cmd.jump = true; run(w, 0.9); expect(a.y).toBe(-140);
    a.cmd.crouch = true; a.cmd.jump = true; run(w, 0.8); expect(a.y).toBe(0);
  });
  it('ölen düşer, sonra yeniden doğar', () => {
    const { w, a, b } = duel(92); w.random = always(0); b.hp = 1; b.armor = { ...b.armor, shield: { ...b.armor.shield, block: 0 } }; a.cmd.attackHit = true;
    run(w, 2); expect(b.alive).toBe(false); expect(a.score).toBe(1);
    const n = b.bones; for (const p of [n.head, n.hip, n.kneeN, n.handF]) { expect(p.y).toBeGreaterThan(-75); expect(p.y).toBeLessThan(1); expect(Math.abs(p.x)).toBeLessThan(260); }
    run(w, 1.5); expect(b.alive).toBe(true); expect(b.hp).toBe(100);
  });
  it('60 ve 144 Hz ekranda aynı yere varılır', () => {
    const go = (hz: number) => { const { w, a } = duel(900); const l = new FixedLoop(DT, 0.1, (dt) => w.step(dt)); a.cmd.move = 1; for (let i = 0; i < hz; i++) l.advance(1 / hz); return a.x; };
    expect(Math.abs(go(60) - go(144))).toBeLessThan(4);
  });
  it('antrenman rakipleri dövüşür ve sayılar bozulmaz', () => {
    for (const k of ['sword', 'archer']) {
      const { w, a, b } = duel(700, 11, k); let ev = 0; w.bus.on('hit', () => ev++); w.bus.on('block', () => ev++); w.goal = 99;
      run(w, 40); expect(ev, k).toBeGreaterThan(5); expect(Number.isFinite(a.x + b.x + b.bones.handN.x)).toBe(true);
    }
  });
});
