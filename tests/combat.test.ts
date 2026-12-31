import { describe, expect, it } from 'vitest';
import { TEAMS, arenaOf, armors, arenas, armorOf, balance, bows, campaign, faces, melees, modes, slotItems, squad, story, swings, throwns, type Arena, type Loadout } from '../src/data';
import { World } from '../src/core/World';
import { FixedLoop } from '../src/core/FixedLoop';
import { Fighter } from '../src/entities/Fighter';
import { damageOf, hitChance } from '../src/combat/resolve';
import { solveAngle } from '../src/combat/ballistics';
import { BotAI } from '../src/ai/BotAI';
import { BossAI } from '../src/ai/BotAI';
import { navOf } from '../src/ai/Nav';
import { createMatch, rewardFor, type Request } from '../src/game/match';
import { SaveManager, cleanSave, freshSave } from '../src/storage/save';
import tr from '../src/locales/tr.json';
import en from '../src/locales/en.json';

const loadouts: Record<'player' | 'rival', Loadout> = { player: { armor: 'apprentice', melee: 'sword', bow: 'shortbow', thrown: 'boomerang' }, rival: { armor: 'gambeson', melee: 'sword', bow: 'shortbow', thrown: 'kunai' } };

const DT = 1 / balance.sim.hz;
/** Dövüş kuralları düz bir alanda sınanır; bir de alçak kalas var. */
const flat: Arena = { ...arenas[0], id: 'flat', width: 3000, ground: [[0, 0], [3000, 0]], masses: [], platforms: [{ id: 'p', x: 600, w: 300, y: -140, look: 'wood' }], hazards: [] };
function duel(gap = 100, seed = 3) {
  const w = new World(flat, seed);
  const a = w.add(new Fighter('A', 'blue', { ...loadouts.player }));
  const b = w.add(new Fighter('B', 'red', { ...loadouts.rival }));
  // Platformsuz düz bir alan
  a.spawn(1430, 1); b.spawn(1430 + gap, -1); a.guard = b.guard = 0;
  a.cmd.face = 1; b.cmd.face = -1; b.cmd.aim = Math.PI;
  return { w, a, b };
}
const run = (w: World, s: number, f?: (t: number) => void) => { for (let t = 0; t < s; t += DT) { f?.(t); w.step(DT); } };
const always = (v: number) => () => v;

