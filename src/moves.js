import { clamp, heroStats, itemStat } from './data.js'
import { feel, items, bossArmor, light } from './items.js'
export const faces = [2, 3, 4, 1]
export const rivals = ['Rurik', 'Sargon', 'Yrsa', 'Eren', 'Korvin']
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
  if (a.boss) a.gear[1] = bossArmor[b.region]
  if (a.role === 'ally') {
    a.gear = squadGear(b.s, a.id)
    a.bow = a.id === 0
    a.helmet = !!b.s.kits[a.id] && a.gear[2] !== 13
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
  for (const key of ['motion', 'gearCd', 'throwCd', 'slow', 'throwing']) a[key] = 0
  a.spring = true
  // edge: strike window after a dash. riposte: strike window after a parry.
  // poise: interrupted attacks so far. flow: unbroken hits with the curved sword.
  for (const key of ['edge', 'riposte', 'buffer', 'poise', 'flow', 'flowTime', 'fling']) a[key] = 0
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

  b.sfx('equip', a)
  b.text(a, items[a.gear[1]].name)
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
  b.sfx('throw', a)
}
// 0 overhead cut, 1 rising cut, 2 thrust, 3 two-handed slam, 4 reaping sweep.
export function motionFor(a, heavy) {
  const w = a.gear[0],
    n = a.chain
  if (w === 3) return 2
  if (w === 5) return heavy ? 2 : [2, 1, 2][n % 3]
  if (w === 7) return heavy || n % 2 ? 4 : 1
  if (heavy && [1, 2, 6].includes(w)) return 3
  if (w === 0 && !heavy && n % 3 === 2) return 2
  return n % 2
}
export function spanFor(a, heavy) {
  if (a.bow) return 0.52
  if (heavy) return feel(a.gear[0]).heavy
  const flow = a.gear[0] === 4 ? 1 - 0.07 * Math.min(4, a.flow) : 1
  return clamp(a.rate + 0.185, 0.4, 0.86) * flow
}
// Share of the swing a computer fighter already shows while winding up.
export const windPose = (a) => (a.bow ? 0.5 : 0.3)
export function begin(b, a, heavy, told = false) {
  if (a.stun || a.dead || a.dash || a.swing > 0) return
  a.block = false
  a.powerStrike = heavy
  a.told = told
  a.motion = motionFor(a, heavy)
  a.finisher = !a.bow && !heavy && a.gear[0] === 0 && a.motion === 2
  a.chain++
  a.span = spanFor(a, heavy)
  const from = told ? windPose(a) : 0
  a.swing = a.span * (1 - from)
  a.cd = Math.max(a.swing, a.bow ? a.bowRate || 1.22 : a.rate * (heavy ? 1.43 : 1))
  a.contact = a.span * ((a.bow ? 0.77 : 0.52) - from)
  a.lockDir = a.dir
  a.strikeAim = a.aim
  if (!a.bow) a.drive = true
  else if (!told) b.sfx('draw', a)
}
// Hit evaluation takes place at the contact frame. A lunge may miss after a dodge.
export function resolve(b, a) {
  if (a.stun || a.dead || a.dash) return
  let heavy = a.powerStrike
  a.poise = 0
  if (a.bow) {
    b.shoot(a, a.aim, heavy ? 1.46 : 1)
    b.sfx('release', a)
    return
  }
  const w = a.gear[0],
    tune = feel(w),
    armor = a.gear[1],
    reach = a.reach + (heavy ? 18 : 0) + (a.finisher ? 24 : 0),
    ang = clamp(a.strikeAim, -0.91, 1.04)
  const thrust = a.motion === 2
  // One-shot bonuses are spent by the swing that uses them.
  let boost = 1,
    tag = ''
  if (a.finisher) {
    boost *= 1.45
    tag = 'SAPLAMA '
  }
  if (armor === 20 && a.edge > 0) {
    boost *= 1.7
    tag = 'GÖLGE '
  }
  if (armor === 10 && a.riposte > 0) {
    boost *= 1.6
    tag = 'KARŞI '
  }
  if (armor === 22 && !a.grounded) boost *= 1.35
  if (heavy) boost *= 1.66 * (a.gear[2] === 14 ? 1.12 : 1)
  const touched = new Set()
  for (const enemy of b.fighters) {
    if (enemy.side === a.side || enemy.dead) continue
    const x = (enemy.x - a.x) * a.lockDir
    const contactY = a.y - 105 * a.size + Math.sin(ang) * Math.max(57, x)
    const y = (enemy.y - contactY) / enemy.size
    const pad = a.finisher ? 32 : thrust ? 10 : heavy ? 68 : 42
    if (x < -14 || x > reach + 8 || y < -pad || y > (enemy.crouch ? 135 : 196) + pad) continue
    if (enemy.crouch && y > 156) continue
    const crit = y > 163 && ang < -0.24,
      leg = y < 52 && ang > 0.35
    const behind = w === 5 && a.dir === enemy.dir
    let power = a.atk * boost * (behind ? (a.side ? 1.4 : 1.8) : 1)
    if (w === 3 && x < 58) power *= 0.75
    touched.add(enemy)
    let hp = enemy.hp
    b.hit(a, enemy, power, heavy, false, crit, behind ? 'ARKADAN ' : tag)
    if (enemy.hp < hp) {
      if (leg) enemy.slow = 1.2
      if (armor === 12) enemy.slow = Math.max(enemy.slow, 1)
    }
    if (a.stun) break
  }
  if (touched.size) {
    a.edge = a.riposte = 0
    a.flow++
    a.flowTime = 1.25
  } else {
    a.cd += tune.whiff
    a.flow = 0
  }
  if (heavy && w === 2 && a.grounded && !a.stun) {
    b.quake(a)
    for (const enemy of b.fighters)
      if (
        enemy.side !== a.side &&
        !enemy.dead &&
        !touched.has(enemy) &&
        enemy.grounded &&
        Math.abs(enemy.y - a.y) < 34 &&
        Math.abs(enemy.x - a.x) < 176
      )
        b.hit(a, enemy, a.atk * 0.8, true, false, false, 'SARSINTI ')
  }
}
export const doubleJump = (a) => light.has(a.gear[1])
export function projectile(b, p, dt) {
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.vy += (p.flat ? 60 : 227) * dt
  p.life -= dt
  p.age = (p.age || 0) + dt
  const cover = b.route.cover.some((x) => Math.abs(p.x - x) < 29 && p.y > b.road(x) - 79)
  if (p.y > b.road(p.x) || p.x < 0 || p.x > b.width || cover) {
    if (p.x > 0 && p.x < b.width) {
      b.burst(p.x, p.y, '#c9b08c', 5, { kind: 'dust' })
      if (p.kind == null) {
        b.stuck.push({ x: p.x, y: p.y, r: Math.atan2(p.vy, p.vx), l: 4 })
        if (b.stuck.length > 16) b.stuck.shift()
      } else b.burst(p.x, p.y, '#ffe3a6', 4)
      b.sfx(p.kind == null ? 'arrowground' : 'clink', p)
    }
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
    p.lastHit = a
    b.hit(p.a, a, p.damage, p.kind === 2, true, crit, '', p)
    if (a.hp < old && h < 52) a.slow = 1.25
    // A crimson bow's arrow goes through flesh, never through a raised shield.
    if (p.pierce && a.hp < old) {
      p.damage *= 0.75
      p.pierce--
    } else p.life = 0
    break
  }
}
