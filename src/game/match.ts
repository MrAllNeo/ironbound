import { TEAMS, arenaOf, balance, campaign, modes, squad, type Foe, type Loadout, type ModeId, type Team } from '../data';
import { BossAI, BotAI } from '../ai/BotAI';
import { World } from '../core/World';
import { Fighter } from '../entities/Fighter';
import type { Save } from '../storage/save';
import { clamp } from '../core/math';

/** round 1 = ikinci tur (Demir Kupa). Serbest kapışmada sizes: her takımın kişi sayısı, ilki oyuncunun takımı. */
export interface Brawl { arena: string; sizes: number[]; goal: number; skill: number }
export type Request = { kind: 'stage'; index: number; round?: number } | { kind: 'mode'; id: ModeId } | { kind: 'practice' } | ({ kind: 'brawl' } & Brawl);
export interface Match { req: Request; world: World; player: Fighter; rivals: Fighter[]; duel: boolean; tick: (dt: number) => void; music: number; boss: boolean }
const FACES = ['foe0', 'foe1', 'foe2'];

/** Bölüm, serbest mod ya da alıştırma isteğinden oynanmaya hazır bir maç kurar. */
export function createMatch(req: Request, save: Save, seed = (Date.now() % 1e6) + 1): Match {
  const stage = req.kind === 'stage' ? campaign[req.index] : null, mode = req.kind === 'mode' ? modes[req.id] : null, R2 = balance.forge.round2, two = req.kind === 'stage' && req.round === 1;
  const arena = arenaOf(stage?.arena ?? mode?.arena ?? (req.kind === 'brawl' ? req.arena : 'smithy')), world = new World(arena, seed, save.set.level);
  const crew = (i: number) => ({ forge: save.forge, dye: save.dyes[save.team[i].armor] });
  const player = world.add(new Fighter('you', 'blue', save.team[0], { face: 'hero', only: mode?.only, lives: mode && req.kind === 'mode' && req.id !== 'king' ? 1 : undefined, pool: save.stock, wardrobe: save.wardrobe, kits: save.boosts, dyes: save.dyes, ...crew(0) }));
  const rivals: Fighter[] = [], foe = (f: Foe, skill: number, i: number, role = {}) => { const o = new Fighter(f.name ?? 'foe', f.team ?? 'red', f.gear, { face: f.face ?? FACES[i % 3], hp: (f.hp ?? 1) * (two ? (f.moves ? 1.12 : R2.hp) : 1), power: two ? R2.power : 1, ...role }); rivals.push(o); return world.add(o, f.moves ? new BossAI(skill, f.moves) : new BotAI(f.style, skill)); };
  const mates = (n: number, skill: number) => squad.slice(0, n).forEach((s, i) => { world.add(new Fighter(s.id, 'blue', save.team[i + 1], { face: s.id, ...crew(i + 1) }), new BotAI(s.style, clamp(skill + 0.08, 0.2, 0.9))); });
  let tick: Match['tick'] = () => {};
  if (stage && req.kind === 'stage') {
    const skill = clamp(two ? Math.max(0.42, stage.skill + R2.skill) : stage.skill, 0, 0.9); world.goal = stage.goal; // Demir Kupa'da baştaki rakipler de son bölümlerin donanımıyla gelir.
    const rich = campaign.filter((q, i) => !q.boss && i >= 11 + Math.floor(req.index / 2.2)).flatMap((q) => q.foes); const gear = (f: Foe, i: number) => (two && !stage.boss && req.index < 20 ? { ...f, gear: rich[(req.index * 3 + i) % Math.min(rich.length, 9)].gear } : f);
    stage.foes.forEach((f, i) => foe(gear(f, i), skill, i)); mates(stage.allies, skill);
  } else if (req.kind === 'brawl') {
    // Rakipler senin geldiğin yere göre donanır, takımlar kendi rengini giyer.
    world.goal = req.goal; const pool = campaign.filter((s, i) => !s.boss && i <= Math.max(1, save.cleared) && i >= save.cleared - 5).flatMap((s) => s.foes); mates(req.sizes[0] - 1, req.skill);
    req.sizes.slice(1).forEach((n, t) => { for (let k = 0; k < n; k++) { const f = pool[Math.floor(world.random() * pool.length)]; foe({ ...f, team: TEAMS[t + 1] as Team }, req.skill, rivals.length); } });
  } else if (mode && req.kind === 'mode') {
    world.goal = Infinity;
    if (req.id === 'king') { const k = new Fighter('king', 'blue', { armor: 'king', melee: 'royal', bow: 'stick', thrown: 'kunai' }, { face: 'king', hp: mode.kingHp, lives: 1, only: 'melee' }); world.add(k, new BotAI('king', 0.5)); k.spawn(arena.width / 2, 1, world.terrain.floorUnder(arena.width / 2, -90)); world.king = k; }
    tick = endless(world, player, mode, (g, sk, i) => { const f = foe({ gear: g, style: mode.style }, sk, i, { lives: 1, only: mode.foeOnly, hp: mode.foeHp, block: mode.foeBlock }); world.enter(f); });
  } else { world.goal = Infinity; foe({ gear: { armor: 'gambeson', melee: 'sword', bow: 'shortbow', thrown: 'kunai' }, style: 'dummy' }, 0, 0); rivals[0].spawn(900, -1, 0); }
  return { req, world, player, rivals, duel: rivals.length === 1 && world.fighters.length === 2, tick, music: stage?.boss ? 6 : arena.theme.music, boss: !!stage?.boss };
}

