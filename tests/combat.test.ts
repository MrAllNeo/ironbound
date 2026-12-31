import { describe, expect, it } from 'vitest';
import { TEAMS, armors, arenas, armorOf, balance, bows, campaign, faces, melees, modes, slotItems, squad, story, swings, type Arena, type Loadout } from '../src/data';
import { World } from '../src/core/World';
import { FixedLoop } from '../src/core/FixedLoop';
import { Fighter } from '../src/entities/Fighter';
import { damageOf, hitChance } from '../src/combat/resolve';
import { solveAngle } from '../src/combat/ballistics';
import { BotAI } from '../src/ai/BotAI';
import { navOf } from '../src/ai/Nav';
import { createMatch, foesOf, mateGear, rewardFor, type Request } from '../src/game/match';
import { SaveManager, cleanSave, freshSave } from '../src/storage/save';
import tr from '../src/locales/tr.json';
import en from '../src/locales/en.json';

const loadouts: Record<'player' | 'rival', Loadout> = { player: { armor: 'apprentice', melee: 'sword', bow: 'shortbow' }, rival: { armor: 'gambeson', melee: 'sword', bow: 'shortbow' } };

const DT = 1 / balance.sim.hz;
/** Dövüş kuralları düz bir alanda sınanır; bir de alçak kalas var. */
const flat: Arena = { ...arenas[0], id: 'flat', width: 3000, ground: [[0, 0], [3000, 0]], masses: [], platforms: [{ id: 'p', x: 600, w: 300, y: -140, look: 'wood' }] };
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
  it('40+ ekipman var; pahalı olan daha geç açılır', () => {
    expect(armors.length).toBeGreaterThanOrEqual(16); expect(melees.length).toBeGreaterThanOrEqual(14); expect(bows.length).toBeGreaterThanOrEqual(10); 
    expect(armors.length + melees.length + bows.length).toBeGreaterThan(40);
    for (const l of Object.values(slotItems)) for (let i = 1; i < l.length; i++) { expect(l[i].price, l[i].id).toBeGreaterThanOrEqual(l[i - 1].price * 0.6); expect(l[i].tier).toBeGreaterThanOrEqual(l[i - 1].tier); }
  });
  it('kral zırhı en korumalı ama çok yavaş; kara zırh az eksik ama çok hızlı', () => {
    const k = armorOf('king'), b = armorOf('black'); expect(Math.max(...armors.map((a) => a.defense))).toBe(k.defense); expect(k.speed).toBe('verySlow'); expect(k.shield.block).toBe(1); expect(b.speed).toBe('veryFast'); expect(b.defense).toBeGreaterThan(k.defense * 0.88);
    expect(melees.at(-1)!.hit).toBe(100); expect(bows.at(-1)!.hit).toBe(100);
  });
  it('kampanya: 20 bölüm, 3 boss, 10 arena; bütün adlar iki dilde', () => {
    expect(campaign.filter((s) => !s.boss).length).toBe(20); expect(campaign.filter((s) => s.boss).length).toBe(3); expect(new Set(campaign.map((s) => s.arena)).size).toBe(10); expect(arenas.length).toBe(10);
    const need = [...armors, ...melees, ...bows].map((x) => x.id); for (const [k, p] of Object.entries(story)) p.forEach((q, i) => { need.push(`s_${k}_${i}`); for (const c of q.slice(1) as [string, string][]) { expect(faces[c[0]]).toBeTruthy(); armorOf(c[1]); } });
    for (const k of need) { expect((tr as Record<string, string>)[k], k).toBeTruthy(); expect((en as Record<string, string>)[k], k).toBeTruthy(); } expect(Object.keys(tr)).toEqual(Object.keys(en));
    for (const s of campaign) { if (s.story) expect(story[s.story]).toBeTruthy(); for (const f of s.foes) for (const [k, v] of Object.entries(f.gear)) expect(slotItems[k as 'armor'].some((x) => x.id === v), v).toBe(true); }
  });
});
describe('hasar', () => {
  it('kafa > gövde > bacak', () => { for (const k of ['melee', 'ranged'] as const) { const d = (z: 'head' | 'torso' | 'legs') => damageOf(40, k, z, armors[1].defense); expect(d('head')).toBeGreaterThan(d('torso')); expect(d('torso')).toBeGreaterThan(d('legs')); } });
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
  it('ağır zırh daha yavaş koşar', () => {
    const dist = (id: string) => { const { w, a } = duel(1000); a.armor = armorOf(id); a.cmd.move = 1; run(w, 1); return a.x - 1430; };
    expect(dist('apprentice')).toBeGreaterThan(dist('plate') + 90);
  });
  it('platforma çıkılır ve aşağı inilir', () => {
    const { w, a } = duel(900); a.spawn(700, 1); a.cmd.jump = true; run(w, 1.1); expect(a.y).toBe(-140);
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
      const x = (pl.x0 + pl.x1) / 2, w = new World(ar, 5 + pl.i), a = w.add(new Fighter('A', 'red', { ...loadouts.rival, armor: 'plate' }), new BotAI('melee', 0.5)), b = w.add(new Fighter('B', 'blue', loadouts.player)); w.goal = 99;
      const y = t.h(pl, x); b.spawn(x, 1, y); let ok = false; w.bus.on('swing', (e) => { if (e.who === a && Math.abs(a.y - b.y) < 80 && Math.abs(a.x - b.x) < 220) ok = true; }); run(w, 18, () => { b.hp = 100; }); expect(ok, `${ar.id}/${pl.id} (bot ${a.x | 0},${a.y | 0} hedef ${b.x | 0},${b.y | 0})`).toBe(true);
    } }
  });
  it('görmediğine ok atmaz', () => { const w = new World(arenas[0], 4), a = w.add(new Fighter('A', 'red', loadouts.rival), new BotAI('archer', 0.9)), b = w.add(new Fighter('B', 'blue', loadouts.player)); w.goal = 1e9; w.bus.on('shot', (e) => { if (e.who === a) expect(Math.abs(a.x - b.x)).toBeLessThan(balance.ai.visibleRange + 90); }); run(w, 30, () => { b.hp = 100; }); });
});
describe('maçlar', () => {
  const all: Request[] = [...campaign.map((_, index) => ({ kind: 'stage' as const, index })), ...(Object.keys(modes) as (keyof typeof modes)[]).map((id) => ({ kind: 'mode' as const, id })), { kind: 'practice' }, { kind: 'stage', index: 5, round: 1 }, { kind: 'brawl', arena: 'night', teams: [2, 2], goal: 9, skill: 0.5 }];
  it('her bölüm ve mod kurulur, oynanır, sayılar bozulmaz', () => {
    for (const r of all) { const m = createMatch(r, freshSave(), 9); m.world.setBrain(m.player, new BotAI('balanced', 0.6)); run(m.world, 25, () => m.tick(DT)); for (const f of m.world.fighters) expect(Number.isFinite(f.x + f.y + f.hp + f.bones.handN.x + f.bones.head.y), JSON.stringify(r)).toBe(true); }
  }, 60000);
  it('kral ölünce maç kaybedilir', () => { const m = createMatch({ kind: 'mode', id: 'king' }, freshSave(), 2); let won: boolean | null = null; m.world.bus.on('finish', (e) => (won = e.won)); run(m.world, 200, () => m.tick(DT)); expect(won).toBe(false); }, 30000);
  it('sonsuz modda ilk rakip ölünce maç bitmez, dalgalar sürer', () => { const m = createMatch({ kind: 'mode', id: 'paladin' }, freshSave(), 2); m.world.setBrain(m.player, new BotAI('melee', 0.9)); let done = false; m.world.bus.on('finish', () => (done = true)); run(m.world, 60, () => { m.tick(DT); m.player.hp = 100; }); expect(done).toBe(false); expect(m.world.score.blue).toBeGreaterThan(2); });
  it('ilk geçiş tam, tekrar daha az ödül verir', () => { const r = { kind: 'stage' as const, index: 4 }; expect(rewardFor(r, true, 5, 1, 4)).toBeGreaterThan(rewardFor(r, true, 5, 1, 9)); expect(rewardFor(r, false, 2, 0, 4)).toBeGreaterThan(0); });
});
describe('arena ve takımlar', () => {
  it('taş katın altından geçilir, içinden zıplanamaz; yokuş yürünerek çıkılır', () => {
    const w = new World(arenas[0]), a = w.add(new Fighter('A', 'blue', loadouts.player)); a.spawn(1700, 1, 0); a.cmd.move = 1; let top = 0; run(w, 2, () => { a.cmd.jump = true; if (a.x > 1640 && a.x < 2380) top = Math.min(top, a.y); });
    expect(a.x).toBeGreaterThan(2300); expect(top).toBeGreaterThan(-210); run(w, 4); expect(a.y).toBeLessThan(-240);
  });
  it('arena büyük: en az iki ekran geniş, katlar adam boyundan yüksek', () => { for (const a of arenas) { expect(a.width).toBeGreaterThan(balance.camera.view * 16 / 9 * 2); for (const p of a.platforms) for (const q of a.platforms) if (p !== q && p.x < q.x + q.w && q.x < p.x + p.w && Math.abs(p.y - q.y) > 40) expect(Math.abs(p.y - q.y), `${a.id} ${p.id}/${q.id}`).toBeGreaterThan(180); } });
  it('yalnızken takım tek kişidir; yoldaş seçilirse gelir ve rakip bir artar', () => {
    const save = freshSave(); save.cleared = 9; const n = (m: string) => { save.mate = m; const w = createMatch({ kind: 'stage', index: 9 }, save, 3).world; return [w.fighters.filter((f) => f.team === 'blue').length, w.fighters.filter((f) => f.team !== 'blue').length]; };
    expect(n('')[0]).toBe(1); expect(n('mira')[0]).toBe(2); expect(n('mira')[1]).toBe(n('')[1] + 1); expect(foesOf(0, false).length).toBe(1);
    for (const s of squad) for (const c of [s.from, 12, 23]) { const g = mateGear(s.id, c); for (const [k, v] of Object.entries(g)) expect(slotItems[k as 'armor'].find((x) => x.id === v)!.tier).toBeLessThanOrEqual(Math.max(c, 13)); }
  });
  it('dört takım birbirine düşman; hedefe ilk varan kazanır', () => {
    const save = freshSave(); save.cleared = 8; const m = createMatch({ kind: 'brawl', arena: 'tourney', teams: [1, 1, 1], goal: 4, skill: 0.6 }, save, 3); m.world.setBrain(m.player, new BotAI('balanced', 0.6)); expect(m.world.teams).toEqual(TEAMS); let won: boolean | null = null, cross = 0; m.world.bus.on('finish', (e) => (won = e.won)); m.world.bus.on('death', (e) => { expect(e.who.team).not.toBe(e.by.team); if (e.who.team !== 'blue' && e.by.team !== 'blue') cross++; }); run(m.world, 300); expect(won).not.toBe(null); expect(Math.max(...Object.values(m.world.score))).toBeGreaterThanOrEqual(4); expect(cross).toBeGreaterThan(0);
  });
});
describe('kayıt', () => {
  it('dışa aktarılan kayıt aynen geri gelir', () => { const s = new SaveManager(); s.data.gold = 777; s.data.cleared = 6; s.data.mate = 'mira'; const j = s.export(); s.reset(); expect(s.data.gold).not.toBe(777); expect(s.import(j)).toBe(true); expect(s.data.gold).toBe(777); expect(s.data.mate).toBe('mira'); });
  it('bozuk kayıt oyunu bozmaz', () => { expect(cleanSave(null)).toBe(null); expect(cleanSave({ v: 1 })).toBe(null); const d = cleanSave({ v: 3, gold: 'x', cleared: 999, owned: ['yok', 5], gear: { armor: 'yok' }, mate: 'yok' })!; expect(d.gold).toBe(freshSave().gold); expect(d.cleared).toBe(campaign.length); expect(d.gear.armor).toBe('apprentice'); expect(d.owned).toEqual(freshSave().owned); expect(d.mate).toBe(''); });
  it('2. sürüm kaydı açılır: parçalar kalır, kaldırılanların parası döner', () => {
    const d = cleanSave({ v: 2, gold: 1000, cleared: 9, cleared2: 0, owned: { apprentice: 1, mail: 2, sword: 1, hunter: 1 }, stock: { kunai: 10, javelin: 3 }, boosts: [3, 1, 1], team: [{ armor: 'mail', melee: 'sword', bow: 'stick', thrown: 'kunai' }, {}], wardrobe: ['mail'], forge: { sword: 2 }, dyes: { mail: '#3a5f8a' }, brawl: { sizes: [1, 1] } })!;
    expect(d.gear).toEqual({ armor: 'mail', melee: 'sword', bow: 'stick' }); expect(d.owned).toContain('mail'); expect(d.cleared).toBe(9); expect(d.forge).toEqual({ sword: 2 }); expect(d.gold).toBe(1000 + Math.round(67 + 159.9 + 120) + armorOf('mail').price); expect(cleanSave(JSON.parse(JSON.stringify(d)))!.gold).toBe(d.gold);
  });
  it('satın alınan hemen seçilir; altın yetmezse ya da bölüm kapalıysa alınmaz', () => {
    const s = new SaveManager(); s.data.gold = 0; expect(s.buy('melee', 'dagger')).toBe(false); s.data.gold = 1e6; expect(s.buy('melee', 'katana')).toBe(false); expect(s.choose('melee', 'dagger')).toBe(false); expect(s.buy('melee', 'dagger')).toBe(true); expect(s.data.gear.melee).toBe('dagger'); expect(s.choose('melee', 'rusty')).toBe(true); expect(s.data.gear.melee).toBe('rusty'); expect(s.buy('melee', 'dagger')).toBe(false);
    for (let i = 0; i < 9; i++) s.forgeUp('melee', 'rusty'); expect(s.data.forge.rusty).toBe(balance.forge.max); expect(new Fighter('A', 'blue', s.data.gear, { forge: s.data.forge }).edge('melee')).toBeCloseTo(1.25);
  });
});
