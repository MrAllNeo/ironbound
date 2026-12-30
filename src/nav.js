import { step, inPit, HW, TALL, JUMP, AIRJUMP } from './physics.js'
// Yürünebilir yüzeyleri çıkarır, sonra her yüzeyden gerçek fizikle zıplamalar dener.
// Tutan her deneme bir bağlantıdır; elle işaretlenmiş nokta yok.
export function surfaces(arena) {
  const out = []
  const tops = [
    ...arena.solids.map(([x, y, w]) => ({ x, y, w, solid: true })),
    ...arena.ledges.map(([x, y, w]) => ({ x, y, w })),
  ]
  for (const t of tops) {
    if (t.y < 60 || t.y > 1090) continue
    let parts = [[t.x, t.x + t.w]]
    for (const [sx, sy, sw, sh] of arena.solids) {
      if (sy + sh <= t.y - TALL || sy >= t.y) continue
      parts = parts.flatMap(([a, b]) =>
        sx >= b || sx + sw <= a ? [[a, b]] : [[a, sx], [sx + sw, b]].filter(([p, q]) => q - p > HW * 2 + 6)
      )
    }
    for (const [a, b] of parts) out.push({ id: out.length, a, b, y: t.y, solid: !!t.solid })
  }
  return out
}
export const surfaceAt = (list, x, y) =>
  list.find((s) => Math.abs(s.y - y) < 4 && x > s.a - HW && x < s.b + HW)
const cache = new Map()
export function navigation(base, speed, air, shut = false) {
  const arena = shut && base.gates ? { ...base, solids: [...base.solids, ...base.gates], pads: base.pads } : base
  const key = arena.name + shut + Math.round(speed / 12) + air
  if (cache.has(key)) return cache.get(key)
  const list = surfaces(arena),
    dt = 1 / 60
  const fly = (s, x, v) => {
    const b = { x, y: s.y, vx: v.v0 * v.dir * speed, vy: v.jump ? -JUMP : 0, grounded: !v.jump, drop: v.drop ? 0.24 : 0 }
    let spring = air
    for (let i = 1; i < 130; i++) {
      const t = i * dt
      b.drop = Math.max(0, b.drop - dt)
      if (v.twice && spring && b.vy > -60) {
        b.vy = -AIRJUMP
        spring = 0
      }
      step(arena, b, t < v.hold ? v.dir * speed : 0, dt)
      if (inPit(arena, b.x, b.y) || b.y > 1300) return
      if (b.grounded && t > 0.05) {
        const to = surfaceAt(list, b.x, b.y)
        if (!to) return
        if (to !== s) return { to: to.id, x: b.x, t }
        if (v.jump || v.drop) return
      }
    }
  }
  const links = list.map(() => [])
  for (const s of list) {
    const lo = s.a + HW * 0.7,
      hi = s.b - HW * 0.7,
      n = Math.max(1, Math.round((hi - lo) / 42))
    for (let i = 0; i <= n; i++) {
      const x = lo + ((hi - lo) * i) / n
      const tries = []
      if (!s.solid) tries.push({ drop: true, dir: 0, hold: 0 })
      for (const twice of air ? [false, true] : [false])
        for (const dir of [-1, 0, 1])
          for (const hold of dir ? [0.32, 0.6, 9] : [0]) tries.push({ jump: true, dir, hold, twice })
      if (i === 0) tries.push({ dir: -1, hold: 9 })
      if (i === n) tries.push({ dir: 1, hold: 9 })
      for (const v of tries) {
        // Duran ve koşan başlangıç aynı yere inmiyorsa o zıplama güvenilir değildir.
        const r = fly(s, x, { ...v, v0: 0 })
        if (!r) continue
        if (v.dir) {
          const fast = fly(s, x, { ...v, v0: 1 })
          if (!fast || fast.to !== r.to) continue
        }
        links[s.id].push({ ...v, from: s.id, to: r.to, x, land: r.x, cost: r.t + 0.12 })
      }
    }
    // Hedef başına birkaç farklı çıkış noktası yeter.
    const best = new Map()
    for (const l of links[s.id].sort((p, q) => p.cost - q.cost)) {
      const got = best.get(l.to) || []
      if (got.length < 5 && !got.some((o) => Math.abs(o.x - l.x) < 90)) got.push(l)
      best.set(l.to, got)
    }
    links[s.id] = [...best.values()].flat()
  }
  const nav = { list, links, speed }
  cache.set(key, nav)
  return nav
}
export function route(nav, from, x, goal, gx) {
  if (from === goal) return { links: [], cost: Math.abs(gx - x) / nav.speed }
  const n = nav.list.length,
    cost = new Float64Array(n).fill(Infinity),
    at = new Float64Array(n),
    via = new Array(n),
    done = new Uint8Array(n)
  cost[from] = 0
  at[from] = x
  for (;;) {
    let u = -1
    for (let i = 0; i < n; i++) if (!done[i] && cost[i] < Infinity && (u < 0 || cost[i] < cost[u])) u = i
    if (u < 0) return
    if (u === goal) break
    done[u] = 1
    for (const l of nav.links[u]) {
      const c = cost[u] + Math.abs(l.x - at[u]) / nav.speed + l.cost
      if (c < cost[l.to]) {
        cost[l.to] = c
        at[l.to] = l.land
        via[l.to] = l
      }
    }
  }
  const links = []
  for (let i = goal; i !== from; i = via[i].from) links.unshift(via[i])
  return { links, cost: cost[goal] + Math.abs(gx - at[goal]) / nav.speed }
}
