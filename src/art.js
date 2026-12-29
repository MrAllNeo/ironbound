import { stride, poseAt } from './motion.js'
import coords from './atlas.json'
import { type, clamp } from './data'
export const images = ASSETS.images.map((src) => {
  const im = new Image()
  im.src = src
  return im
})
const rig = images[6]
const pi = Math.PI,
  { sin, cos, atan2, hypot } = Math
const mix = (x, y, k) => x + (y - x) * k
const sat = (t) => clamp(t, 0, 1)
const ease = (t) => sat(t) ** 2 * (3 - 2 * sat(t))
const point = (x, y) => ({ x, y })
const move = (a, r, d) => point(a.x + cos(r) * d, a.y + sin(r) * d)
// Use muted steel and leather for equipment, cached once per sprite.
const finishes = new Map()
function steel(id, b) {
  if (!finishes.has(id)) {
    const tile = document.createElement('canvas')
    tile.width = b[2]
    tile.height = b[3]
    const ctx = tile.getContext('2d')
    ctx.filter = id.startsWith('w') ? 'saturate(0.19)' : 'saturate(0.68)'
    ctx.drawImage(rig, ...b, 0, 0, tile.width, tile.height)
    finishes.set(id, tile)
  }
  return finishes.get(id)
}
export function sprite(c, id, x, y, w, h, r = 0, ox = 0.5, oy = 0.5) {
  const b = coords[id]
  if (!b || !rig.naturalWidth) return
  if (!w) w = (b[2] * h) / b[3]
  if (!h) h = (b[3] * w) / b[2]
  c.save()
  c.translate(x, y)
  if (r) c.rotate(r)
  if (id.startsWith('w') || id === 't1' || id === 'g6')
    c.drawImage(steel(id, b), -w * ox, -h * oy, w, h)
  else c.drawImage(rig, ...b, -w * ox, -h * oy, w, h)
  c.restore()
}
function line(c, color, width, ...pts) {
  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let j = 1; j < pts.length; j++) c.lineTo(pts[j].x, pts[j].y)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
