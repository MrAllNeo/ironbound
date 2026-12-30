// Oyuncu, rakipler ve yol bulma aynı adımı kullanır. Bu yüzden rakibin planladığı
// zıplama gerçekten de planladığı yere iner.
export const HW = 21
export const TALL = 146
export const JUMP = 930
export const AIRJUMP = 780
export const PAD = 1310
const RISE = 2000
const FALL = 2350
export const approach = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step))
export function step(arena, b, want, dt, { down = false, grip = 1 } = {}) {
  const accel = (b.grounded ? 3400 : 2100) * grip
  b.vx = approach(b.vx, want, accel * dt)
  b.vy = Math.min(1250, b.vy + (b.vy < 0 ? RISE : FALL) * dt * (down && !b.grounded ? 1.5 : 1))
  let x = b.x + b.vx * dt
  const feet = b.y
  for (const [sx, sy, sw, sh] of arena.solids)
    if (feet > sy + 2 && feet - TALL < sy + sh && x + HW > sx && x - HW < sx + sw) {
      x = b.x < sx + sw / 2 ? sx - HW : sx + sw + HW
      b.vx = 0
    }
  b.x = x
  let y = feet + b.vy * dt,
    land = false,
    stand = null
  for (const [sx, sy, sw, sh] of arena.solids)
    if (x + HW - 1 > sx && x - HW + 1 < sx + sw && y > sy && y - TALL < sy + sh) {
      if (b.vy >= 0 && feet <= sy + 3) {
        y = sy
        land = true
      } else if (b.vy < 0 && feet - TALL >= sy + sh - 3) {
        y = sy + sh + TALL
        b.vy = 0
      }
    }
  if (b.vy >= 0 && !(b.drop > 0))
    for (const l of arena.ledges) {
      const [lx, ly, lw] = l
      if (x + HW * 0.6 > lx && x - HW * 0.6 < lx + lw && feet <= ly + 2 && y >= ly && (!land || ly < y)) {
        y = ly
        land = true
        stand = l
      }
    }
  b.y = y
  b.on = stand
  const speed = b.vy
  b.grounded = land
  if (land) {
    b.vy = 0
    for (const [px, py] of arena.pads)
      if (Math.abs(x - px) < 34 && Math.abs(y - py) < 3) {
        b.vy = -PAD
        b.grounded = false
        b.launched = true
      }
  }
  return speed
}
export const inPit = (arena, x, y) => y > 1138 && arena.pits.some(([px, w]) => x > px - 30 && x < px + w + 30)
// Ok ve görüş çizgisi: katılar her yönden, ince platformlar yalnız yukarıdan durdurur.
export function blocked(arena, x, y, x2, y2) {
  for (const [sx, sy, sw, sh] of arena.solids) if (cross(x, y, x2, y2, sx, sy, sw, sh)) return true
  if (y2 > y)
    for (const [lx, ly, lw] of arena.ledges)
      if (y <= ly && y2 >= ly) {
        const at = x + ((x2 - x) * (ly - y)) / (y2 - y)
        if (at > lx && at < lx + lw) return true
      }
  return false
}
function cross(x, y, x2, y2, bx, by, w, h) {
  let lo = 0,
    hi = 1
  for (const [p, d, a, z] of [
    [x, x2 - x, bx, bx + w],
    [y, y2 - y, by, by + h],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (p <= a || p >= z) return false
      continue
    }
    let s = (a - p) / d,
      e = (z - p) / d
    if (s > e) [s, e] = [e, s]
    lo = Math.max(lo, s)
    hi = Math.min(hi, e)
    if (lo >= hi) return false
  }
  return true
}
