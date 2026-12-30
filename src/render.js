import { warrior, sprite, portrait, itemArt, boomerang, firepot } from './art.js'
import { Scene, glow, plan } from './scene.js'
import { surface } from './texture.js'
import { items, clamp } from './items.js'
import { RUNES } from './game.js'
import { blocked } from './physics.js'
const canvas = document.getElementById('scene')
const c = canvas.getContext('2d', { alpha: false })
const tau = Math.PI * 2
const ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))
let scene, sceneMatch
export let cam = { x: 1500, y: 600, z: 1.3 }
let quality = 1,
  slow = 0
export function size(W, q) {
  quality = q
  const w = Math.round(W * q),
    h = Math.round(720 * q)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  canvas.style.width = W + 'px'
  canvas.style.height = '720px'
}
export const width = () => canvas.width / quality
export function prepare(m) {
  scene = new Scene(m.base)
  scene.warm()
  sceneMatch = m
  cam = { x: 1500, y: 560, z: 0.72 }
}
export const toWorld = (p) => ({ x: (p.x - width() / 2) / cam.z + cam.x, y: (p.y - 360) / cam.z + cam.y })
function track(m, dt, aim, mobile, pad = 1) {
  const p = m.player,
    W = width()
  let x, y, z
  if (m.phase === 'intro') {
    // Önce arenanın tamamı, sonra oyuncuya iniş.
    const who = m.speaker?.a
    if (who && m.count > 3.5) {
      // Önce konuşana yaklaş.
      cam.x += (who.x + who.dir * 60 - cam.x) * (1 - Math.exp(-dt * 5))
      cam.y += (who.y - 60 - cam.y) * (1 - Math.exp(-dt * 5))
      cam.z += (1.55 - cam.z) * (1 - Math.exp(-dt * 4))
      return limit(m, W)
    }
    const k = ease((3.1 - m.count) / 2.6)
    const fit = Math.max(W / 3060, 0.42)
    cam.z = fit + (1.3 - fit) * k
    cam.x = 1500 + (p.x + 60 * p.dir - 1500) * k
    cam.y = 590 + (p.y - 110 - 590) * k
    limit(m, W)
    return
  }
  let focus = p
  z = 1.32
  if (m.phase === 'end') {
    focus = m.victim || p
    z = m.endTime < 1.6 ? 1.75 : 1.4
  } else if (p.dead) {
    focus = p.last?.a && !p.last.a.dead && p.deadAge > 0.7 ? p.last.a : p
    z = 1.4
  } else {
    if (p.draw > 0) z = 1.32 - 0.17 * ease(p.draw)
    const close = m.fighters.some((e) => e.team !== p.team && !e.dead && Math.abs(e.x - p.x) < 260 && Math.abs(e.y - p.y) < 120)
    if (close && !p.bow) z = 1.42
  }
  x = focus.x + (focus === p ? clamp(p.vx * 0.22, -90, 90) : 0)
  y = focus.y - 105 + (focus === p && p.vy > 500 ? 60 : 0)
  if (focus === p && aim && !p.dead) {
    const k = p.bow ? 0.34 : 0.16
    x += clamp((aim.x - p.x) * k, -230, 230)
    y += clamp((aim.y - p.y + 90) * k, -130, 130)
  } else if (focus === p && p.bow && p.draw > 0) {
    x += Math.cos(p.aim) * p.dir * 190 * p.draw
    y += Math.sin(p.aim) * 120 * p.draw
  }
  const k = 1 - Math.exp(-dt * (m.phase === 'end' ? 4 : 6.5))
  cam.x += (x - cam.x) * k
  cam.y += (y - cam.y) * k
  cam.z += (z - cam.z) * (1 - Math.exp(-dt * 3.6))
  // Telefonda dövüş, düğmelerin üstünde kalan boşlukta geçsin.
  if (mobile) {
    const up = (38 * pad) / cam.z
    cam.y += (y + up - cam.y) * k * 0.9 - (y - cam.y) * k * 0.9
    cam.x += ((14 * pad) / cam.z) * k
  }
  limit(m, W)
}
function limit(m, W) {
  const hw = W / 2 / cam.z,
    hh = 360 / cam.z,
    side = m.arena.open ? -180 : -30
  cam.x = hw * 2 > 3000 - side * 2 ? 1500 : clamp(cam.x, side + hw, 3000 - side - hw)
  cam.y = Math.min(cam.y, 1200 - hh)
}
const mask = surface(340, 300),
  mc = mask.getContext('2d')
