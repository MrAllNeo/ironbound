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
export type Team = 'blue' | 'red';

export interface Shield { kind: ShieldKind; h: number; w: number; block: number; pattern: string }
export interface MeleeArt { t: string; metal: string; gold?: string; w?: number; guard?: string; curve?: number; beard?: number; leaf?: number; wings?: number; disc?: number }
export interface BowArt { t: string; wood: string; wrap: string }
export interface ThrownArt { t: string; metal?: string; wood?: string; tip?: string; n?: number; size?: number }
interface Goods { price: number; tier: number }
export interface Armor extends Goods { id: string; look: Look; defense: number; speed: SpeedClass; evasion: number; poise: number; shield: Shield }
export interface Melee extends Goods { id: string; art: MeleeArt; damage: number; hit: number; length: number; blade: number; time: number; knock: number; heavy: boolean; guard: string; combo: string[]; low: string; air: string }
export interface Bow extends Goods { id: string; art: BowArt; damage: number; hit: number; speed: number; draw: number; rest: number; size: number }
export interface Thrown extends Goods { id: string; art: ThrownArt; pack: number; kind: 'straight' | 'arc' | 'return'; damage: number; hit: number; ammo: number; speed: number; gravity: number; spin: number; radius: number; turn?: number; rise?: number; home?: number; life?: number }
export interface Loadout { armor: string; melee: string; bow: string; thrown: string }
export type Slot = keyof Loadout;

export interface Guard { hx: number; hy: number; wa: number; sx: number; sy: number }
export interface Key { t: number; hx?: number; hy?: number; wa?: number; sx?: number; sy?: number; lean?: number }
export interface Swing { hit: number[]; step: number; wrap?: number; keys: Key[] }

export interface Platform { id: string; x: number; w: number; y: number; look: string }
export interface Theme { sky: string[]; haze: string; far: string; mid: string; wall: string; crowd: boolean; ground: string; bound: string; front: string; weather: string; music: number; moon?: number; grade?: [string, number]; props: (string | number)[][] }
export interface Arena { id: string; theme: Theme; width: number; top: number; spawns: Record<Team, number[]>; platforms: Platform[] }

export const balance = balanceJson;
export const armors = itemsJson.armors as Armor[];
export const melees = itemsJson.melee as Melee[];
export const bows = itemsJson.bows as Bow[];
export const throwns = itemsJson.thrown as Thrown[];
export const arenas = arenasJson as unknown as Arena[];
export const guards = motionsJson.guards as Record<string, Guard>;
export const swings = motionsJson.swings as Record<string, Swing>;
export const faces = facesJson as Record<string, Face>;
export const boosts = itemsJson.boosts as { id: 'armorUp' | 'hitUp' | 'damageUp'; value: number; time: number; price: number }[];
export const startKit = itemsJson.start as { gold: number; hero: Loadout; stock: Record<string, number>; boosts: number[] };

function find<T extends { id: string }>(list: T[], id: string, what: string): T {
  const it = list.find((x) => x.id === id);
  if (!it) throw new Error(`${what} bulunamadı: ${id}`);
  return it;
}
export const armorOf = (id: string) => find(armors, id, 'Zırh');
export const meleeOf = (id: string) => find(melees, id, 'Yakın silah');
export const bowOf = (id: string) => find(bows, id, 'Yay');
export const thrownOf = (id: string) => find(throwns, id, 'Fırlatma silahı');
export const slotItems: Record<Slot, (Goods & { id: string })[]> = { armor: armors, melee: melees, bow: bows, thrown: throwns };

export interface Foe { gear: Loadout; style: Style; name?: string; face?: string; hp?: number }
export interface Stage { arena: string; goal: number; skill: number; allies: number; reward: number; foes: Foe[]; boss?: boolean; story?: string }
export interface Recruit { id: string; from: number; style: Style; gear: Loadout }
export type ModeId = 'paladin' | 'archer' | 'king';
export interface ModeDef { arena: string; only?: 'melee' | 'bow'; foeOnly?: 'melee' | 'bow'; style: Style; heal: number; max: number; every: number; foeHp: number; foeBlock?: number; kingHp?: number }
export type Panel = [string, ...[string, string][]];
export const campaign = campaignJson as Stage[];
export const squad = modesJson.squad as Recruit[];
export const modes = modesJson.modes as Record<ModeId, ModeDef>;
export const story = modesJson.story as unknown as Record<string, Panel[]>;
export const arenaOf = (id: string) => find(arenas, id, 'Arena');