describe('veri', () => {
  it('her silahın bütün hareketleri tanımlı', () => { for (const m of melees) for (const s of [...m.combo, m.low, m.air]) expect(swings[s], s).toBeTruthy(); });
  it('50+ ekipman var; pahalı olan daha geç açılır', () => {
    expect(armors.length).toBeGreaterThanOrEqual(16); expect(melees.length).toBeGreaterThanOrEqual(14); expect(bows.length).toBeGreaterThanOrEqual(10); expect(throwns.length).toBeGreaterThanOrEqual(8);
    expect(armors.length + melees.length + bows.length + throwns.length).toBeGreaterThan(50);
    for (const l of Object.values(slotItems)) for (let i = 1; i < l.length; i++) { expect(l[i].price, l[i].id).toBeGreaterThanOrEqual(l[i - 1].price * 0.6); expect(l[i].tier).toBeGreaterThanOrEqual(l[i - 1].tier); }
  });
  it('kral zırhı en korumalı ama çok yavaş; kara zırh az eksik ama çok hızlı', () => {
    const k = armorOf('king'), b = armorOf('black'); expect(Math.max(...armors.map((a) => a.defense))).toBe(k.defense); expect(k.speed).toBe('verySlow'); expect(k.shield.block).toBe(1); expect(b.speed).toBe('veryFast'); expect(b.defense).toBeGreaterThan(k.defense * 0.88);
    expect(melees.at(-1)!.hit).toBe(100); expect(bows.at(-1)!.hit).toBe(100);
  });
  it('kampanya: 20 bölüm, 3 boss, 10 arena; bütün adlar iki dilde', () => {
    expect(campaign.filter((s) => !s.boss).length).toBe(20); expect(campaign.filter((s) => s.boss).length).toBe(3); expect(new Set(campaign.map((s) => s.arena)).size).toBe(10); expect(arenas.length).toBe(10);
    const need = [...armors, ...melees, ...bows, ...throwns].map((x) => x.id); for (const [k, p] of Object.entries(story)) p.forEach((q, i) => { need.push(`s_${k}_${i}`); for (const c of q.slice(1) as [string, string][]) { expect(faces[c[0]]).toBeTruthy(); armorOf(c[1]); } });
    for (const k of need) { expect((tr as Record<string, string>)[k], k).toBeTruthy(); expect((en as Record<string, string>)[k], k).toBeTruthy(); } expect(Object.keys(tr)).toEqual(Object.keys(en));
    for (const s of campaign) { if (s.story) expect(story[s.story]).toBeTruthy(); for (const f of s.foes) for (const [k, v] of Object.entries(f.gear)) expect(slotItems[k as 'armor'].some((x) => x.id === v), v).toBe(true); }
  });
});
describe('hasar', () => {
  it('kafa > gövde > bacak', () => { for (const k of ['melee', 'ranged', 'thrown'] as const) { const d = (z: 'head' | 'torso' | 'legs') => damageOf(40, k, z, armors[1].defense); expect(d('head')).toBeGreaterThan(d('torso')); expect(d('torso')).toBeGreaterThan(d('legs')); } });
  it('zayıf yay plakayı kafadan tek atamaz, çırağı atar', () => {
    expect(damageOf(34, 'ranged', 'head', armorOf('apprentice').defense)).toBeGreaterThanOrEqual(100);
    expect(damageOf(34, 'ranged', 'head', armorOf('plate').defense)).toBeLessThan(100);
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
  it('güçlendirme 10 saniye sürer ve bir kez harcanır', () => {
    const { w } = duel(900); const p = w.add(new Fighter('P', 'blue', loadouts.player, { kits: [1, 0, 1] })); const d = p.defense; p.cmd.boost = 1; run(w, 0.1); expect(p.defense).toBeGreaterThan(d * 1.5); expect(p.role.kits).toEqual([0, 0, 1]); run(w, 10); expect(p.defense).toBe(d); p.cmd.boost = 1; run(w, 0.1); expect(p.defense).toBe(d);
  });
  it('yalnız oyuncu maç ortasında zırh değiştirir', () => { const { w, a } = duel(900); const p = w.add(new Fighter('P', 'blue', loadouts.player, { wardrobe: ['apprentice', 'plate'] })); p.cmd.armor = 1; a.cmd.armor = 1; run(w, 0.1); expect(p.armor.id).toBe('plate'); expect(p.speed).toBe(balance.speed.slow); expect(a.armor.id).toBe('apprentice'); });
  it('satın alınan fırlatma stoku biter, geri tutulan bumerang eksilmez', () => { const { w } = duel(900); const pool = { kunai: 1, boomerang: 2 }, p = w.add(new Fighter('P', 'blue', { ...loadouts.player, thrown: 'kunai' }, { pool })); p.cmd.throw = true; run(w, 0.8); p.cmd.throw = true; run(w, 0.8); expect(pool.kunai).toBe(0); expect(w.thrown.filter((t) => t.active && t.def.id === 'kunai').length).toBeLessThanOrEqual(1); });
});
describe('yapay zekâ', () => {
  it('yol haritasında her katın gidişi ve dönüşü var (bütün hızlar)', () => {
    for (const a of arenas) for (const sp of Object.values(balance.speed)) {
      const w = new World(a), n = navOf(a, w.terrain, sp), g = n.near(a.width / 2, 0, w.terrain.ground)!;
      for (const s of w.terrain.list) { const l = n.nodes.filter((q) => q.s === s); expect(l.length, `${a.id}/${s.id}`).toBeGreaterThan(0); for (const q of l) { expect(n.reachable(g, q), `${a.id}/${s.id} çıkış ${sp}`).toBe(true); expect(n.reachable(q, g), `${a.id}/${s.id} dönüş ${sp}`).toBe(true); } }
    }
  });
  it('her kata çıkıp hedefine ulaşır', () => {
    for (const ar of arenas) { const t = new World(ar).terrain; for (const pl of t.list) {
      const x = (pl.x0 + pl.x1) / 2, w = new World(ar, 5 + pl.i), a = w.add(new Fighter('A', 'red', { ...loadouts.rival, armor: 'plate' }), new BotAI('melee', 0.5)), b = w.add(new Fighter('B', 'blue', loadouts.player)); w.goal = 99; w.rot.length = 0; w.hazards.length = 0;
      const y = t.h(pl, x); b.spawn(x, 1, y); let ok = false; w.bus.on('swing', (e) => { if (e.who === a && Math.abs(a.y - b.y) < 80 && Math.abs(a.x - b.x) < 220) ok = true; }); run(w, 18, () => { b.hp = 100; }); expect(ok, `${ar.id}/${pl.id} (bot ${a.x | 0},${a.y | 0} hedef ${b.x | 0},${b.y | 0})`).toBe(true);
    } }
  });
  it('görmediğine ok atmaz', () => { const w = new World(arenas[0], 4), a = w.add(new Fighter('A', 'red', loadouts.rival), new BotAI('archer', 0.9)), b = w.add(new Fighter('B', 'blue', loadouts.player)); w.goal = 1e9; w.bus.on('shot', (e) => { if (e.who === a) expect(Math.abs(a.x - b.x)).toBeLessThan(balance.ai.visibleRange + 90); }); run(w, 30, () => { b.hp = 100; }); });
});
describe('maçlar', () => {
  const all: Request[] = [...campaign.map((_, index) => ({ kind: 'stage' as const, index })), ...(Object.keys(modes) as (keyof typeof modes)[]).map((id) => ({ kind: 'mode' as const, id })), { kind: 'practice' }, { kind: 'stage', index: 5, round: 1 }, { kind: 'brawl', arena: 'night', sizes: [2, 2, 2, 2], goal: 9, skill: 0.5 }];
  it('her bölüm ve mod kurulur, oynanır, sayılar bozulmaz', () => {
    for (const r of all) { const m = createMatch(r, freshSave(), 9); m.world.setBrain(m.player, new BotAI('balanced', 0.6)); run(m.world, 25, () => m.tick(DT)); for (const f of m.world.fighters) expect(Number.isFinite(f.x + f.y + f.hp + f.bones.handN.x + f.bones.head.y), JSON.stringify(r)).toBe(true); }
  }, 60000);
  it('kral ölünce maç kaybedilir', () => { const m = createMatch({ kind: 'mode', id: 'king' }, freshSave(), 2); let won: boolean | null = null; m.world.bus.on('finish', (e) => (won = e.won)); run(m.world, 200, () => m.tick(DT)); expect(won).toBe(false); }, 30000);
  it('sonsuz modda ilk rakip ölünce maç bitmez, dalgalar sürer', () => { const m = createMatch({ kind: 'mode', id: 'paladin' }, freshSave(), 2); m.world.setBrain(m.player, new BotAI('melee', 0.9)); let done = false; m.world.bus.on('finish', () => (done = true)); run(m.world, 60, () => { m.tick(DT); m.player.hp = 100; }); expect(done).toBe(false); expect(m.world.score.blue).toBeGreaterThan(3); });
  it('ilk geçiş tam, tekrar daha az ödül verir', () => { const r = { kind: 'stage' as const, index: 4 }; expect(rewardFor(r, true, 5, 1, 4)).toBeGreaterThan(rewardFor(r, true, 5, 1, 9)); expect(rewardFor(r, false, 2, 0, 4)).toBeGreaterThan(0); });
});
describe('2.0 kuralları', () => {
  const open = (f: Fighter) => { f.armor = { ...f.armor, shield: { ...f.armor.shield, block: 0 } }; };
  it('taş katın altından geçilir, içinden zıplanamaz; yokuş yürünerek çıkılır', () => {
    const w = new World(arenas[0]), a = w.add(new Fighter('A', 'blue', loadouts.player)); a.spawn(1000, 1, 0); a.cmd.move = 1; let top = 0; run(w, 1.6, () => { a.cmd.jump = true; if (a.x > 960 && a.x < 1400) top = Math.min(top, a.y); });
    expect(a.x).toBeGreaterThan(1400); expect(top).toBeGreaterThan(-60); run(w, 3); expect(a.y).toBeLessThan(-140);
  });
  it('hançer arkadan, karşı hamle bloktan sonra daha çok yakar; kesik kanatır', () => {
    const hit = (id: string, back: boolean, rip = false) => { const { w, a, b } = duel(80); w.random = always(0); open(b); a.melee = { ...melees.find((m) => m.id === id)!, combo: ['thrust'] }; if (back) b.cmd.face = 1; run(w, 0.2); if (rip) a.riposteT = 1; a.cmd.attackHit = true; run(w, 0.5); return { hp: b.hp, bleed: b.bleedT }; };
    expect(hit('dagger', true).hp).toBeLessThan(hit('dagger', false).hp - 5); expect(hit('sword', false, true).hp).toBeLessThan(hit('sword', false).hp - 5); expect(hit('falchion', false).bleed).toBeGreaterThan(0);
  });
  it('balta kalkanı açar', () => { const { w, a, b } = duel(84); w.random = always(0.01); a.melee = { ...melees.find((m) => m.id === 'axe')!, combo: ['thrust'] }; let br = 0; w.bus.on('shieldbreak', () => br++); a.cmd.attackHit = true; run(w, 0.7); expect(br).toBe(1); expect(b.shieldUp).toBe(false); });
  it('ipi vurulan ağırlık altındaki rakibe düşer, sonra yerine gelir', () => {
    const ar: Arena = { ...flat, hazards: [{ t: 'drop', look: 'sack', x: 1500, y: -340, from: -500 }] }, w = new World(ar), a = w.add(new Fighter('A', 'blue', loadouts.player)), b = w.add(new Fighter('B', 'red', loadouts.rival)); a.spawn(1300, 1, 0); b.spawn(1500, -1, 0); a.guard = b.guard = 0;
    w.hazards[0].trigger(w, a); run(w, 1.2); expect(b.hp).toBeLessThan(70); expect(a.hp).toBe(100); expect(w.hazards[0].state).toBe('gone'); run(w, 17); expect(w.hazards[0].state).toBe('ready');
  });
  it('çürük kalas çöker ve onarılır; boyada kayılır', () => {
    const ar: Arena = { ...flat, platforms: [{ id: 'q', x: 1000, w: 300, y: -150, look: 'wood', rot: true }] }, w = new World(ar), a = w.add(new Fighter('A', 'blue', loadouts.player)); a.spawn(1150, 1, -150); run(w, 2.6); expect(a.y).toBe(0); run(w, 9); expect(w.terrain.list.every((q) => !q.off)).toBe(true);
    const slide = (wet: boolean) => { const { w: q, a: f } = duel(900); if (wet) q.addZone('slip', 1500, 0, 900, 9, null, 0); f.cmd.move = 1; run(q, 0.8); f.cmd.move = 0; const x = f.x; run(q, 0.6); return f.x - x; }; expect(slide(true)).toBeGreaterThan(slide(false) * 2.5);
  });
  it('boss: canı azaldıkça yeni hareketler açılır; duvara çarpan koşu sersemletir', () => {
    for (const st of campaign.filter((q) => q.boss)) { const f = st.foes[0]; expect(f.moves!.length).toBeGreaterThanOrEqual(3); const w = new World(arenaOf(st.arena), 7), p = w.add(new Fighter('P', 'blue', { armor: 'plate', melee: 'longsword', bow: 'yew', thrown: 'kunai' }), new BotAI('balanced', 0.7)), b = w.add(new Fighter('B', 'red', f.gear), new BossAI(st.skill, f.moves!)), seen = new Set<string>(); w.goal = 1e9; w.bus.on('omen', (e) => seen.add(e.id)); run(w, 90, (t) => { p.hp = 100; b.hp = t < 25 ? 95 : t < 50 ? 55 : 25; }); expect([...seen].sort(), st.arena).toEqual(f.moves!.map((m) => m.id).sort()); }
    const { w, a } = duel(1200); a.spawn(2700, 1, 0); w.special(a, 'charge'); run(w, 1.2); expect(a.stun).toBeGreaterThan(0.2);
  });
  it('dört takım birbirine düşman; hedefe ilk varan kazanır', () => {
    const save = freshSave(); save.cleared = 8; const m = createMatch({ kind: 'brawl', arena: 'tourney', sizes: [1, 2, 2, 1], goal: 4, skill: 0.6 }, save, 3); m.world.setBrain(m.player, new BotAI('balanced', 0.6)); expect(m.world.teams).toEqual(TEAMS); let won: boolean | null = null, cross = 0; m.world.bus.on('finish', (e) => (won = e.won)); m.world.bus.on('death', (e) => { expect(e.who.team).not.toBe(e.by.team); if (e.who.team !== 'blue' && e.by.team !== 'blue') cross++; }); run(m.world, 240); expect(won).not.toBe(null); expect(Math.max(...Object.values(m.world.score))).toBeGreaterThanOrEqual(4); expect(cross).toBeGreaterThan(0);
  });
  it('dövülen parça güçlenir, boya zırhta kalır, eski kayıt bozulmadan açılır', () => {
    const s = new SaveManager(); s.data.gold = 1e5; expect(s.forgeUp('melee', 'rusty')).toBe(true); for (let i = 0; i < 9; i++) s.forgeUp('melee', 'rusty'); expect(s.data.forge.rusty).toBe(balance.forge.max); expect(s.forgeCost('melee', 'rusty')).toBe(null); expect(s.forgeUp('melee', 'royal')).toBe(false); expect(s.dye('apprentice', '#3a5f8a')).toBe(true);
    const f = new Fighter('A', 'blue', s.data.team[0], { forge: s.data.forge }); expect(f.edge('melee')).toBeCloseTo(1.25); const d = cleanSave(JSON.parse(s.export()))!; expect(d.forge).toEqual(s.data.forge); expect(d.dyes).toEqual({ apprentice: '#3a5f8a' });
    const { forge, dyes, cleared2, brawl, ...old } = freshSave(); void forge; void dyes; void cleared2; void brawl; const back = cleanSave({ ...old, gold: 4321, cleared: 9 })!; expect(back.gold).toBe(4321); expect(back.cleared).toBe(9); expect(back.forge).toEqual({}); expect(back.brawl.sizes.length).toBeGreaterThan(1);
  });
});
describe('kayıt', () => {
  it('dışa aktarılan kayıt aynen geri gelir', () => { const s = new SaveManager(); s.data.gold = 777; s.data.cleared = 6; s.data.stock.shuriken = 8; const j = s.export(); s.reset(); expect(s.data.gold).not.toBe(777); expect(s.import(j)).toBe(true); expect(s.data.gold).toBe(777); expect(s.data.stock.shuriken).toBe(8); });
  it('bozuk kayıt oyunu bozmaz', () => { expect(cleanSave(null)).toBe(null); expect(cleanSave({ v: 1 })).toBe(null); const d = cleanSave({ v: 2, gold: 'x', cleared: 999, owned: { yok: 5 }, team: [{ armor: 'yok' }], boosts: [NaN], wardrobe: ['yok'] })!; expect(d.gold).toBe(freshSave().gold); expect(d.cleared).toBe(campaign.length); expect(d.team[0].armor).toBe('apprentice'); expect(d.wardrobe).toEqual(['apprentice']); expect(d.owned.yok).toBeUndefined(); });
  it('altın yetmezse ya da bölüm kapalıysa alınmaz; bir parça iki kişiye takılmaz', () => {
    const s = new SaveManager(); s.data.gold = 0; expect(s.buy('melee', 'dagger')).toBe(false); s.data.gold = 1e6; expect(s.buy('melee', 'katana')).toBe(false); s.data.cleared = 23; expect(s.buy('armor', 'king')).toBe(true); expect(s.equip(0, 'armor', 'king')).toBe(true); expect(s.data.wardrobe).toContain('king'); expect(s.equip(1, 'armor', 'king')).toBe(false); s.buy('armor', 'king'); expect(s.equip(1, 'armor', 'king')).toBe(true);
  });
  it('yoldaşlar sırayla katılır', () => { for (const q of squad) expect(campaign[q.from].allies).toBeGreaterThan(0); });
});