function stamp(a, t, color, alpha, dx = 0) {
  mc.setTransform(1, 0, 0, 1, 0, 0)
  mc.globalCompositeOperation = 'source-over'
  mc.clearRect(0, 0, 340, 300)
  mc.translate(170 - a.x, 270 - a.y)
  warrior(mc, a, t, a.size)
  mc.setTransform(1, 0, 0, 1, 0, 0)
  mc.globalCompositeOperation = 'source-in'
  mc.fillStyle = color
  mc.fillRect(0, 0, 340, 300)
  c.save()
  c.globalAlpha = alpha
  c.drawImage(mask, a.x - 170 + dx, a.y - 270)
  c.restore()
}
function text(s, x, y, px, color, align = 'center', weight = 800, font = 'UI', outline = true) {
  c.font = `${weight} ${px}px ${font}`
  c.textAlign = align
  c.textBaseline = 'middle'
  if (outline) {
    c.lineJoin = 'round'
    c.lineWidth = Math.max(3, px * 0.2)
    c.strokeStyle = 'rgba(10,9,16,.85)'
    c.strokeText(s, x, y)
  }
  c.fillStyle = color
  c.fillText(s, x, y)
}
function round(x, y, w, h, r, fill, stroke) {
  c.beginPath()
  c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = 1.5
    c.stroke()
  }
}
function person(m, a, t, fast) {
  if (a.dead && a.deadAge > 1.6) return
  // Yere düşen gölge: yükseldikçe küçülür, nereye ineceğini gösterir.
  if (!a.dead) {
    let base = 1e4
    for (const [x, y, w] of [...m.arena.solids, ...m.arena.ledges]) if (y >= a.y - 4 && a.x > x - 8 && a.x < x + w + 8) base = Math.min(base, y)
    const d = base - a.y
    if (d < 420) {
      const k = 1 - d / 420
      c.fillStyle = `rgba(6,5,12,${0.5 * k})`
      c.beginPath()
      c.ellipse(a.x, base + 1, 46 * (0.5 + k * 0.5), 6 * k + 2, 0, 0, tau)
      c.fill()
    }
    c.save()
    c.globalAlpha = 0.75
    c.strokeStyle = a.color
    c.lineWidth = 2.5
    if (d < 6) {
      c.beginPath()
      c.ellipse(a.x, a.y + 1, 36, 6, 0, 0, tau)
      c.stroke()
    }
    c.restore()
  }
  if (a.dash > 0 && !fast) for (const k of [3, 2, 1]) stamp(a, t, a.color, 0.3 - k * 0.07, -a.rollDir * k * 30)
  for (const kind in a.dots)
    if (!a.dead && m.hitStop <= 0 && Math.random() < 0.14) m.sparks.push({ kind: 'mote', x: a.x + (Math.random() - 0.5) * 44, y: a.y - 20 - Math.random() * 110, vx: 0, vy: -40, size: 1.5, l: 0.45, full: 0.45, r: 0, color: kind === 'zehir' ? '#86e84f' : '#ff9440' })
  if (a.rage > 0 || a.wind > 0) {
    c.save()
    c.globalCompositeOperation = 'screen'
    glow(c, a.x, a.y - 78, 120, a.rage > 0 ? '#ff5a2c' : '#7fd2ff', 0.38 + 0.1 * Math.sin(t * 9))
    c.restore()
  }
  c.save()
  if (a.inv > 0 && !a.dead) c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 26)
  if (m.hitStop > 0 && a.hurt > 0.17) c.translate(Math.sin(t * 190) * 3.5, 0)
  warrior(c, a, t, a.size)
  c.restore()
  // Kısa ve hafif: rakip vurulduğunu belli etsin ama silinmesin.
  if (!a.dead && a.hurt > 0.155 && !fast) stamp(a, t, '#fff3dd', (a.hurt - 0.155) * 7)
}
function tag(m, a, t) {
  if (a.dead) return
  const y = a.y - 184 * (a.size / 0.79),
    me = a === m.player
  if (me) {
    c.fillStyle = a.color
    c.beginPath()
    const b = Math.sin(t * 4) * 3
    c.moveTo(a.x - 9, y - 6 + b)
    c.lineTo(a.x + 9, y - 6 + b)
    c.lineTo(a.x, y + 5 + b)
    c.fill()
    return
  }
  const w = 74
  round(a.x - w / 2 - 2, y - 2, w + 4, 9, 4, 'rgba(8,8,14,.8)')
  round(a.x - w / 2, y, (w * Math.max(0, a.hp)) / a.max, 5, 2, a.color)
  text(a.name, a.x, y - 12, 15, a.team === m.player.team ? '#bfe2ff' : a.champion ? '#ffd98a' : '#fff', 'center', 700)
  if (a.streak >= 3) {
    sprite(c, 'g2', a.x, y - 38, 0, 26)
    text(a.streak, a.x + 22, y - 36, 15, '#ffd564', 'center', 800)
  }
}
function shot(p, t) {
  if (p.trail.length > 3) {
    const n = p.trail.length / 2,
      tone = p.kind === 'ok' ? (p.power > 0.9 ? '255,236,190' : '220,225,235') : '255,220,170'
    for (let i = 1; i < n; i++) {
      c.strokeStyle = `rgba(${tone},${(0.5 * i) / n})`
      c.lineWidth = 0.8 + (2.6 * i) / n
      c.beginPath()
      c.moveTo(p.trail[i * 2 - 2], p.trail[i * 2 - 1])
      c.lineTo(p.trail[i * 2], p.trail[i * 2 + 1])
      c.stroke()
    }
  }
  c.save()
  c.translate(p.x, p.y)
  if (p.item === 42) boomerang(c, 0, 0, 24, p.spin)
  else if (p.item === 44) firepot(c, 0, 0, 17, p.spin * 0.6)
  else if (p.item === 41) sprite(c, 'w1', 0, 0, 0, 62, p.spin * 0.8)
  else if (p.item) sprite(c, p.item === 43 ? 'w63' : 'w5', 0, 0, 0, 44, Math.atan2(p.vy, p.vx) + Math.PI / 2)
  else {
    c.rotate(Math.atan2(p.vy, p.vx))
    arrow(p.bow)
  }
  c.restore()
}
function arrow(bow) {
  c.fillStyle = '#2b1911'
  c.fillRect(-58, -1.8, 58, 3.6)
  c.fillStyle = '#a87a4c'
  c.fillRect(-58, -1.2, 56, 1)
  c.fillStyle = bow === 23 ? '#e2483d' : bow === 19 ? '#dff4ff' : '#efe3ca'
  for (const s of [-1, 1]) {
    c.beginPath()
    c.moveTo(-60, 0)
    c.lineTo(-64, s * 6)
    c.lineTo(-50, s * 5)
    c.lineTo(-43, 0)
    c.fill()
  }
  c.fillStyle = '#e8edf2'
  c.beginPath()
  c.moveTo(9, 0)
  c.lineTo(-6, -5)
  c.lineTo(-3, 0)
  c.lineTo(-6, 5)
  c.fill()
}
function particle(p) {
  const k = clamp(p.l / p.full, 0, 1)
  c.save()
  c.translate(p.x, p.y)
  if (p.kind === 'ring') {
    const g = 1 - k * k
    c.globalAlpha = k * 0.75
    c.strokeStyle = p.color
    c.lineWidth = 1 + 6 * k
    c.beginPath()
    c.ellipse(0, 0, p.size * g, p.size * g * 0.15, 0, 0, tau)
    c.stroke()
  } else if (p.kind === 'flash') {
    c.rotate(p.r)
    c.globalAlpha = k
    c.fillStyle = p.color
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? p.size * 0.13 : p.size * (i % 4 ? 0.62 : 1) * (1.25 - k * 0.25)
      c.lineTo(Math.cos((i * tau) / 8) * r, Math.sin((i * tau) / 8) * r)
    }
    c.fill()
  } else if (p.kind === 'dust' || p.kind === 'mote') {
    const d = p.kind === 'dust'
    c.globalAlpha = k * (d ? 0.4 : 0.85)
    c.fillStyle = p.color
    c.beginPath()
    const r = d ? (15 - k * 9) * p.size : (0.8 + 2 * k) * p.size
    c.ellipse(0, 0, r, d ? r * 0.7 : r, 0, 0, tau)
    c.fill()
  } else if (p.kind === 'chip') {
    c.rotate(p.r)
    c.globalAlpha = clamp(k * 2.5, 0, 1)
    c.fillStyle = p.color
    c.beginPath()
    c.moveTo(-4 * p.size, -2 * p.size)
    c.lineTo(5 * p.size, -1)
    c.lineTo(1, 4 * p.size)
    c.fill()
  } else {
    c.rotate(Math.atan2(p.vy, p.vx))
    c.globalAlpha = clamp(k * 2, 0, 1)
    c.fillStyle = p.color
    const len = clamp(Math.hypot(p.vx, p.vy) * 0.045, 3, 26)
    c.fillRect(-len, -1, len, 0.9 + 1.6 * k)
  }
  c.restore()
}
function rune(m, t) {
  const [x, y] = m.arena.rune,
    r = m.rune
  c.save()
  c.translate(x, y)
  c.strokeStyle = r.kind ? RUNES[r.kind].color : 'rgba(255,230,180,.35)'
  c.lineWidth = 2
  c.beginPath()
  c.ellipse(0, -1, 38, 6, 0, 0, tau)
  c.stroke()
  if (r.kind) {
    const col = RUNES[r.kind].color
    c.globalCompositeOperation = 'screen'
    const g = c.createLinearGradient(0, 0, 0, -330)
    g.addColorStop(0, col + 'aa')
    g.addColorStop(1, col + '00')
    c.fillStyle = g
    c.fillRect(-17, -330, 34, 330)
    glow(c, 0, -62, 95, col, 0.7)
    c.globalCompositeOperation = 'source-over'
    c.translate(0, -62 + Math.sin(t * 2.6) * 6)
    c.rotate(Math.sin(t * 1.3) * 0.2)
    c.fillStyle = '#1a1420'
    c.strokeStyle = col
    c.lineWidth = 3
    c.beginPath()
    for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i * tau) / 6 + 0.52) * 23, Math.sin((i * tau) / 6 + 0.52) * 27)
    c.closePath()
    c.fill()
    c.stroke()
    c.beginPath()
    if (r.kind === 'can') {
      c.moveTo(-9, 0)
      c.lineTo(9, 0)
      c.moveTo(0, -9)
      c.lineTo(0, 9)
    } else if (r.kind === 'ofke') {
      c.moveTo(-7, 11)
      c.lineTo(2, -12)
      c.lineTo(-1, 0)
      c.lineTo(8, 0)
    } else {
      c.moveTo(-10, -5)
      c.quadraticCurveTo(4, -13, 9, -3)
      c.moveTo(-10, 5)
      c.quadraticCurveTo(4, -3, 9, 7)
    }
    c.stroke()
  } else if (r.next < 5) text(Math.ceil(r.next), 0, -40, 26, 'rgba(255,235,200,.8)')
  c.restore()
}
// Yay önizlemesi: yalnız ilk kısa bölüm görünür, gerisi senin elinde.
function guide(m, p) {
  const bow = items[p.gear[3]],
    v = p.st.velocity * (0.45 + 0.55 * p.draw),
    g = 900 * (bow.flat ? 0.3 : 1)
  let x = p.x + p.dir * (12 + Math.cos(p.aim) * 46) * 0.9,
    y = p.y - 128 * (p.size / 0.79) + Math.sin(p.aim) * 46
  const vx = Math.cos(p.aim) * p.dir * v,
    vy0 = Math.sin(p.aim) * v
  for (let i = 1; i < 9; i++) {
    const t = i * 0.036,
      nx = x + vx * t,
      ny = y + vy0 * t + 0.5 * g * t * t
    if (blocked(m.arena, x, y, nx, ny)) break
    c.globalAlpha = (1 - i / 9) * p.draw * 0.8
    c.fillStyle = p.draw >= 1 ? '#ffe3a0' : '#fff'
    c.beginPath()
    c.arc(nx, ny, 3.4 - i * 0.24, 0, tau)
    c.fill()
  }
  c.globalAlpha = 1
}
const verbs = { yakin: '⚔', ok: '➳', kafa: '◎', bıçak: '✦', cukur: '⬇', dusme: '⬇', zehir: '☠', yan: '♨' }
function hud(m, t, ui) {
  const W = width(),
    p = m.player,
    n = m.teams.length
  // Skor tablosu ekranın ortası: maçın hikâyesi bu.
  const bw = n > 2 ? 132 : 168,
    gap = 8,
    total = n * bw + (n - 1) * gap,
    x0 = W / 2 - total / 2,
    lead = m.leader()
  if (m.practice) {
    round(W / 2 - 250, 14, 500, 62, 12, 'rgba(10,11,20,.78)', '#e8bd6c88')
    text('ALIŞTIRMA', W / 2, 34, 19, '#ffe2a0', 'center', 800, 'UI', false)
    text(`Verdiğin hasar ${Math.round(p.damage)}　Kafa vuruşu ${m.practiceHeads || 0}　Hedefler sana vurmaz`, W / 2, 58, 16, '#e8dfcc', 'center', 600, 'UI', false)
  } else m.teams.forEach((q, i) => {
    const x = x0 + i * (bw + gap),
      y = 14,
      mine = q.id === p.team
    q.shown = q.shown ?? q.score
    if (q.shown !== q.score) {
      q.shown = q.score
      q.pop = t
    }
    const pop = q.pop ? Math.max(0, 1 - (t - q.pop) * 2.4) : 0
    round(x, y, bw, 50, 9, 'rgba(10,11,20,.78)', mine ? q.color : 'rgba(255,255,255,.12)')
    c.save()
    c.beginPath()
    c.rect(x, y, bw, 50)
    c.clip()
    c.fillStyle = q.color
    c.globalAlpha = 0.26 + pop * 0.5
    c.fillRect(x, y, (bw * q.score) / m.target, 50)
    c.restore()
    c.fillStyle = q.color
    c.fillRect(x + 6, y + 42, ((bw - 12) * q.score) / m.target, 3.5)
    text(mine ? 'SEN' + (q.size > 1 ? ' +' + (q.size - 1) : '') : q.size > 1 ? q.name : m.fighters.find((a) => a.team === q.id).name.split(' ').at(-1), x + 12, y + 22, 17, mine ? '#fff' : '#e6e2da', 'left', 700, 'UI', false)
    text(q.score, x + bw - 12, y + 22, 30 + pop * 14, q.color, 'right', 800, 'UI', false)
    if (lead === q) sprite(c, 'g2', x + bw - 58, y + 20, 0, 21)
  })
  const left = Math.max(0, m.limit - m.time)
  if (!m.practice) text(m.sudden ? 'ALTIN ÖLDÜRME' : `Hedef ${m.target}　${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, W / 2, 80, 17, m.sudden ? '#ffd564' : left < 30 ? '#ff9a80' : '#e8dfcc', 'center', 700)

  // Oyuncu
  const by = ui.mobile ? 16 : 640,
    bx = 18
  round(bx, by, 330, 64, 12, 'rgba(10,11,20,.74)', 'rgba(255,255,255,.1)')
  portrait(c, p.face, bx + 34, by + 32, 25)
  c.strokeStyle = p.color
  c.lineWidth = 3
  c.beginPath()
  c.arc(bx + 34, by + 32, 26, 0, tau)
  c.stroke()
  const hp = clamp(p.hp / p.max, 0, 1)
  p.ghost = Math.max(hp, (p.ghost ?? 1) - 0.006)
  round(bx + 72, by + 12, 246, 20, 5, '#1c1620')
  round(bx + 72, by + 12, 246 * p.ghost, 20, 5, '#e9d2a0')
  if (hp > 0) round(bx + 72, by + 12, Math.max(6, 246 * hp), 20, 5, hp < 0.3 ? '#ff4b3a' : '#e0463c')
  text(`${Math.max(0, Math.ceil(p.hp))} / ${p.max}`, bx + 195, by + 22.5, 14, '#fff', 'center', 800)
  round(bx + 72, by + 40, 246, 9, 4, '#141b22')
  round(bx + 72, by + 40, Math.max(3, (246 * p.energy) / p.st.stamina), 9, 4, p.shieldDown > 0 ? '#d8483a' : p.energy < 24 ? '#d08a3a' : '#4fc3b0')
  if (p.shieldDown > 0) text('Kalkan düştü', bx + 195, by + 44.5, 13, '#fff', 'center', 800)
  // Kuşanılanlar
  const slots = [
    [p.gear[0], !p.bow, ''],
    [p.gear[3], p.bow, ''],
    [p.gear[4], p.ammo > 0, p.ammo],
    [p.spare, p.gearCd <= 0, ''],
    [p.gear[5], !(p.shieldDown > 0) && !p.bow, ''],
  ]
  const iy = ui.mobile ? by : 640,
    ix = bx + 344
  if (ix + 320 < x0 - 10 || !ui.mobile)
    slots.forEach(([id, on, k], i) => {
      if (id == null) return
      const x = ix + i * 64
      round(x, iy + 4, 56, 56, 10, on ? 'rgba(60,48,30,.85)' : 'rgba(10,11,20,.6)', (i < 2 && on) || (i === 2 && on) ? '#e8bd6c' : 'rgba(255,255,255,.12)')
      c.globalAlpha = on ? 1 : 0.42
      itemArt(c, id, x + 28, iy + 32, 0.58)
      c.globalAlpha = 1
      if (k !== '') text(k, x + 47, iy + 48, 15, '#ffe2a0')
      if (!ui.mobile) text(['Q', 'Q', 'E', 'B', ''][i], x + 10, iy + 14, 12, '#cbb893', 'center', 700)
    })
  let bufx = ix + 5 * 64 + 6
  for (const [k, sec] of [['ofke', p.rage], ['ruzgar', p.wind]])
    if (sec > 0) {
      text(`${RUNES[k].name.split(' ')[0]} ${Math.ceil(sec)}`, bufx + 40, iy + 32, 18, RUNES[k].color)
      bufx += 90
    }
  // Öldürme akışı
  m.feed.forEach((f, i) => {
    const y = 26 + i * 30 + (ui.mobile ? 58 : 58)
    c.globalAlpha = clamp(f.t, 0, 1)
    c.font = '700 16px UI'
    const a = f.who?.name || '',
      b = f.whom.name,
      wb = c.measureText(b).width,
      wa = c.measureText(a).width
    round(W - 74 - wb - wa - 42, y - 13, wb + wa + 54, 26, 6, 'rgba(10,11,20,.62)')
    text(b, W - 62, y, 16, f.whom.color, 'right', 700, 'UI', false)
    text(verbs[f.verb] || '⚔', W - 76 - wb, y, 17, f.verb === 'kafa' ? '#ffd564' : '#fff', 'center', 700, 'UI', false)
    text(a, W - 90 - wb, y, 16, f.who?.color || '#fff', 'right', 700, 'UI', false)
    c.globalAlpha = 1
  })
  minimap(m, W, ui)
  if (ui.order) text('Emir: ' + ui.order, ui.mobile ? 18 : bx, ui.mobile ? 176 : 622, 17, '#bfe2ff', 'left', 700)
  banner(m, t, W)
  if (p.dead && m.phase === 'play') {
    c.fillStyle = 'rgba(20,4,8,.34)'
    c.fillRect(0, 0, W, 720)
    text(ui.fell ? ui.fell : 'Düştün', W / 2, 560, 25, '#ffd9cc', 'center', 700)
    text(`${Math.max(1, Math.ceil(p.dead))} sn sonra geri dönüyorsun`, W / 2, 594, 18, '#e8dccb', 'center', 600)
  } else if (hp < 0.3 && m.phase === 'play') {
    const g = c.createRadialGradient(W / 2, 360, 300, W / 2, 360, W * 0.62),
      a = 0.32 + 0.14 * Math.sin(t * 6)
    g.addColorStop(0, 'rgba(160,10,10,0)')
    g.addColorStop(1, `rgba(170,14,10,${a})`)
    c.fillStyle = g
    c.fillRect(0, 0, W, 720)
  }
  if (ui.hint && !p.dead && m.phase === 'play') {
    c.font = '700 19px UI'
    const w = c.measureText(ui.hint).width + 44
    round(W / 2 - w / 2, 112, w, 40, 20, 'rgba(12,12,20,.8)', '#e8bd6c88')
    text(ui.hint, W / 2, 133, 19, '#ffe9c2', 'center', 700, 'UI', false)
  }
}
function minimap(m, W, ui) {
  const w = ui.mobile ? 168 : 210,
    h = w * 0.395,
    x = ui.mobile ? 18 : W - w - 18,
    y = ui.mobile ? 88 : 720 - h - 16
  round(x - 5, y - 5, w + 10, h + 10, 8, 'rgba(10,11,20,.66)', 'rgba(255,255,255,.1)')
  plan(c, m.arena, x, y, w, h, 'rgba(180,172,160,.55)', 'rgba(230,218,196,.75)')
  const at = (a, b) => [x + (clamp(a, 0, 3000) * w) / 3000, y + (clamp(b, 0, 1180) * h) / 1190]
  if (m.rune.kind) {
    const [px, py] = at(...m.arena.rune)
    c.fillStyle = RUNES[m.rune.kind].color
    c.beginPath()
    c.arc(px, py - 4, 4.5, 0, tau)
    c.fill()
  }
  for (const a of m.fighters) {
    if (a.dead) continue
    const [px, py] = at(a.x, a.y - 60)
    c.fillStyle = a.color
    c.beginPath()
    c.arc(px, py, a === m.player ? 5 : 4, 0, tau)
    c.fill()
    if (a === m.player) {
      c.strokeStyle = '#fff'
      c.lineWidth = 1.6
      c.stroke()
    }
  }
}
// Kısa, büyük, sıraya giren duyurular.
const queue = []
let now = null
export function announce(title, sub = '', color = '#fff', time = 1.4, size = 62) {
  if (queue.length > 2) queue.shift()
  queue.push({ title, sub, color, time, size })
}
export function clearBanners() {
  queue.length = 0
  now = null
}
function banner(m, t, W) {
  if (m.phase === 'intro') {
    const say = m.speaker
    if (say && m.count > 3.5) {
      const w = Math.min(880, W - 80),
        x = W / 2 - w / 2
      round(x, 500, w, 132, 16, 'rgba(10,10,18,.88)', say.a.color)
      portrait(c, say.a.face, x + 72, 566, 48)
      text(say.a.name, x + 140, 535, 24, '#ffd98a', 'left', 700, 'King', false)
      c.font = '600 22px UI'
      const words = say.text.split(' '),
        shown = Math.floor(Math.max(0, m.introTime - m.count - 0.3) * 34)
      let line = '',
        y = 573,
        used = 0
      for (const q of [...words, null]) {
        if (q === null || c.measureText(line + q).width > w - 180) {
          text(line.slice(0, Math.max(0, shown - used)), x + 140, y, 22, '#fff', 'left', 600, 'UI', false)
          used += line.length
          y += 32
          line = ''
        }
        if (q) line += q + ' '
      }
      text('Geçmek için dokun', x + w - 18, 612, 14, '#b9ad9a', 'right', 600, 'UI', false)
      return
    }
    const n = Math.ceil(m.count),
      k = 1 - (m.count % 1)
    if (n <= 3) text(n, W / 2, 330, 150 - 40 * ease(k * 3), `rgba(255,228,170,${1 - k * 0.6})`, 'center', 700, 'King')
    text(m.format.join(' v '), W / 2, 130, 44, '#fff', 'center', 700, 'King')
    text(`${m.arena.name}　·　${m.target} öldürmeye ilk ulaşan kazanır`, W / 2, 174, 22, '#ffe0a6', 'center', 700)
    return
  }
  if (!now && queue.length) now = { ...queue.shift(), start: t }
  if (!now) return
  const age = t - now.start
  if (age > now.time || (queue.length && age > 0.7)) {
    now = null
    return
  }
  const pop = age < 0.14 ? 1.5 - 0.5 * ease(age / 0.14) : 1,
    a = Math.min(1, age * 9, (now.time - age) * 4)
  c.save()
  c.globalAlpha = clamp(a, 0, 1)
  c.translate(W / 2, 208)
  c.scale(pop, pop)
  text(now.title, 0, 0, now.size, now.color, 'center', 700, 'King')
  if (now.sub) text(now.sub, 0, now.size * 0.72, 21, '#fff1d8', 'center', 700)
  c.restore()
}
function outside(m, W) {
  for (const a of m.fighters) {
    if (a.dead || a === m.player) continue
    const x = (a.x - cam.x) * cam.z + W / 2,
      y = (a.y - 90 - cam.y) * cam.z + 360
    if (x > -20 && x < W + 20 && y > -30 && y < 750) continue
    const px = clamp(x, 34, W - 34),
      py = clamp(y, 118, 600),
      r = Math.atan2(y - py, x - px)
    c.save()
    c.translate(px, py)
    c.fillStyle = 'rgba(10,11,20,.75)'
    c.beginPath()
    c.arc(0, 0, 19, 0, tau)
    c.fill()
    c.strokeStyle = a.color
    c.lineWidth = 2.5
    c.stroke()
    portrait(c, a.face, 0, 0, 16)
    c.rotate(r)
    c.fillStyle = a.color
    c.beginPath()
    c.moveTo(31, 0)
    c.lineTo(21, -7)
    c.lineTo(21, 7)
    c.fill()
    c.restore()
  }
}
function crosshair(p, ui) {
  if (!ui.pointer) return
  const { x, y } = ui.pointer
  c.save()
  c.translate(x, y)
  const hit = p.marker > 0
  c.strokeStyle = hit ? '#ffd564' : '#fff'
  c.lineWidth = 2
  c.shadowColor = '#000'
  c.shadowBlur = 4
  if (p.bow) {
    const r = 23 - 14 * p.draw
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.stroke()
    if (p.draw > 0) {
      c.strokeStyle = p.draw >= 1 ? '#ffd564' : '#ffffffaa'
      c.lineWidth = 4
      c.beginPath()
      c.arc(0, 0, r + 6, -Math.PI / 2, -Math.PI / 2 + tau * p.draw)
      c.stroke()
    }
    c.fillStyle = '#fff'
    c.fillRect(-1.5, -1.5, 3, 3)
  } else
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      c.beginPath()
      c.moveTo(6, 0)
      c.lineTo(14, 0)
      c.stroke()
    }
  if (hit) {
    c.rotate(tau / 8)
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4)
      c.beginPath()
      c.moveTo(9, 0)
      c.lineTo(20, 0)
      c.stroke()
    }
  }
  c.restore()
}
export function paint(m, t, dt, ui) {
  if (sceneMatch !== m) prepare(m)
  // Yavaş telefonda önce süslerden kısılır.
  slow = slow * 0.95 + (dt > 0.026 ? 1 : 0) * 0.05
  const fast = slow > 0.6
  track(m, Math.min(dt, 0.05), ui.aim, ui.mobile, ui.pad)
  const W = width(),
    j = ui.shake ? m.shake : 0
  m.view = { x0: cam.x - W / 2 / cam.z, x1: cam.x + W / 2 / cam.z, y0: cam.y - 360 / cam.z, y1: cam.y + 360 / cam.z }
  const v = { x: cam.x + (j * Math.cos(430 * t)) / cam.z, y: cam.y + (j * Math.sin(318 * t)) / cam.z, z: cam.z }
  c.setTransform(quality, 0, 0, quality, 0, 0)
  scene.back(c, v, W, t)
  c.save()
  c.translate(W / 2, 360)
  c.scale(v.z, v.z)
  c.translate(-v.x, -v.y)
  scene.play(c, v, W, t)
  scene.moving(c, m, t)
  if (!m.practice) rune(m, t)
  for (const p of m.pools) {
    c.save()
    c.globalCompositeOperation = 'screen'
    glow(c, p.x, p.y - 12, p.r * 1.5, '#ff6a1e', 0.55 * clamp(p.t, 0, 1) + 0.08 * Math.sin(t * 17))
    c.restore()
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9,
        h = (26 + 18 * Math.sin(t * 11 + i * 2.3)) * clamp(p.t * 1.5, 0, 1) * (1 - Math.abs(u - 0.5))
      c.fillStyle = i % 2 ? '#ff8a2c' : '#ffc64a'
      c.beginPath()
      const fx = p.x + (u - 0.5) * p.r * 2
      c.moveTo(fx - 11, p.y + 2)
      c.quadraticCurveTo(fx - 8, p.y - h * 0.7, fx + Math.sin(t * 9 + i) * 5, p.y - h)
      c.quadraticCurveTo(fx + 9, p.y - h * 0.6, fx + 11, p.y + 2)
      c.fill()
    }
  }
  for (const p of m.stuck) {
    c.save()
    c.globalAlpha = clamp(p.l, 0, 1)
    c.translate(p.x, p.y)
    if (p.item) sprite(c, p.item === 41 ? 'w1' : p.item === 43 ? 'w63' : 'w5', 0, 0, 0, p.item === 41 ? 56 : 42, p.r + Math.PI / 2, 0.5, 0.2)
    else {
      c.rotate(p.r)
      arrow(p.bow)
    }
    c.restore()
  }
  const order = [...m.fighters].sort((a, b) => (a === m.player) - (b === m.player) || (b.dead > 0) - (a.dead > 0))
  const hw = W / 2 / v.z + 130
  for (const a of order) if (Math.abs(a.x - v.x) < hw) person(m, a, t + a.id * 1.7, fast)
  for (const p of m.shots) shot(p, t)
  if (m.player.bow && m.player.draw > 0) guide(m, m.player)
  for (const p of m.sparks) particle(p)
  for (const a of order) if (Math.abs(a.x - v.x) < hw) tag(m, a, t)
  for (const l of m.labels) {
    c.globalAlpha = clamp(l.l * 4, 0, 1)
    const pop = l.big ? 1 + 0.5 * clamp((l.l / l.full - 0.82) * 5, 0, 1) : 1
    text(l.txt, l.x, l.y, (l.big ? 23 : 19) * pop, l.color)
    c.globalAlpha = 1
  }
  c.restore()
  scene.over(c, v, W, t)
  outside(m, W)
  crosshair(m.player, ui)
  hud(m, t, ui)
}
