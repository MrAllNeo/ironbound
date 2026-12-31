import type { Thrown } from '../data';
import type { Vec } from '../core/math';
import type { Bones } from './Skeleton';
import type { Fighter } from './Fighter';

export type HostBone = 'shield' | 'head' | 'torso' | 'legs';
export function hostFrame(b: Bones, bone: HostBone): { o: Vec; a: number } {
  if (bone === 'shield') return { o: b.shield, a: b.shieldA };
  if (bone === 'head') return { o: b.head, a: b.headA };
  if (bone === 'torso') return { o: b.hip, a: b.torso };
  return { o: b.kneeN, a: Math.atan2(b.kneeN.y - b.hipN.y, b.kneeN.x - b.hipN.x) };
}
/** Havuzdan gelen ok: maç boyunca yeni nesne üretilmez. */
export class Arrow {
  active = false; stuck = false; x = 0; y = 0; px = 0; py = 0; vx = 0; vy = 0; a = 0; age = 0; power = 1;
  owner!: Fighter; host: Fighter | null = null; bone: HostBone = 'torso'; ox = 0; oy = 0; oa = 0; shake = 0;
  damage = 0; hit = 0; readonly passed: Fighter[] = []; readonly shieldPassed: Fighter[] = [];
  reset() { this.active = this.stuck = false; this.host = null; this.age = this.shake = 0; this.passed.length = this.shieldPassed.length = 0; }
}
export class ThrownItem {
  active = false; stuck = false; x = 0; y = 0; px = 0; py = 0; vx = 0; vy = 0; a = 0; age = 0; dir = 1; back = false; free = false; // free: cephaneden düşmedi, dönünce geri eklenmez
  owner!: Fighter; def!: Thrown; host: Fighter | null = null; bone: HostBone = 'torso'; ox = 0; oy = 0; oa = 0;
  readonly passed: Fighter[] = []; readonly shieldPassed: Fighter[] = [];
  reset() { this.active = this.stuck = this.back = this.free = false; this.host = null; this.age = 0; this.passed.length = this.shieldPassed.length = 0; }
}
