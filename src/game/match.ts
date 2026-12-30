import { arenaOf, balance, campaign, modes, squad, type Foe, type Loadout, type ModeId } from '../data';
import { BotAI } from '../ai/BotAI';
import { World } from '../core/World';
import { Fighter } from '../entities/Fighter';
import type { Save } from '../storage/save';
import { clamp } from '../core/math';

export type Request = { kind: 'stage'; index: number } | { kind: 'mode'; id: ModeId } | { kind: 'practice' };
export interface Match { req: Request; world: World; player: Fighter; rivals: Fighter[]; duel: boolean; tick: (dt: number) => void; music: number; boss: boolean }
const FACES = ['foe0', 'foe1', 'foe2'];

/** Bölüm, serbest mod ya da alıştırma isteğinden oynanmaya hazır bir maç kurar. */
export function createMatch(req: Request, save: Save, seed = (Date.now() % 1e6) + 1): Match {
  const stage = req.kind === 'stage' ? campaign[req.index] : null, mode = req.kind === 'mode' ? modes[req.id] : null;
  const arena = arenaOf(stage?.arena ?? mode?.arena ?? 'smithy'), world = new World(arena, seed, save.set.level);
  const player = world.add(new Fighter('you', 'blue', save.team[0], { face: 'hero', only: mode?.only, lives: mode && req.kind === 'mode' && req.id !== 'king' ? 1 : undefined, pool: save.stock, wardrobe: save.wardrobe, kits: save.boosts }));
  const rivals: Fighter[] = [], foe = (f: Foe, skill: number, i: number, role = {}) => { const o = new Fighter(f.name ?? 'foe', 'red', f.gear, { face: f.face ?? FACES[i % 3], hp: f.hp, ...role }); rivals.push(o); return world.add(o, new BotAI(f.style, skill)); };
  let tick: Match['tick'] = () => {};
  if (stage && req.kind === 'stage') {
    world.goal = stage.goal; stage.foes.forEach((f, i) => foe(f, stage.skill, i));
    squad.slice(0, stage.allies).forEach((s, i) => { world.add(new Fighter(s.id, 'blue', save.team[i + 1], { face: s.id }), new BotAI(s.style, clamp(stage.skill + 0.08, 0.2, 0.9))); });
  } else if (mode && req.kind === 'mode') {
    world.goal = Infinity;
    if (req.id === 'king') { const k = new Fighter('king', 'blue', { armor: 'king', melee: 'royal', bow: 'stick', thrown: 'kunai' }, { face: 'king', hp: mode.kingHp, lives: 1, only: 'melee' }); world.add(k, new BotAI('king', 0.5)); k.spawn(arena.width / 2, 1); world.king = k; }
    tick = endless(world, player, mode, (g, sk, i) => { const f = foe({ gear: g, style: mode.style }, sk, i, { lives: 1, only: mode.foeOnly, hp: mode.foeHp, block: mode.foeBlock }); world.enter(f); });
  } else { world.goal = Infinity; foe({ gear: { armor: 'gambeson', melee: 'sword', bow: 'shortbow', thrown: 'kunai' }, style: 'dummy' }, 0, 0); rivals[0].spawn(900, -1); }
  return { req, world, player, rivals, duel: rivals.length === 1, tick, music: stage?.boss ? 6 : arena.theme.music, boss: !!stage?.boss };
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
  if (req.kind === 'practice') return 0; if (req.kind === 'mode') return Math.round(kills * E.modeKill * (1 + kills / 30)) + heads * E.headBonus;
  const s = campaign[req.index], base = s.reward * (req.index >= cleared ? 1 : E.replayShare); return Math.round((won ? base : base * E.loseShare * Math.min(1, kills / s.goal)) + each);
}
