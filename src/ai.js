import { items, clamp, twoHanded } from './items.js'
import { blocked, HW, TALL } from './physics.js'
import { navigation, route, surfaceAt } from './nav.js'
// Rakipler oyuncunun bastığı tuşların aynısını üretir. Gizli hız ya da hasar yok;
// ustalık (skill) yalnız tepki süresini, nişanı ve karar kalitesini değiştirir.
export function think(m, a, dt) {
  if (a.dummy) return dummy(m, a, dt)
  const b = a.brain,
    R = m.rnd,
    sty = a.style,
    c = { move: 0, jumpHeld: true }
  const nav = navigation(m.base, a.st.speed, a.st.air, m.gateShut)
  for (const k of ['pick', 'mood', 'react', 'release', 'plan', 'still', 'guard', 'wait']) b[k] = Math.max(0, (b[k] || 0) - dt)

  const here = a.grounded ? surfaceAt(nav.list, a.x, a.y) : null
  if (here) b.home = here
  if (!b.pick || !b.foe || b.foe.dead) {
    b.pick = 0.5 + R() * 0.5
    b.foe = choose(m, a, b.foe, a.mate ? m.order : 0)
  }
  const foe = b.foe
  if (!b.mood) {
    b.mood = 3 + R() * 4
    b.archer = R() < 0.2 + a.taste * 0.65
  }
  if (!foe) return finishMove(m, a, b, c, nav, here, null)
  const dx = foe.x - a.x,
    dy = foe.y - a.y,
    far = Math.hypot(dx, dy)
  // Hedefin ekranında değilse ateş yok, sadece yaklaş. Yeni gördüyse önce tepki süresi geçer.
  const clear = m.onScreen(a, foe) && !blocked(m.arena, a.x, a.y - 122, foe.x, foe.y - 90)
  b.seen = clear ? (b.seen || 0) + dt : 0
  const noticed = b.seen > 0.18 + (1 - a.skill) * 0.45
  // Kalkanı bana dönük mü? Öyleyse açık yer kafa ya da bacak.
  const shielded = m.shieldUp(foe) && !twoHanded.has(foe.gear[0]) && foe.dir === -Math.sign(dx)
  const reach = a.st.reach
  c.aimX = foe.x
  c.aimY = foe.y - 80

  // Silah seçimi: uzak ve açıksa yay, dibindeyse yakın silah.
  const wantBow = far > (b.archer ? 190 : 320) && clear && far < 1250 && !(a.hp < a.max * 0.3 && !b.archer)
  if (!a.draw && !a.swing && wantBow !== a.bow && !(a.swapCd > 0) && !b.wait) {
    c.swap = true
    b.wait = 0.5
  }

  // Gelen ok ve savrulan silaha tepki.
  if (!b.react) {
    b.react = 0.12 + (1 - a.skill) * 0.28
    const arrow = m.shots.find((p) => p.team !== a.team && Math.sign(p.vx) === Math.sign(a.x - p.x) && Math.abs(p.x - a.x) < 420 && Math.abs(p.y + (p.vy * Math.abs(a.x - p.x)) / Math.abs(p.vx || 1) - a.y + 80) < 110)
    const blow = m.fighters.find((e) => e.team !== a.team && !e.dead && e.swing > 0 && e.contact > 0.04 && Math.abs(e.y - a.y) < 110 && Math.abs(e.x - a.x) < e.st.reach + 50 && Math.sign(a.x - e.x) === e.lockDir)
    const threat = arrow?.a || blow
    if (threat && R() < (0.12 + a.skill * 0.62) * (sty.guard || 1)) {
      const heavy = blow?.powerStrike
      if ((heavy || a.bow || a.energy < 20) && a.energy > 34 && R() < 0.6 * (sty.dash || 1)) {
        c.dash = true
        b.dodge = heavy || R() < 0.5 ? Math.sign(a.x - threat.x) || 1 : Math.sign(threat.x - a.x) || 1
        b.dodgeTime = 0.2
      } else if (!a.bow && !a.swing) {
        b.guard = 0.22 + R() * 0.25
        b.threat = threat
      } else if (arrow && a.grounded && R() < 0.5) c.jump = true
    }
  }
  if (b.guard > 0 && !a.bow) {
    c.block = true
    if (b.threat && !b.threat.dead) c.aimX = b.threat.x
  }

  if (a.bow) {
    const lead = aimAt(a, foe, a.skill, b, dt, R, shielded)
    c.aimX = a.x + Math.cos(lead) * 300 * (Math.sign(dx) || 1)
    c.aimY = a.y - 122 + Math.sin(lead) * 300
    if (clear && far < 1300) {
      if (!a.draw && !b.release && a.cd <= 0 && noticed) {
        b.full = 0.72 + R() * 0.28
        b.hold = (1 - a.skill) * 0.35 * R()
        c.attack = true
      } else if (a.draw > 0) {
        c.attack = a.draw < b.full || (b.hold -= dt) > 0
        if (!c.attack) b.release = 0.12 + (1 - a.skill) * 1.5 * R()
      }
    } else if (a.draw > 0) c.block = true // görüş kapandı: oku indir
    if (far < 170 && a.energy > 40 && R() < dt * 2) c.dash = true
  } else if (!c.block) {
    const inReach = Math.abs(dx) < reach + 8 && Math.abs(dy) < 95
    if (inReach && a.cd <= 0 && !a.swing && !b.wait && !blocked(m.arena, a.x, a.y - 80, foe.x, foe.y - 70)) {
      c.attackHit = c.attack = true
      b.heavy = a.energy > 30 && (foe.block || foe.stun > 0.3 ? R() < 0.75 : R() < (shielded ? 0.45 : 0.2) * (sty.heavy || 1))
      if (shielded && R() < a.skill * 0.45) c.aimY = foe.y - 150
      b.wait = (1 - a.skill) * (0.14 + R() * 0.6)
    } else if (a.swing > 0) c.attack = b.heavy
    // Aradaki mesafe fırlatmalık için uygunsa.
    if (a.ammo > 0 && far > 190 && far < 620 && clear && noticed && R() < dt * (0.5 + a.skill)) {
      c.toss = true
      c.aimY = foe.y - 86 - far * 0.05
    }
    if (a.spare != null && a.hp < a.max * 0.4 && R() < dt * 0.4) c.armor = true
  }
  return finishMove(m, a, b, c, nav, here, foe, clear, far, reach)
}
function dummy(m, a, dt) {
  const p = m.player,
    b = a.brain
  if (a.hp < a.max && a.calm > 2.5) a.hp = a.max
  a.energy = Math.max(a.energy, 20)
  if (a.dummy === 'dur') return { move: 0, aimX: p.x, aimY: a.y - 80 }
  b.walk = b.walk || 1
  const nav = navigation(m.base, a.st.speed, a.st.air, m.gateShut),
    s = a.grounded && surfaceAt(nav.list, a.x, a.y)
  if (s && (a.x > s.b - 50 || a.x < s.a + 50)) b.walk = a.x > (s.a + s.b) / 2 ? -1 : 1
  return { move: b.walk * 0.55 }
}
function choose(m, a, old, order) {
  let best,
    top = -1e9
  const lead = m.leader()
  for (const e of m.foes(a)) {
    const d = Math.hypot(e.x - a.x, (e.y - a.y) * 1.6)
    let s = -d + (e === old ? 130 : 0) + (1 - e.hp / e.max) * 260 + (a.revenge === e ? 170 : 0) + (lead?.id === e.team ? 140 : 0) + (e.inv > 0 ? -400 : 0)
    if (order === 1) s -= Math.hypot(e.x - m.player.x, e.y - m.player.y) * 1.2
    if (order === 2 && m.player.focus === e) s += 900
    // Aynı takımdan ikinci kişi başka hedef arar.
    if (order !== 2) for (const f of m.fighters) if (f !== a && f.team === a.team && f.brain.foe === e) s -= 150
    if (s > top) {
      top = s
      best = e
    }
  }
  return best
}
// Yerçekimini ve hedefin hareketini hesaba katan nişan açısı, ustalığa göre hatalı.
function aimAt(a, foe, skill, b, dt, R, shielded) {
  const bow = items[a.gear[3]],
    v = bow.velocity * (0.45 + 0.55 * Math.max(0.75, a.draw || 1)),
    g = 900 * (bow.flat ? 0.3 : 1)
  if (!b.aimSet || (b.aimSet -= dt) <= 0) {
    b.aimSet = 0.5 + R() * 0.5
    b.error = (R() + R() - 1) * (0.03 + (1 - skill) ** 2 * 0.24)
    const q = R()
    b.head = q < 0.02 + skill * (shielded ? 0.26 : 0.2)
    b.low = shielded && !b.head && R() < 0.15 + skill * 0.6
  }
  const y0 = a.y - 128
  let t = Math.abs(foe.x - a.x) / v,
    r = 0
  for (let i = 0; i < 3; i++) {
    const x = foe.x + foe.vx * t * (0.3 + skill * 0.65),
      y = foe.y - (b.head ? 136 : b.low ? 32 : 66) + (foe.grounded ? 0 : foe.vy * t * 0.5)
    const dx = Math.max(20, Math.abs(x - a.x)),
      dy = y - y0
    r = Math.atan2(dy - 0.5 * g * t * t, dx)
    t = dx / (v * Math.max(0.2, Math.cos(r)))
  }
  return clamp(r + b.error, -1.4, 1.4)
}
function finishMove(m, a, b, c, nav, here, foe, clear, far, reach) {
  const R = m.rnd
  if (b.dodgeTime > 0) {
    b.dodgeTime -= 1 / 90
    c.move = b.dodge
    return c
  }
  // Havadayken plandaki zıplamayı bitir.
  if (!a.grounded) {
    const l = b.link
    if (l) {
      b.flight += 1 / 90
      if (b.flight < l.hold) c.move = l.dir
      if (l.twice && a.vy > -60 && a.spring > 0) c.jump = true
      // Savrulduysa hedefe doğru düzelt.
      if (a.shoved > 0 || b.lost) {
        b.lost = true
        c.move = Math.sign(l.land - a.x)
        if (a.vy > 100 && a.spring > 0) c.jump = true
      }
    } else {
      const near = nearest(nav, a)
      c.move = near ? Math.sign(near - a.x) : foe ? Math.sign(foe.x - a.x) : 0
      if (a.vy > 260 && a.spring > 0 && m.arena.pits.length) c.jump = true
    }
    if (foe && !a.bow && a.vy > 200 && foe.y > a.y + 30 && Math.abs(foe.x - a.x) < 70 && foe.y - a.y < 210 && !a.swing) {
      c.attackHit = c.attack = true
      c.aimX = foe.x
      c.aimY = foe.y
    }
    return c
  }
  b.link = null
  b.lost = false
  if (!here) {
    const near = nearest(nav, a)
    c.move = near ? Math.sign(near - a.x) : 0
    return c
  }
  // Nereye: rün parladıysa ve yakınsa rün, yoksa hedef.
  let gx, gs
  const rune = m.rune.kind
  if (rune && b.runeKind !== rune + m.rune.next) {
    b.runeKind = rune + m.rune.next
    b.wantsRune = R() < 0.35 + a.skill * 0.3 || a.hp < a.max * 0.5
  }
  if (rune && b.wantsRune && (!foe || far > 200)) {
    gx = m.arena.rune[0]
    gs = surfaceAt(nav.list, gx, m.arena.rune[1])
  } else if (foe) {
    const fs = surfaceAt(nav.list, foe.x, foe.y) || foe.brain.home || b.foeHome
    if (surfaceAt(nav.list, foe.x, foe.y)) b.foeHome = fs
    gs = fs && nav.list[fs.id]
    gx = foe.x
  }
  // Oyuncunun emri: yanında kal ya da tepeyi tut. Dibine giren rakiple yine dövüşür.
  if (a.mate && m.order && m.order !== 2 && !(foe && far < 300)) {
    const p = m.player
    const to = m.order === 3 ? { x: m.arena.rune[0] + (a.id % 2 ? 60 : -60), y: m.arena.rune[1] } : p.dead ? null : p
    const ps = to && (surfaceAt(nav.list, to.x, to.y) || (m.order === 1 && b.lead))
    if (ps && nav.list[ps.id]) {
      b.lead = ps
      if (Math.abs(to.x - a.x) > (m.order === 1 ? 130 : 26) || ps.id !== here.id) {
        gs = nav.list[ps.id]
        gx = to.x
        b.duty = true
      } else {
        c.move = 0
        return c
      }
    }
  } else b.duty = false
  if (!gs) gs = here
  // Yayla iyi görüş varsa koşturma: mesafeyi koru, sağa sola kay.
  if (a.bow && clear && foe && far > 200 && !b.duty) {
    if (!b.still) {
      b.still = 0.5 + R() * 0.9
      b.drift = R() < 0.35 ? 0 : R() < 0.5 ? -1 : 1
    }
    c.move = safe(here, a, b.drift)
    if (far > 1000) c.move = safe(here, a, Math.sign(foe.x - a.x))
    if (!(rune && b.wantsRune)) return c
  }
  if (gs.id === here.id) {
    const dx = gx - a.x
    if (foe && !a.bow && gx === foe.x) {
      const want = reach * 0.72
      c.move = Math.abs(dx) > want ? Math.sign(dx) : Math.abs(dx) < 40 ? -Math.sign(dx) : 0
      if (Math.abs(dx) > 330 && a.energy > 70 && R() < 0.012 * (0.5 + a.skill) * (a.style.dash || 1)) c.dash = true
      if (!b.wait && Math.abs(dx) < 200 && R() < 0.004 * (a.style.jump || 1) ** 2) c.jump = true
    } else if (a.bow && far < 260) c.move = safe(here, a, -Math.sign(dx))
    else c.move = Math.abs(dx) > 16 ? Math.sign(dx) : 0
    c.move = safe(here, a, c.move)
    return c
  }
  if (!b.path || !b.plan || b.path.goal !== gs.id || b.path.from !== here.id) {
    const r = route(nav, here.id, a.x, gs.id, gx)
    b.plan = 0.7 + R() * 0.3
    b.path = { from: here.id, goal: gs.id, link: r?.links[0] }
  }
  const l = b.path.link
  if (!l) return c
  const dx = l.x - a.x
  // Kenardan yürüyerek inme: kenara gelince durma, devam et.
  if (!l.jump && !l.drop && dx * l.dir < 20) {
    b.link = l
    b.flight = 0
    c.move = l.dir
    c.block = false
    return c
  }
  if (Math.abs(dx) > 9) {
    c.move = Math.sign(dx) * (Math.abs(dx) < 26 ? 0.45 : 1)
    b.stuck = (b.stuck || 0) + 1 / 90
    if (b.stuck > 3.5) {
      b.stuck = 0
      c.jump = true
    }
    return c
  }
  b.stuck = 0
  if (a.swing > 0 || a.draw > 0 || a.stun > 0) return c
  b.link = l
  b.flight = 0
  c.block = false
  c.dash = false
  c.move = l.dir
  if (l.jump) c.jump = true
  if (l.drop) c.down = true
  return c
}
const safe = (s, a, dir) => (a.x + dir * 46 < s.a || a.x + dir * 46 > s.b ? 0 : dir)
function nearest(nav, a) {
  let best = null,
    d = 1e9
  for (const s of nav.list) {
    if (s.y < a.y - 6) continue
    const x = clamp(a.x, s.a + 24, s.b - 24),
      e = Math.abs(x - a.x) * 1.6 + (s.y - a.y) * 0.5
    if (e < d) {
      d = e
      best = x
    }
  }
  return best
}
