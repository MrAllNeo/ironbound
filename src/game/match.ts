import { TEAMS, arenaOf, armors, balance, bows, campaign, melees, modes, squad, type Foe, type Loadout, type ModeId, type Team } from '../data';
import { BotAI } from '../ai/BotAI';
import { World } from '../core/World';
import { Fighter } from '../entities/Fighter';
import type { Save } from '../storage/save';
import { clamp } from '../core/math';

/** Serbest kapışma: teams, her rakip takımın kişi sayısı. */
export interface Brawl { arena: string; teams: number[]; goal: number; skill: number }
/** round 1 = ikinci tur (Demir Kupa). */
export type Request = { kind: 'stage'; index: number; round?: number } | { kind: 'mode'; id: ModeId } | { kind: 'practice' } | ({ kind: 'brawl' } & Brawl);
export interface Match { req: Request; world: World; player: Fighter; rivals: Fighter[]; duel: boolean; tick: (dt: number) => void; music: number; boss: boolean }
const FACES = ['foe0', 'foe1', 'foe2'];

/** Yoldaşın donanımı kendiliğinden gelir: oyuncunun geldiği yerin biraz gerisindeki parçalar. */
export function mateGear(id: string, cleared: number): Loadout {
  const s = squad.find((q) => q.id === id)!, k = squad.indexOf(s), best = <T extends { id: string; tier: number }>(l: T[], own: string, back: number) => { const o = l.find((x) => x.id === own)!, q = l.filter((x) => x.tier <= cleared - 1), pick = q[Math.max(0, q.length - 1 - back)]; return pick && pick.tier > o.tier ? pick.id : own; };
  return { armor: best(armors.slice(0, 14), s.gear.armor, k), melee: best(melees, s.gear.melee, (k + 1) % 3), bow: best(bows, s.gear.bow, k) };
}
/** Bölümde karşına çıkacak rakipler: yalnızsan daha az, yoldaşın varsa bir fazla. */
export const foesOf = (index: number, mate: boolean) => { const s = campaign[index]; return s.foes.slice(0, Math.min(s.foes.length, s.solo + (mate && !s.boss ? 1 : 0))); };
export const goalOf = (index: number, mate: boolean) => campaign[index].goal + (mate && !campaign[index].boss ? 2 : 0);

/** Bölüm, serbest mod ya da alıştırma isteğinden oynanmaya hazır bir maç kurar. */
export function createMatch(req: Request, save: Save, seed = (Date.now() % 1e6) + 1): Match {
  const stage = req.kind === 'stage' ? campaign[req.index] : null, mode = req.kind === 'mode' ? modes[req.id] : null, R2 = balance.forge.round2, two = req.kind === 'stage' && req.round === 1, ease = stage?.ease ?? 1; // ease: bölümün rakiplerine uygulanan can ve vuruş çarpanı
  const arena = arenaOf(stage?.arena ?? mode?.arena ?? (req.kind === 'brawl' ? req.arena : 'smithy')), world = new World(arena, seed, save.set.level), withMate = !!save.mate && !stage?.boss && (!!stage || req.kind === 'brawl' || (req.kind === 'mode' && req.id === 'king'));
  const player = world.add(new Fighter('you', 'blue', save.gear, { face: 'hero', only: mode?.only, lives: mode && req.kind === 'mode' && req.id !== 'king' ? 1 : undefined, forge: save.forge, dye: save.dyes[save.gear.armor] }));
  const rivals: Fighter[] = [], foe = (f: Foe, skill: number, i: number, role = {}) => { const o = new Fighter(f.name ?? 'foe', f.team ?? 'red', f.gear, { face: f.face ?? FACES[i % 3], hp: (f.hp ?? 1) * ease * (two ? (f.hp ? 1.12 : R2.hp) : 1), power: ease * (two ? R2.power : 1), ...role }); rivals.push(o); return world.add(o, new BotAI(f.style, skill)); };
  const mate = (skill: number) => { if (!withMate) return; const s = squad.find((q) => q.id === save.mate)!; world.add(new Fighter(s.id, 'blue', mateGear(s.id, save.cleared), { face: s.id }), new BotAI(s.style, clamp(skill + 0.05, 0.25, 0.85))); };
  let tick: Match['tick'] = () => {};
  if (stage && req.kind === 'stage') {
    const skill = clamp(two ? Math.max(0.42, stage.skill + R2.skill) : stage.skill, 0, 0.9); world.goal = goalOf(req.index, withMate);
    // Demir Kupa'da baştaki rakipler de son bölümlerin donanımıyla gelir.
    const rich = campaign.filter((q, i) => !q.boss && i >= 11 + Math.floor(req.index / 2.2)).flatMap((q) => q.foes), gear = (f: Foe, i: number) => (two && !stage.boss && req.index < 20 ? { ...f, gear: rich[(req.index * 3 + i) % Math.min(rich.length, 9)].gear } : f);
    foesOf(req.index, withMate).forEach((f, i) => foe(gear(f, i), skill, i)); mate(skill);
  } else if (req.kind === 'brawl') {
    // Rakipler senin geldiğin yere göre donanır, takımlar kendi rengini giyer.
    world.goal = req.goal; const pool = campaign.filter((s, i) => !s.boss && i <= Math.max(1, save.cleared) && i >= save.cleared - 5).flatMap((s) => s.foes); mate(req.skill);
    req.teams.forEach((n, t) => { for (let k = 0; k < n; k++) { const f = pool[Math.floor(world.random() * pool.length)]; foe({ gear: f.gear, style: f.style, team: TEAMS[t + 1] as Team }, req.skill, rivals.length); } });
  } else if (mode && req.kind === 'mode') {
    world.goal = Infinity;
    if (req.id === 'king') { const k = new Fighter('king', 'blue', { armor: 'king', melee: 'royal', bow: 'stick' }, { face: 'king', hp: mode.kingHp, lives: 1, only: 'melee' }); world.add(k, new BotAI('king', 0.5)); k.spawn(arena.width / 2, 1, world.terrain.floorUnder(arena.width / 2, -150)); world.king = k; mate(0.5); }
    tick = endless(world, player, mode, (g, sk, i) => { const f = foe({ gear: g, style: mode.style }, sk, i, { lives: 1, only: mode.foeOnly, hp: mode.foeHp, block: mode.foeBlock }); world.enter(f); });
  } else { world.goal = Infinity; foe({ gear: { armor: 'gambeson', melee: 'sword', bow: 'shortbow' }, style: 'dummy' }, 0, 0); rivals[0].spawn(player.x + 420, -1, 0); }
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
  if (req.kind === 'practice') return 0; if (req.kind === 'brawl') return Math.round(each * 0.7 + (won ? 30 + req.goal * 9 * req.teams.length * (0.6 + req.skill) : 0)); if (req.kind === 'mode') return Math.round(kills * E.modeKill * (1 + kills / 30)) + heads * E.headBonus;
  const s = campaign[req.index], base = s.reward * (req.round ? balance.forge.round2.reward : 1) * (req.index >= cleared ? 1 : E.replayShare); return Math.round((won ? base : base * E.loseShare * Math.min(1, kills / s.goal)) + each);
}
