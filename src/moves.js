import { type, clamp, heroStats, itemStat } from './data.js'
import { fx } from './sound.js'
export const faces = [2, 3, 4, 1]
export const rivals = ['Rurik', 'Sargon', 'Yrsa', 'Eren', 'Korvin']
export const armorTraits = [
  'Ahşap kalkan · Kaçış 6 enerji daha az harcar.',
  'Çelik kalkan · Yakın darbeler %15 daha az can götürür.',
]
export const talents = {
  0: 'Üçüncü vuruş saplamadır.',
  1: 'Ağır darbe rakibi sersemletir.',
  3: 'Uzun erişimli saplama.',
  5: 'Arkadan saldırıda %40 ek hasar.',
}
export function squadGear(s, i) {
  return s.kits?.[i] || [[5, 0, 3, 1][i], [8, 9, 8, 9][i], [16, 13, 16, 13][i], 18]
}
export function prepare(b, a) {
  const mine = a.role === 'hero'
  a.face = mine
    ? b.s.face
    : a.role === 'king'
      ? 5
      : a.role === 'ally'
        ? faces[a.id]
        : [1, 3, 4, 2, 5][(a.id + b.region) % 5]
  a.helmet = mine ? b.s.helmet : a.role === 'foe' && a.id > 0
  a.size = a.boss ? 0.99 : a.role === 'king' ? 0.77 : 0.79
  if (a.role === 'foe') {
    // Keep opponents distinguishable even if the player picked their usual face.
    const order = [1, 3, 4, 2, 5]
    const available = order.filter((face) => face !== b.s.face)
    a.face = available[(a.id + b.region) % available.length]
    a.name = rivals[order.indexOf(a.face)]
    a.gear[1] = 8 + ((a.id + b.region) % 2)
  }
  if (a.role === 'ally') {
    a.gear = squadGear(b.s, a.id)
    a.bow = a.id === 0
    a.helmet = !!b.s.kits[a.id] && type(a.gear[2]) !== 13
    const [w, v, h, r] = a.gear.map((i) => itemStat(i, b.s))
    a.atk += Math.round((a.bow ? r.atk : w.atk) * 0.27) - 4
    a.reach = w.reach
    a.speed = v.speed * 0.84
    a.rate = w.rate + 0.29
    if (a.bow) a.bowRate = r.rate + 0.45
    a.hp += v.hp + h.hp - 32
    a.max = a.hp
  }
  if (mine) a.gear = a.gear.slice()
  a.motion = 0
  a.gearCd = 0
  a.throwCd = 0
  a.slow = 0
  a.throwing = 0
}
export function swapArmor(b, a) {
  const alt = b.s.spare
  if (alt === b.s.gear[1] || !b.s.owned.includes(alt)) {
    b.text(a, 'Yedek zırh seç')
    return
  }
  if (a.gearCd > 0) return
  a.gearCd = 1.4
  a.gear[1] = a.gear[1] === alt ? b.s.gear[1] : alt
  let stat = heroStats({ ...b.s, gear: a.gear })
  const share = a.hp / a.max
  a.max = stat.hp
  a.hp = Math.max(1, a.max * share)
  a.speed = stat.speed

  fx('clank')
  b.text(a, a.gear[1] === alt ? 'Yedek zırh' : 'Ana zırh')
}
export function throwSidearm(b, a) {
  if (a.throwCd || a.block || a.dash || a.swing || a.throwing) return
  a.throwCd = 1.35
  a.throwing = 0.34
  a.cd = Math.max(a.cd, 0.36)
  const r = a.aim
  b.shots.push({
    a,
    x: a.x + 12 * a.dir,
    y: a.y - 102,
    vx: Math.cos(r) * a.dir * 783,
    vy: Math.sin(r) * 783,
    life: 1.7,
    kind: 0,
    damage: Math.round(a.atk * 1.14),
  })
  fx('arrow')
}
export function begin(b, a, heavy) {
  if (a.stun || a.dead || a.dash || a.swing > 0) return
  const w = type(a.gear[0])
  a.block = false
  a.powerStrike = heavy
  a.motion = (w === 3 || w === 5 ? 2 : 0) || (!heavy && w === 0 && a.chain % 3 === 2 ? 2 : a.chain % 2)
  a.chain++
  a.span = a.swing = a.bow ? 0.52 : heavy ? 0.785 : clamp(a.rate + 0.185, 0.42, 0.72)
  a.cd = Math.max(a.span, a.bow ? a.bowRate || 1.22 : a.rate * (heavy ? 1.43 : 1))
  a.contact = a.span * (a.bow ? 0.77 : 0.52)
  a.lockDir = a.dir
  a.strikeAim = a.aim
  if (!a.bow) {
    a.drive = true
  }
}
// Hit evaluation takes place at the contact frame. A lunge may miss after a dodge.
export function resolve(b, a) {
  if (a.stun || a.dead || a.dash) return
  let heavy = a.powerStrike
  if (a.bow) {
    b.shoot(a, a.aim, heavy ? 1.46 : 1)
    fx('arrow')
    return
  }
  const w = type(a.gear[0]),
    reach = a.reach + (heavy ? 18 : 0),
    ang = clamp(a.strikeAim, -0.91, 1.04)
  const thrust = a.motion === 2
  for (const enemy of b.fighters) {
    if (enemy.side === a.side || enemy.dead) continue
    const x = (enemy.x - a.x) * a.lockDir
    const contactY = a.y - 105 * a.size + Math.sin(ang) * Math.max(57, x)
    const y = (enemy.y - contactY) / enemy.size
    const pad = thrust ? 10 : heavy ? 68 : 42
    if (x < -14 || x > reach + 8 || y < -pad || y > (enemy.crouch ? 135 : 196) + pad) continue
    if (enemy.crouch && y > 156) continue
    const crit = y > 163 && ang < -0.24,
      leg = y < 52 && ang > 0.35
    const modifier = (heavy ? 1.66 : 1) * (w === 5 && a.dir === enemy.dir ? 1.4 : 1)
    let hp = enemy.hp
    b.hit(a, enemy, a.atk * modifier, heavy, false, crit)
    if (enemy.hp < hp) {
      if (leg) enemy.slow = 1.2
      if (heavy && w === 1) enemy.stun = Math.max(enemy.stun, 0.42)
    }
    if (a.stun) break
  }
}
export function projectile(b, p, dt) {
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.vy += 227 * dt
  p.life -= dt
  if (
    p.y > b.road(p.x) ||
    p.x < 0 ||
    p.x > b.width ||
    b.route.cover.some((x) => Math.abs(p.x - x) < 29 && p.y > b.road(x) - 79)
  ) {
    if (p.x > 0 && p.x < b.width) b.burst(p.x, p.y, '#dec6ac', 5)
    p.life = 0
    return
  }
  for (const a of b.fighters) {
    if (
      a === p.lastHit ||
      a.dead ||
      a.side === p.a.side ||
      a.dash ||
      a.inv ||
      Math.abs(p.x - a.x) > 22 ||
      p.y >= a.y
    )
      continue
    const h = (a.y - p.y) / a.size
    if (h > (a.crouch ? 137 : 197)) continue
    const crit = h > (a.crouch ? 104 : 161)
    const old = a.hp
    b.hit(p.a, a, p.damage, p.kind === 2, true, crit)
    if (a.hp < old && h < 52) a.slow = 1.25
    p.life = 0
    break
  }
}
