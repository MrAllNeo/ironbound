/** Oyundaki bütün sayılar JSON'dan gelir. Bu dosya onları tiplendirir ve id ile buldurur. */
import balanceJson from './balance.json';
import itemsJson from './items.json';
import arenasJson from './arenas.json';
import motionsJson from './motions.json';
import facesJson from './faces.json';
import campaignJson from './campaign.json';
import modesJson from './modes.json';
import type { Style } from '../ai/BotAI';
import type { Face, Look } from '../render/art/fighterArt';

export type Zone = 'head' | 'torso' | 'legs';
export type SpeedClass = keyof typeof balanceJson.speed;
export type ShieldKind = 'buckler' | 'round' | 'kite' | 'heater' | 'tower';
export type Team = 'blue' | 'red' | 'gold' | 'green';
export const TEAMS: Team[] = ['blue', 'red', 'gold', 'green'];

export interface Shield { kind: ShieldKind; h: number; w: number; block: number; pattern: string }
export interface MeleeArt { t: string; metal: string; gold?: string; w?: number; guard?: string; curve?: number; beard?: number; leaf?: number; wings?: number; disc?: number }
export interface BowArt { t: string; wood: string; wrap: string }
interface Goods { price: number; tier: number }
export interface Armor extends Goods { id: string; look: Look; defense: number; speed: SpeedClass; evasion: number; poise: number; shield: Shield }
export interface Melee extends Goods { id: string; art: MeleeArt; damage: number; hit: number; length: number; blade: number; time: number; knock: number; heavy: boolean; guard: string; combo: string[]; low: string; air: string }
export interface Bow extends Goods { id: string; art: BowArt; damage: number; hit: number; speed: number; draw: number; rest: number; size: number }
export interface Loadout { armor: string; melee: string; bow: string }
export type Slot = keyof Loadout;

export interface Guard { hx: number; hy: number; wa: number; sx: number; sy: number }
export interface Key { t: number; hx?: number; hy?: number; wa?: number; sx?: number; sy?: number; lean?: number }
/** more: aynı hareketin sonraki vuruşları. slow: silahın hızına çarpan. */
export interface Swing { hit: number[]; more?: number[][]; step: number; wrap?: number; slow?: number; keys: Key[] }

export interface Platform { id: string; x: number; w: number; y: number; y2?: number; look: string }
export interface Mass { id: string; look: string; top: number[][]; under: number[][] }
export interface Theme { sky: string[]; haze: string; far: string; mid: string; wall: string; crowd: boolean; ground: string; bound: string; front: string; weather: string; music: number; moon?: number; grade?: [string, number]; props: (string | number)[][] }
export interface Arena { id: string; theme: Theme; width: number; top: number; ground: number[][]; masses: Mass[]; ice?: [number, number]; spawns: Record<Team, [number, number]>; platforms: Platform[]; /** Çizim, büyütülmemiş planı kullanır. */ plan?: Arena }

export const balance = balanceJson;
export const armors = itemsJson.armors as Armor[];
export const melees = itemsJson.melee as Melee[];
export const bows = itemsJson.bows as Bow[];
/** Arenalar küçük ölçekte planlanır, dünyada bu kadar büyür: adam küçük, arena büyük kalır. */
export const SCALE = 1.7;
const grow = (l: number[][]) => l.map((p) => p.map((v) => v * SCALE));
export const arenas = (arenasJson as unknown as Arena[]).map((a): Arena => ({
  ...a, plan: a, width: a.width * SCALE, top: a.top * SCALE, ground: grow(a.ground), masses: a.masses.map((m) => ({ ...m, top: grow(m.top), under: grow(m.under) })),
  platforms: a.platforms.map((p) => ({ ...p, x: p.x * SCALE, w: p.w * SCALE, y: p.y * SCALE, ...(p.y2 === undefined ? {} : { y2: p.y2 * SCALE }) })),
  spawns: Object.fromEntries(Object.entries(a.spawns).map(([k, v]) => [k, [v[0] * SCALE, v[1] * SCALE]])) as Arena['spawns'],
}));
export const guards = motionsJson.guards as Record<string, Guard>;
export const swings = motionsJson.swings as Record<string, Swing>;
export const faces = facesJson as Record<string, Face>;
export const startKit = itemsJson.start as { gold: number; hero: Loadout };

function find<T extends { id: string }>(list: T[], id: string, what: string): T {
  const it = list.find((x) => x.id === id);
  if (!it) throw new Error(`${what} bulunamadı: ${id}`);
  return it;
}
export const armorOf = (id: string) => find(armors, id, 'Zırh');
export const meleeOf = (id: string) => find(melees, id, 'Yakın silah');
export const bowOf = (id: string) => find(bows, id, 'Yay');
export const slotItems: Record<Slot, (Goods & { id: string })[]> = { armor: armors, melee: melees, bow: bows };

export interface Foe { gear: Loadout; style: Style; name?: string; face?: string; hp?: number; team?: Team }
export interface Stage { arena: string; goal: number; skill: number; /** Yalnız dövüşürken gelen rakip sayısı; yoldaşla bir fazlası gelir. */ solo: number; ease?: number; reward: number; foes: Foe[]; boss?: boolean; story?: string }
export interface Recruit { id: string; from: number; style: Style; gear: Loadout }
export type ModeId = 'paladin' | 'archer' | 'king';
export interface ModeDef { arena: string; only?: 'melee' | 'bow'; foeOnly?: 'melee' | 'bow'; style: Style; heal: number; max: number; every: number; foeHp: number; foeBlock?: number; kingHp?: number }
export type Panel = [string, ...[string, string][]];
export const campaign = campaignJson as Stage[];
export const squad = modesJson.squad as Recruit[];
export const modes = modesJson.modes as Record<ModeId, ModeDef>;
export const story = modesJson.story as unknown as Record<string, Panel[]>;
export const arenaOf = (id: string) => find(arenas, id, 'Arena');
