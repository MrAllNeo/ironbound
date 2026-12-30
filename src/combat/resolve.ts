import { balance, type Armor, type Zone } from '../data';
import { clamp } from '../core/math';

export type Kind = 'melee' | 'ranged' | 'thrown';
/** Silahın isabeti - zırhın sıyırması. 100 isabetli silah asla ıskalamaz. */
export const hitChance = (hit: number, armor: Armor) => (hit >= 100 ? 1 : clamp((hit - armor.evasion) / 100, 0.05, 1));
export const armorFactor = (armor: Armor) => 100 / (100 + armor.defense * balance.damage.defenseScale);
export function damageOf(base: number, kind: Kind, zone: Zone, armor: Armor, power = 1) {
  return Math.max(balance.damage.minHit, Math.round(base * power * balance.damage[kind][zone] * armorFactor(armor)));
}
