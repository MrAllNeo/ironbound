import { items } from './items.js'
import { blocked } from './physics.js'
// Klavye ve dokunmatik için hedef: görünen en yakın rakip.
export function target(m, a) {
  let best = null,
    top = 1e9
  for (const e of m.foes(a)) {
    const d = Math.hypot(e.x - a.x, (e.y - a.y) * 1.3)
    const hidden = blocked(m.arena, a.x, a.y - 122, e.x, e.y - 90) ? 700 : 0
    if (d + hidden < top && d < 1300) {
      top = d + hidden
      best = e
    }
  }
  return best
}
// Kalkanı dönük rakipte otomatik nişan bacağa iner; kafa vuruşu senin sürüklemene kalır.
export function solve(a, f, shielded) {
  const bow = items[a.gear[3]],
    v = a.st.velocity * (0.45 + 0.55 * Math.max(0.6, a.draw || 1)),
    g = 900 * (bow.flat ? 0.3 : 1)
  let t = Math.abs(f.x - a.x) / v,
    r = 0
  for (let i = 0; i < 3; i++) {
    const dx = Math.max(20, Math.abs(f.x + f.vx * t * 0.5 - a.x))
    r = Math.atan2(f.y - (shielded ? 34 : 78) - (a.y - 128) - 0.5 * g * t * t, dx)
    t = dx / (v * Math.max(0.2, Math.cos(r)))
  }
  return r
}
