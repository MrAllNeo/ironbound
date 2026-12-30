/** Yerçekimli atış için gereken açı (alçak yol). Hedef menzil dışındaysa null. y aşağı artı. */
export function solveAngle(dx: number, dy: number, v: number, g: number): number | null {
  const ax = Math.abs(dx) || 0.001, up = -dy, v2 = v * v, disc = v2 * v2 - g * (g * ax * ax + 2 * up * v2);
  if (disc < 0) return null;
  const a = Math.atan2(v2 - Math.sqrt(disc), g * ax);
  return dx >= 0 ? -a : -(Math.PI - a);
}
