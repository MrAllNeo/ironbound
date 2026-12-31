import type { Fighter } from '../entities/Fighter';
import type { MoveId, Zone } from '../data';
import type { Hazard } from './Hazards';

/** Dövüş motorunun dışarıya duyurduğu her şey. Çizim, ses ve göstergeler sadece bunları dinler. */
export interface GameEvents {
  hit: { target: Fighter; from: Fighter; zone: Zone; damage: number; x: number; y: number; dir: number; heavy: boolean; kill: boolean; by: 'melee' | 'arrow' | 'thrown' | 'trap' };
  block: { target: Fighter; from: Fighter; x: number; y: number; dir: number; by: 'melee' | 'arrow' | 'thrown' };
  miss: { target: Fighter; x: number; y: number };
  swing: { who: Fighter; heavy: boolean };
  draw: { who: Fighter; time: number };
  shot: { who: Fighter; power: number };
  thud: { x: number; y: number; what: 'arrow' | 'thrown' };
  throw: { who: Fighter; id: string };
  caught: { who: Fighter };
  empty: { who: Fighter };
  swap: { who: Fighter };
  armor: { who: Fighter };
  boost: { who: Fighter; id: string };
  vanish: { who: Fighter };
  step: { who: Fighter };
  jump: { who: Fighter };
  land: { who: Fighter; speed: number };
  death: { who: Fighter; by: Fighter };
  spawn: { who: Fighter };
  finish: { won: boolean };
  wave: { n: number };
  /** Düzenek tetiklendi, çarptı ya da yerine geldi. */
  trap: { h: Hazard; what: 'start' | 'crash' | 'back' };
  smash: { x: number; y: number; look: string };
  /** Kalas çatırdıyor, çöktü, onarıldı. */
  plank: { id: string; what: 'crack' | 'fall' | 'back' };
  quake: { who: Fighter; x: number; y: number; r: number };
  shieldbreak: { who: Fighter }; bleed: { who: Fighter }; riposte: { who: Fighter }; backstab: { who: Fighter };
  /** Boss bir hareketi haber veriyor ya da yeni evreye geçti. */
  omen: { who: Fighter; id: MoveId }; rage: { who: Fighter };
}
type Fn<T> = (e: T) => void;

export class EventBus {
  private map = new Map<string, Fn<never>[]>();
  on<K extends keyof GameEvents>(k: K, fn: Fn<GameEvents[K]>) {
    const l = this.map.get(k) ?? [];
    l.push(fn as Fn<never>);
    this.map.set(k, l);
  }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]) {
    const l = this.map.get(k) as Fn<GameEvents[K]>[] | undefined;
    if (l) for (const f of l) f(e);
  }
  clear() { this.map.clear(); }
}
