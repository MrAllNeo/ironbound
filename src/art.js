import { stride, poseAt } from './motion.js'
import atlas from './atlas.json'
import forged from './forge.json'
import { items, clamp, looks, helmets, helmetTint, bows, shields, twoHanded } from './items.js'
const coords = { ...atlas, ...forged }
const type = (id) => id
export const images = ASSETS.images.map((src) => {
  const im = new Image()
  im.src = src
  return im
})
export const rig = images[6]
const sheet = (id) => (id in forged ? images[7] : rig)
const pi = Math.PI,
  { sin, cos, atan2, hypot } = Math
const mix = (x, y, k) => x + (y - x) * k
const sat = (t) => clamp(t, 0, 1)
const ease = (t) => sat(t) ** 2 * (3 - 2 * sat(t))
const point = (x, y) => ({ x, y })
const move = (a, r, d) => point(a.x + cos(r) * d, a.y + sin(r) * d)
// Use muted steel and leather for equipment, cached once per sprite and tint.
const finishes = new Map()
const tone = { w2: 0.5, w4: 0.55, w6: 0.45, w7: 0.85, t1: 0.68, g6: 0.68 }
function steel(id, b, tint) {
  const key = id + (tint || '')
  if (!finishes.has(key)) {
    const tile = document.createElement('canvas')
    tile.width = b[2]
    tile.height = b[3]
    const ctx = tile.getContext('2d')
    const soft = tone[id] ?? (id.startsWith('w') ? 0.19 : 1)
    if (soft < 1) ctx.filter = 'saturate(' + soft + ')'
    ctx.drawImage(sheet(id), ...b, 0, 0, tile.width, tile.height)
    if (tint) {
      ctx.filter = 'none'
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = tint
      ctx.fillRect(0, 0, tile.width, tile.height)
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(sheet(id), ...b, 0, 0, tile.width, tile.height)
    }
    finishes.set(key, tile)
  }
  return finishes.get(key)
}
export function sprite(c, id, x, y, w, h, r = 0, ox = 0.5, oy = 0.5, tint) {
  const b = coords[id]
  if (!b || !rig.naturalWidth || !sheet(id).naturalWidth) return
  if (!w) w = (b[2] * h) / b[3]
  if (!h) h = (b[3] * w) / b[2]
  c.save()
  c.translate(x, y)
  if (r) c.rotate(r)
  if (tint || (!(id in forged) && (id.startsWith('w') || id in tone)))
    c.drawImage(steel(id, b, tint), -w * ox, -h * oy, w, h)
  else c.drawImage(sheet(id), ...b, -w * ox, -h * oy, w, h)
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
function link(c, id, a, b, w, extraTop, extraBottom, tint) {
  const angle = atan2(b.y - a.y, b.x - a.x)
  const d = hypot(b.x - a.x, b.y - a.y) + extraTop + extraBottom
  sprite(c, id, a.x, a.y, w, d, angle - pi / 2, 0.5, extraTop / d, tint)
}
const blade = { 0: 122, 1: 105, 2: 112, 3: 184, 4: 118, 5: 74, 6: 152, 7: 158, 60: 122, 61: 186, 62: 98, 63: 78, 64: 124, 65: 118, 66: 184 }
const grip = { 0: 0.5, 1: 0.17, 2: 0.5, 3: 0.5, 4: 0.42, 5: 0.5, 6: 0.5, 7: 0.25, 60: 0.5, 61: 0.32, 62: 0.5, 63: 0.5, 64: 0.5, 65: 0.42, 66: 0.5 }
const handle = { 0: 0.816, 1: 0.72, 2: 0.74, 3: 0.685, 4: 0.84, 5: 0.792, 6: 0.85, 7: 0.68, 60: 0.72, 61: 0.68, 62: 0.76, 63: 0.792, 64: 0.816, 65: 0.84, 66: 0.685 }
const gleam = { 63: '150,255,120', 64: '255,150,70', 65: '190,130,255', 66: '170,225,255', 7: '199,150,255', 2: '255,224,170', 6: '255,240,205' }
export function itemArt(c, id, x = 60, y = 60, z = 1.25) {
  if (!rig.naturalWidth) {
    rig.addEventListener('load', () => itemArt(c, id, x, y, z), { once: true })
    return
  }
  const slot = items[id].slot
  if (id === 42) return boomerang(c, x, y, 34 * z, 0.5)
  if (id === 44) return firepot(c, x, y, 30 * z, 0)
  const code = [
    'w' + id, looks[id]?.torso, helmets[id], bows[id]?.[0], id === 41 ? 'w1' : id === 43 ? 'w63' : 'w5', shields[id]?.[0],
  ][slot]
  const b = coords[code]
  const size = (id === 17 || id === 40 || id === 43 ? 62 : id === 56 ? 60 : slot === 5 ? 76 : 84) * z
  const turn = slot === 0 || slot === 4 ? 0.7 : slot === 3 ? 0.35 : 0
  sprite(c, code, x, y, 0, size * Math.min(1, b[3] / b[2]), turn, 0.5, 0.5, looks[id]?.tint || helmetTint[id])
}
export function firepot(c, x, y, r, a) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  const g = c.createRadialGradient(-r * 0.3, -r * 0.2, r * 0.1, 0, 0, r)
  g.addColorStop(0, '#c98a5e')
  g.addColorStop(1, '#4a2418')
  c.fillStyle = g
  c.strokeStyle = '#1d0f0c'
  c.lineWidth = r * 0.12
  c.beginPath()
  c.ellipse(0, r * 0.12, r * 0.72, r * 0.68, 0, 0, 7)
  c.fill()
  c.stroke()
  c.fillStyle = '#6b3825'
  c.fillRect(-r * 0.3, -r * 0.84, r * 0.6, r * 0.34)
  c.strokeRect(-r * 0.3, -r * 0.84, r * 0.6, r * 0.34)
  c.fillStyle = '#e7a13c'
  c.fillRect(-r * 0.7, r * 0.02, r * 1.4, r * 0.13)
  c.fillStyle = '#ffb03a'
  c.beginPath()
  c.moveTo(-r * 0.22, -r * 0.84)
  c.quadraticCurveTo(-r * 0.3, -r * 1.25, r * 0.04, -r * 1.6)
  c.quadraticCurveTo(r * 0.34, -r * 1.2, r * 0.22, -r * 0.84)
  c.fill()
  c.restore()
}
export function boomerang(c, x, y, r, a) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const [w, col] of [[0.5, '#21140f'], [0.36, '#8b5a35'], [0.1, '#e2b071']]) {
    c.lineWidth = r * w
    c.strokeStyle = col
    c.beginPath()
    c.moveTo(-r * 0.9, r * 0.55)
    c.quadraticCurveTo(-r * 0.1, -r * 0.9, r * 0.15, -r * 0.5)
    c.quadraticCurveTo(r * 0.5, -r * 0.1, r * 0.95, r * 0.5)
    c.stroke()
  }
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
let coat // tint of the armor being drawn
function leg(c, set, hip, foot, tilt) {
  const [knee, heel] = joint(hip, foot, 45, 46, -1)
  line(c, '#281e20', 15, hip, knee, heel)
  link(c, 'l' + (set + 3), hip, knee, 26, 11, 9, coat)
  link(c, 'l' + (set + 4), knee, heel, 21, 5, 6, coat)
  sprite(c, 'l' + (set + 5), heel.x, heel.y, 36, 23, tilt, 0.32, 0.52, coat)
}
function arm(c, set, base, target, angle, front, draw) {
  const [elbow, hand] = joint(base, target, 33, 34, angle === 0.7 ? -1 : 1)
  line(c, '#1e151a', 13, base, elbow, hand)
  link(c, 'l' + (set + 1), base, elbow, 21, 7, 8, coat)
  draw?.(hand)
  link(c, 'l' + (set + 2), elbow, hand, 19, 6, 7, coat)
  if (front) sprite(c, 'l' + set, base.x - 2, base.y + 2, 34, 36, angle, 0.51, 0.42, coat)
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
  // Gerilme oyundaki güçle aynı sayı. Bırakınca kiriş ileri sıçrar.
  const loosed = a.loosed > 0 ? a.loosed / 0.22 : 0
  const tremble = a.held > 1.1 ? sin(t * 60) * 0.02 : 0
  const tension = a.pose ? 0.78 : a.draw > 0 ? 0.42 + 0.62 * ease(a.draw) + tremble : loosed ? 0.3 - 0.35 * loosed : 0.34
  const hand = arm(c, set, front, move(front, ang, 57 + tension * 10), 0, false)
  const pull = move(notch, ang, 44 - 49 * tension)
  pull.y += 14
  const [stave, half] = bows[a.gear[3]] || bows[17]
  c.save()
  c.translate(hand.x, hand.y)
  c.rotate(ang)
  const anchor = point(
    (pull.x - hand.x) * cos(ang) + (pull.y - hand.y) * sin(ang),
    (pull.y - hand.y) * cos(ang) - (pull.x - hand.x) * sin(ang)
  )
  const n = half,
    u = -n * 0.33,
    v = u
  line(c, '#322821', 2, point(u, -n), anchor, point(v, n))
  line(c, '#f1e3c7', 0.85, point(u, -n), anchor, point(v, n))
  sprite(c, stave, 0, 0, 0, n * 2.06, 0, 0.64, 0.5)
  if (!loosed && !(a.cd > 0.05 && !a.draw)) {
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
    gearLook = looks[body] || looks[8]
  coat = gearLook.tint
  const boss = a.boss,
    set = gearLook.limbs
  const face =
    a.face ??
    (a.role === 'king' ? 5 : a.role === 'ally' ? [2, 3, 4, 1][a.id] : a.side ? [1, 3, 4, 2][a.id] : 0)
  const helmed = !!a.helmet
  const p = a.swing > 0 ? 1 - a.swing / a.span : 0
  const wait = false,
    heavy = a.powerStrike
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
  const [hx, hy, edge, shift, pitch, sink] = swing
    ? poseAt(a.motion, p)
    : [44, 26, 0.61, 0, 0, 0]
  const effort = heavy ? 1.18 : 1,
    lunge = swing ? sin(pi * sat((p - 0.215) * 1.34)) : 0
  const wind = a.draw > 0 ? a.draw * 0.5 : 0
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
  const cloth = a.cloth || '#b52022'
  c.save()
  c.translate(a.x, a.y)
  c.scale(z * a.dir, z)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  if (a.dead) {
    // Knocked off the feet with a small bounce, then the body lingers and fades.
    const age = a.deadAge || 0,
      death = ease(age * 3.1)
    c.globalAlpha *= 1 - ease((age - 1.1) / 0.5)
    const back = (a.fling || 0) * a.dir > 1 ? 1 : -1
    c.translate(0, -sin(pi * sat((age - 0.32) / 0.18)) * 7 - 9 * death)
    c.rotate(back * death * 1.5)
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
  const [guardArt, guardSize] = shields[a.gear[5]] || shields[50]
  const both = !a.bow && twoHanded.has(k) && !guard
  if (both) {
    // The shield rides on the back while both hands hold a heavy weapon.
    sprite(c, guardArt, torso.x - 21, torso.y + 12, 0, Math.min(84, guardSize * 0.8), -0.2, 0.5, 0.5)
  } else if (!a.bow) {
    const height = resting ? -108 : -115 - stance * 16 + sin(ph) * run * 6
    const ext = resting ? 41 : 42 + stance * 13 - run * (10 + cos(ph) * 10) - lunge * 19
    const hand = arm(c, set, far, point(ext + torso.x, height + squat * 0.42), 0, false)
    sprite(
      c,
      guardArt,
      hand.x,
      hand.y,
      (38 + stance * 19) * (guardSize < 50 ? 0.78 : guardSize > 100 ? 1.12 : 1),
      guardSize,
      guard ? 0.08 : -0.14,
      0.45,
      guardSize > 100 ? 0.36 : 0.43
    )
  }
  c.save()
  c.translate(pelvis.x, pelvis.y)
  c.rotate(theta)
  sprite(c, gearLook.torso, 0, -23, 55, 92, 0, 0.5, 0.5, coat)
  c.restore()
  c.save()
  c.translate(neck.x + 2, neck.y + 1)
  c.rotate(theta * 0.48 + (a.bow ? (a.aim || 0) * 0.34 : 0) + recoil * -0.26)
  sprite(c, 'h' + face, 0, 0, 0, face === 5 ? 40 : 37, 0, 0.46, 0.91)
  if (helmed) {
    const tinted = helmetTint[helmet]
    if (helmet === 16 || helmet === 32) sprite(c, 'g3', -4, -16, 43, 44, 0, 0.5, 0.5, tinted)
    else if (helmet === 14 || helmet === 33) sprite(c, 'g1', 1, -19, 43, 55, 0, 0.5, 0.5, tinted)
    else if (helmet === 15) sprite(c, 'g2', 1, -23, 37, 47)
    else if (helmet === 30) sprite(c, 'g4', 1, -21, 45, 58)
    else sprite(c, 'g0', 2, -20, 38, 29, 0, 0.5, 0.5, tinted)
  }
  c.restore()
  if (a.arrows)
    for (const q of a.arrows) {
      c.save()
      c.globalAlpha *= clamp(q.l * 2, 0, 1)
      c.translate(torso.x + (q.h > 118 ? 4 : 0), -q.h)
      c.scale(q.side, 1)
      c.rotate(q.r)
      line(c, '#2c1a12', 3.4, point(-44, 0), point(4, 0))
      line(c, '#e9dcc0', 5, point(-46, 0), point(-36, 0))
      c.restore()
    }
  if (a.bow) bow(c, a, point(neck.x, neck.y - 10), far, near, set, t, p, wait)
  else {
    const aim = clamp(a.strikeAim || 0, -0.87, 0.92)
    const pump = run * (1 - 0.7 * air)
    let angle = resting
      ? k === 3 || k === 7 || k === 61 || k === 66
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
    if (p && swing) ribbon(c, a, near, aim, p, k, heavy)
    const holding = (hand) => {
      if (!a.throwing)
        sprite(c, 'w' + k, hand.x, hand.y, 0, blade[k], angle, grip[k], handle[k])
    }
    if (both) {
      // Second hand sits lower on the shaft and is drawn behind the body.
      const low = move(target, angle + pi / 2, k === 7 ? 24 : 13)
      arm(c, set, far, low, 0, false)
    }
    arm(c, set, near, target, theta + 0.24 * (p ? 1 : 0), true, holding)
  }
  c.restore()
}

// Weapon trail. It re-reads the same curve the arm follows, so the ribbon is
// exactly where the edge has been during the last moments of the swing.
function ribbon(c, a, near, aim, p, k, heavy) {
  if (p < 0.38 || p > 0.74) return
  const reach = blade[k] * handle[k],
    from = Math.max(0.37, p - (heavy ? 0.17 : 0.13)),
    n = 30,
    path = []
  for (let i = 0; i <= n; i++) {
    const q = mix(from, p, i / n)
    const [hx, hy, edge] = poseAt(a.motion, q)
    const arc = aim * ease((q - 0.26) / 0.23) * (1 - ease((q - 0.59) / 0.22))
    const hand = point(near.x + hx * cos(arc) - hy * sin(arc), near.y + hy * cos(arc) + hx * sin(arc))
    const r = edge + arc - pi / 2
    // Crescent: full width at the blade, tapering to nothing at the tail.
    const inner = mix(0.95, heavy ? 0.4 : 0.55, (i / n) ** 0.8)
    path.push([move(hand, r, reach * 0.98), move(hand, r, reach * inner)])
  }
  const fade = 1 - ease((p - 0.6) / 0.14)
  const color = heavy ? '255,196,107' : gleam[k] || '255,250,232'
  c.save()
  if (a.motion === 2) {
    // A thrust leaves a narrow streak along the shaft instead of an arc.
    const [tip] = path[n],
      [back] = path[0]
    const len = Math.max(38, hypot(tip.x - back.x, tip.y - back.y) * 1.5),
      r = atan2(tip.y - near.y, tip.x - near.x)
    c.translate(tip.x, tip.y)
    c.rotate(r)
    const g = c.createLinearGradient(-len * 1.6, 0, 8, 0)
    g.addColorStop(0, 'rgba(' + color + ',0)')
    g.addColorStop(1, 'rgba(' + color + ',' + 0.75 * fade + ')')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(10, 0)
    c.lineTo(-len * 0.4, heavy || a.finisher ? 7 : 4)
    c.lineTo(-len * 1.6, 0)
    c.lineTo(-len * 0.4, heavy || a.finisher ? -7 : -4)
    c.fill()
  } else
    for (let i = 0; i < n; i++) {
      const [t0, b0] = path[i],
        [t1, b1] = path[i + 1]
      c.fillStyle = 'rgba(' + color + ',' + 0.66 * fade * ((i + 1) / n) ** 1.5 + ')'
      c.beginPath()
      c.moveTo(t0.x, t0.y)
      c.lineTo(t1.x, t1.y)
      c.lineTo(b1.x, b1.y)
      c.lineTo(b0.x, b0.y)
      c.fill()
    }
  c.restore()
}