/** Sonsuz dalgalar: öldürdükçe aynı anda gelen rakip sayısı ve donanımları artar. */
function endless(w: World, player: Fighter, m: (typeof modes)[ModeId], add: (g: Loadout, skill: number, i: number) => void): Match['tick'] {
  let next = 0.6, made = 0, wave = 0;
  const tiers = campaign.filter((s) => !s.boss).map((s) => ({ foes: s.foes, skill: s.skill }));
  w.bus.on('death', (e) => { if (e.by === player && e.who.team === 'red') player.hp = Math.min(player.maxHp, player.hp + m.heal); });
  return (dt) => {
    w.sweep(); next -= dt; if (w.over || next > 0) return;
    const kills = w.score.blue, want = Math.min(m.max, 1 + Math.floor(kills / m.every)), alive = w.fighters.filter((f) => f.team === 'red' && f.alive).length;
    const n = 1 + Math.floor(kills / m.every); if (n !== wave) { wave = n; w.bus.emit('wave', { n }); }
    if (alive < want) { const t = tiers[clamp(Math.floor(kills / 3.4), 0, tiers.length - 1)], f = t.foes[made % t.foes.length]; add(f.gear, clamp(t.skill + 0.05, 0.05, 0.9), made++); next = 0.9; }
  };
}
/** Maç sonu altın. İlk geçişte tam ödül, tekrarında pay; kaybedince teselli. */
export function rewardFor(req: Request, won: boolean, kills: number, heads: number, cleared: number): number {
  const E = balance.economy, each = kills * E.perKill + heads * E.headBonus;
  if (req.kind === 'practice') return 0; if (req.kind === 'brawl') return Math.round(each * 0.7 + (won ? 30 + req.goal * 9 * (req.sizes.length - 1) * (0.6 + req.skill) : 0)); if (req.kind === 'mode') return Math.round(kills * E.modeKill * (1 + kills / 30)) + heads * E.headBonus;
  const s = campaign[req.index], base = s.reward * (req.round ? balance.forge.round2.reward : 1) * (req.index >= cleared ? 1 : E.replayShare); return Math.round((won ? base : base * E.loseShare * Math.min(1, kills / s.goal)) + each);
}