// Two-bone analytic IK. Target clamping keeps each rigid part the same length.
function joint(a, b, l, r, bend) {
  const theta = atan2(b.y - a.y, b.x - a.x),
    d = clamp(hypot(b.x - a.x, b.y - a.y), Math.abs(l - r) + 0.1, r + l - 0.05)
  const angle = theta + bend * Math.acos(clamp((l * l + d * d - r * r) / (2 * l * d), -1, 1))
  return [move(a, angle, l), move(a, theta, d)]
}
function link(c, id, a, b, w, extraTop, extraBottom) {
  const angle = atan2(b.y - a.y, b.x - a.x)
  const d = hypot(b.x - a.x, b.y - a.y) + extraTop + extraBottom
  sprite(c, id, a.x, a.y, w, d, angle - pi / 2, 0.5, extraTop / d)
}
const blade = { 0: 122, 1: 105, 3: 184, 5: 74 }
const grip = { 0: 0.5, 1: 0.17, 3: 0.5, 5: 0.5 }
const handle = { 0: 0.816, 1: 0.72, 3: 0.685, 5: 0.792 }
export function itemArt(c, id, x = 60, y = 60, z = 1.25) {
  if (!rig.naturalWidth) {
    rig.addEventListener('load', () => itemArt(c, id, x, y, z), { once: true })
    return
  }
  const k = type(id),
    code = k < 8 ? 'w' + k : k < 13 ? 't' + (k - 8) : k < 17 ? 'g' + (k - 13) : 'b0'
  const b = coords[code]
  const size = (k === 17 ? 68 : 84) * z
  c.save()

  sprite(c, code, x, y, 0, size * Math.min(1, b[3] / b[2]), k < 8 ? 0.7 : k > 16 ? 0.35 : 0, 0.5, 0.5)
  c.restore()
}
export function portrait(c, face, x, y, r) {
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.arc(0, 0, r, 0, 2 * pi)
  c.fillStyle = '#252d39'
  c.fill()
  c.clip()
  sprite(c, 'h' + face, -r * 0.09, r * 0.18, 0, r * 2.45)
  c.restore()
}
function leg(c, set, hip, foot, tilt) {
  const [knee, heel] = joint(hip, foot, 45, 46, -1)
  line(c, '#281e20', 15, hip, knee, heel)
  link(c, 'l' + (set + 3), hip, knee, 26, 11, 9)
  link(c, 'l' + (set + 4), knee, heel, 21, 5, 6)
  sprite(c, 'l' + (set + 5), heel.x, heel.y, 36, 23, tilt, 0.32, 0.52)
}
function arm(c, set, base, target, angle, front, draw) {
  const [elbow, hand] = joint(base, target, 33, 34, angle === 0.7 ? -1 : 1)
  line(c, '#1e151a', 13, base, elbow, hand)
  link(c, 'l' + (set + 1), base, elbow, 21, 7, 8)
  draw?.(hand)
  link(c, 'l' + (set + 2), elbow, hand, 19, 6, 7)
  if (front) sprite(c, 'l' + set, base.x - 2, base.y + 2, 34, 36, angle, 0.51, 0.42)
  return hand
}
function scarf(c, base, t, col, run, air) {
  const n = 16,
    trail = []
  for (let j = 0; j <= n; j++) {
    const f = j / n
    const y =
      base.y +
      f * (39 - 33 * run + (air ? 6 : 0)) +
      sin(8 * f - t * 5) * f * 5 +
      sin(13 * f - t * 8) * 3 * f
    trail.push([base.x - f * (49 + run * 44), y])
  }
  for (let pass = 0; pass < 3; pass++) {
    c.beginPath()
    for (let j = 0; j <= n; j++)
      c.lineTo(trail[j][0], trail[j][1] + [0, 2.7, 11][pass] * (1 - j / 17.2))
    for (let j = n; j >= 0; j--)
      c.lineTo(trail[j][0], trail[j][1] + [15, 10, 15][pass] * (1 - j / 17.2))
    c.fillStyle = [col, '#ffdbb32e', '#120a1255'][pass]
    c.fill()
  }
}
function bow(c, a, shoulder, front, near, set, t, p, pre) {
  const ang = clamp(a.aim || 0, -1.43, 1.43)
  const notch = move(shoulder, ang, 6)
  const tension = pre
    ? 1
    : p
      ? 0.46 + 0.54 * ease(p / 0.74) - 0.84 * ease((p - 0.77) / 0.13)
      : a.pose
        ? 0.78
        : 0.46
  const hand = arm(c, set, front, move(front, ang, 57 + tension * 10), 0, false)
  const pull = move(notch, ang, 44 - 49 * tension)
  pull.y += 14
  const k = type(a.gear[3]) - 17
  c.save()
  c.translate(hand.x, hand.y)
  c.rotate(ang)
  const anchor = point(
    (pull.x - hand.x) * cos(ang) + (pull.y - hand.y) * sin(ang),
    (pull.y - hand.y) * cos(ang) - (pull.x - hand.x) * sin(ang)
  )
  const n = k ? 76 : 61,
    u = -n * 0.33,
    v = u
  line(c, '#322821', 2, point(u, -n), anchor, point(v, n))
  line(c, '#f1e3c7', 0.85, point(u, -n), anchor, point(v, n))
  sprite(c, 'b0', 0, 0, 0, n * 2.06, 0, 0.64, 0.5)
  if (!p || p < 0.77) {
    const head = point(anchor.x + 92, anchor.y)
    line(c, '#392018', 3, anchor, head)
    line(c, '#f1ca80', 1, anchor, head)
    line(c, '#fffada', 3, point(head.x - 7, head.y - 2), head, point(head.x - 7, head.y + 2))
    line(c, '#d2944a', 4, point(anchor.x - 4, anchor.y), point(anchor.x + 8, anchor.y))
  }
  c.restore()
  arm(c, set, near, pull, 0.7, true)
}
// Local skeleton measured in world units from the sole. The figure, UI paper doll and portraits share one atlas.
export function warrior(c, a, t, z = 1) {
  if (!rig.naturalWidth) return
  const [suit, body, helmet] = a.gear,
    k = type(suit),
    armor = type(body) - 8
  const boss = a.boss,
    look = armor,
    set = look === 0 ? 0 : 6
  const face =
    a.face ??
    (a.role === 'king' ? 5 : a.role === 'ally' ? [2, 3, 4, 1][a.id] : a.side ? [1, 3, 4, 2][a.id] : 0)
  const helmed = boss || a.helmet === true || a.role === 'king'
  const p = a.swing > 0 ? 1 - a.swing / a.span : 0
  const wait = a.wind > 0,
    heavy = a.heavy > 0 || a.powerStrike,
    up = a.motion === 1
  const swing = !!p && !a.bow
  const run = a.gait || 0,
    air = a.air || 0,
    roll = a.dash > 0,
    stance = a.brace || 0,
    guard = stance > 0.4,
    resting = !!a.pose
  const ph = a.step || 0,
    breath = sin(t * 2.5 + a.x * 0.001)
  const recoil = a.hurt > 0 ? sin((a.hurt / 0.2) * pi) : 0
  const [hx, hy, edge, shift, pitch, sink] = swing ? poseAt(a.motion, p) : [44, 26, 0.61, 0, 0, 0]
  const effort = heavy ? 1.18 : 1,
    lunge = swing ? sin(pi * sat((p - 0.215) * 1.34)) : 0
  const wind = wait ? ease(1 - a.wind / a.windMax) : 0
  const plant = run * (1 - air)
  const squat =
    roll || a.crouch
      ? 43
      : stance * 14 + wind * 6 + sink * 0.88 + (a.landing ? sin((pi * a.landing) / 0.16) * 12 : 0)
  const pelvicY = -98 + squat + breath * 1.2 - air * 3 + plant * (5 + 4.2 * cos(2 * ph - 2.44))
  const pelvis = point(shift * effort - recoil * 6, pelvicY)
  const theta =
    0.045 +
    (a.lean || 0) * 0.196 +
    stance * 0.095 +
    pitch * effort -
    wind * 0.086 -
    recoil * 0.26 +
    (roll ? 0.64 : 0) +
    (a.stun > 0 ? 0.27 : 0) -
    plant * 0.035 * cos(ph * 2 - 0.8)
  const torso = move(pelvis, theta - pi / 2, 50),
    neck = move(pelvis, theta - pi / 2, 65)
  const near = move(torso, theta + pi, 11),
    far = move(torso, theta, 11)
  const cloth = a.cloth || ['#b52022', '#1957a6', '#17665e', '#d8d0ae', '#b51b30'][armor]
  c.save()
  c.translate(a.x, a.y)
  c.scale(z * a.dir, z)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (a.dead) {
    let death = ease((1.65 - a.dead) * 2.8)
    c.globalAlpha *= 1 - death * 0.9
    c.rotate(-death * 1.5)
  }
  for (const which of [1, -1]) {
    const [sway, lift, tilt] = stride(ph + (which === 1 ? 0 : pi), run)
    const spread = resting ? 17 : 23 + stance * 6
    let fx = mix(which * spread, sway, run) + lunge * (which === 1 ? 19 : 0)
    let fy = -11 - run * lift
    if (air) {
      const fall = clamp((a.vy || 0) / 700, -1, 1)
      fx = mix(fx, which > 0 ? 34 - fall * 8 : -36 + fall * 5, air)
      fy = mix(fy, which > 0 ? -38 + fall * 18 : -37 - fall * 16, air)
    }
    if (roll) {
      fx = which * 51
      fy = -11
    }
    leg(c, set, point(pelvis.x + which * 7, pelvis.y), point(fx, fy), run * tilt + air * 0.31)
  }
  scarf(c, point(neck.x - 9, neck.y + 2), t, cloth, run, air)
  if (!boss) sprite(c, 'b3', torso.x - 27, torso.y - 1, 25, 85, -0.41)
  if (!a.bow) {
    const height = resting ? -108 : -115 - stance * 16 + sin(ph) * run * 6
    const ext = resting ? 41 : 42 + stance * 13 - run * (10 + cos(ph) * 10) - lunge * 19
    const hand = arm(c, set, far, point(ext + torso.x, height + squat * 0.42), 0, false)
    sprite(
      c,
      'g' + (5 + armor),
      hand.x,
      hand.y,
      38 + stance * 19,
      armor ? 76 : 62,
      guard ? 0.08 : -0.14,
      0.45,
      0.43
    )
  }
  c.save()
  c.translate(pelvis.x, pelvis.y)
  c.rotate(theta)
  sprite(c, 't' + look, 0, -23, 55, 92, 0, 0.5, 0.5)
  c.restore()
  c.save()
  c.translate(neck.x + 2, neck.y + 1)
  c.rotate(theta * 0.48 + (a.bow ? (a.aim || 0) * 0.34 : 0) + recoil * -0.26)
  const h = type(helmet) - 13
  sprite(c, 'h' + face, 0, 0, 0, face === 5 ? 40 : 37, 0, 0.46, 0.91)
  if (helmed && a.role !== 'king') {
    if (h === 3) sprite(c, 'g3', -4, -16, 43, 44)
    else sprite(c, 'g0', 2, -20, 38, 29)
  }
  c.restore()
  if (a.bow) bow(c, a, point(neck.x, neck.y - 10), far, near, set, t, p, wait)
  else {
    const aim = clamp(a.strikeAim || 0, -0.87, 0.92)
    const pump = run * (1 - 0.7 * air)
    let angle = resting
      ? k === 3 || k === 7
        ? 1.98
        : 2.26
      : 0.61 + breath * 0.035 + pump * (0.24 - 0.33 * cos(ph - 0.54))
    let target = point(
      near.x + (resting ? 33 : 44 + pump * (-11 + 16 * cos(ph - 0.19))),
      near.y + (resting ? 58 : 26 + pump * (11 + 8 * sin(ph)))
    )
    if (stance) {
      angle = mix(angle, 0.26, stance)
      target.x = mix(target.x, near.x + 26, stance)
      target.y = mix(target.y, near.y + 23, stance)
    }
    if (wait) {
      angle = mix(angle, 0.365, wind)
      target.y -= wind * 8
    }
    if (p) {
      const influence = ease(p / 0.15) * (1 - ease((p - 0.83) / 0.17))
      const arc = aim * ease((p - 0.26) / 0.23) * (1 - ease((p - 0.59) / 0.22))
      const q = point(near.x + hx * cos(arc) - hy * sin(arc), near.y + hy * cos(arc) + hx * sin(arc))
      target = point(mix(target.x, q.x, influence), mix(target.y, q.y, influence))
      angle = mix(angle, edge + arc, influence)
    }
    if (a.throwing > 0) {
      const ft = a.throwing / 0.34
      target = move(near, -ft * 1.5, 63)
      angle = 1.4 - ft
    }
    arm(c, set, near, target, theta + 0.24 * (p ? 1 : 0), true, (gripPoint) => {
      if (p > 0.4 && p < 0.644 && k !== 3 && a.motion !== 2) {
        const r = blade[k] * handle[k] * 0.96
        c.save()
        c.globalAlpha *= 0.54 * sin((pi * (p - 0.4)) / 0.244)
        c.translate(gripPoint.x, gripPoint.y)
        c.rotate(angle - pi / 2)
        const many = up ? 1 : -1
        c.beginPath()
        c.moveTo(r, 0)
        c.arc(0, 0, r, 0, many * 0.94, !up)
        c.quadraticCurveTo(r * 0.72, many * r * 0.94, r * 0.83, 0)
        c.closePath()
        const g = c.createLinearGradient(r, 0, r * 0.15, many * r * 0.73)
        g.addColorStop(0, heavy ? '#ffbe4df0' : '#fffcdfde')
        g.addColorStop(1, '#bcecff00')
        c.fillStyle = g
        c.fill()
        c.restore()
      }
      if (!a.throwing)
        sprite(c, 'w' + k, gripPoint.x, gripPoint.y, 0, blade[k], angle, grip[k], handle[k])
    })
  }
  c.restore()
}
