/** Oyundaki bütün sayılar JSON'dan gelir. Bu dosya onları tiplendirir ve id ile buldurur. */
import balanceJson from './balance.json';
import itemsJson from './items.json';
import arenasJson from './arenas.json';
import motionsJson from './motions.json';
import sparringJson from './sparring.json';

export type Zone = 'head' | 'torso' | 'legs';
export type SpeedClass = keyof typeof balanceJson.speed;
export type ShieldKind = 'buckler' | 'round' | 'kite' | 'heater';
export type Team = 'blue' | 'red';

export interface Shield { kind: ShieldKind; h: number; w: number; block: number }
export interface Armor { id: string; defense: number; speed: SpeedClass; evasion: number; poise: number; shield: Shield }
export interface Melee { id: string; damage: number; hit: number; length: number; blade: number; time: number; knock: number; heavy: boolean; guard: string; combo: string[]; low: string; air: string }
export interface Bow { id: string; damage: number; hit: number; speed: number; draw: number; rest: number; size: number }
export interface Thrown { id: string; kind: 'straight' | 'arc' | 'return'; damage: number; hit: number; ammo: number; speed: number; gravity: number; spin: number; radius: number; turn?: number; rise?: number; home?: number; life?: number }
export interface Loadout { armor: string; melee: string; bow: string; thrown: string }
export type Slot = keyof Loadout;

export interface Guard { hx: number; hy: number; wa: number; sx: number; sy: number }
export interface Key { t: number; hx?: number; hy?: number; wa?: number; sx?: number; sy?: number; lean?: number }
export interface Swing { hit: number[]; step: number; wrap?: number; keys: Key[] }

export interface Platform { id: string; x: number; w: number; y: number; look: string }
export interface Arena { id: string; width: number; top: number; spawns: Record<Team, number[]>; platforms: Platform[] }
export interface Sparring { style: string; reach?: number; pause?: number[]; retreat?: number; jump?: number; aimError?: number; headChance?: number }

export const balance = balanceJson;
export const armors = itemsJson.armors as Armor[];
export const melees = itemsJson.melee as Melee[];
export const bows = itemsJson.bows as Bow[];
export const throwns = itemsJson.thrown as Thrown[];
export const loadouts = itemsJson.loadouts as Record<'player' | 'rival', Loadout>;
export const arenas = arenasJson as Arena[];
export const guards = motionsJson.guards as Record<string, Guard>;
export const swings = motionsJson.swings as Record<string, Swing>;
export const sparring = sparringJson as Record<string, Sparring>;

function find<T extends { id: string }>(list: T[], id: string, what: string): T {
  const it = list.find((x) => x.id === id);
  if (!it) throw new Error(`${what} bulunamadı: ${id}`);
  return it;
}
export const armorOf = (id: string) => find(armors, id, 'Zırh');
export const meleeOf = (id: string) => find(melees, id, 'Yakın silah');
export const bowOf = (id: string) => find(bows, id, 'Yay');
export const thrownOf = (id: string) => find(throwns, id, 'Fırlatma silahı');
export const slotItems: Record<Slot, { id: string }[]> = { armor: armors, melee: melees, bow: bows, thrown: throwns };
