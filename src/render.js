import { warrior, images, sprite, portrait } from './art'
import { scenery, shore, finishLight, fighter } from './world'
import { ground, breaks } from './battle'
import { clamp, tracks, mission, itemNames } from './data'
const c = document.querySelector('#scene').getContext('2d')
let cache,
  arena = -1
const paper = '#fff2d1',
  gold = '#ffd182',
  shade = '#0b0e18'
function box(x, y, w, h, col) {
  c.fillStyle = col
  c.fillRect(x, y, w, h)
}
function rect(x, y, w, h, col) {
  c.strokeStyle = col
  c.lineWidth = 1
  c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
}
function label(txt, x, y, size = 19, col = paper, align = 'center', font = 'UI') {
  c.font = '800 ' + size + 'px ' + font
  c.textAlign = align
  c.lineJoin = 'round'
  c.fillStyle = col
  c.strokeStyle = '#0b0c16bf'
  c.lineWidth = 4
  c.strokeText(txt, x, y)
  c.fillText(txt, x, y)
}
function fade(ctx, y, h, a, b) {
  let g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  ctx.fillStyle = g
  ctx.fillRect(640 - ctx.canvas.width / 2, y, ctx.canvas.width, h)
}

export function clear() {
  c.clearRect(0, 0, 1280, 720)
}
const tau = 2 * Math.PI
function oval(x, y, w, h, col, stroke) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, tau)
  c.fillStyle = col
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = 2
    c.stroke()
  }
}
function motes(t, map) {
  c.fillStyle = ['#ffda8e', '#ff9d52', '#e4f9ff', '#ff803f', '#ffa39e'][map]
  for (let i = 0; i < 56; i++) {
    const x = (i * 417 + Math.cos(t + i) * 15 + 40 + t * 9) % 1280,
      y = (i * 331 + t * (13 + (i % 22))) % 720
    c.globalAlpha = 0.45 + 0.3 * Math.sin(i + t * 2)
    c.fillRect(x, map === 2 || map === 3 ? y : 720 - y, 1 + (i % 4), 1 + (i % 3))
  }
  c.globalAlpha = 1
}
function shadow(a, z) {
  for (let i = 0; i < 5; i++) oval(a.x, a.y, (62 - i * 9) * z, (8 - i) * z, '#0b071237')
}
export function menu(t, actor, items, map = 0) {
  clear()
  if (actor) {
    shadow(actor, actor.z)
    warrior(c, actor, t, actor.z)
  }
  for (const a of items) warrior(c, a, t, a.z)
  motes(t, map)
}
export function aimWorld(b, aim) {
  const v = b.cam
  return v ? { x: (aim.x - v.x) / v.z, y: (aim.y - v.y) / v.z } : aim
}
function camera(b, t, mobile) {
  const hero = b.player
  const z = mobile ? 0.905 : 0.94
  const forward = clamp(hero.stepSpeed * 0.55, -118, 145)
  const half = c.canvas.width / 2
  const center = clamp(hero.x + forward, half / z, b.width - half / z)
  const tx = half - center * z,
    ty = (mobile ? 453 : 504) - ground * z + Math.max(0, (ground - hero.y) * z - (mobile ? 101 : 145))
  const v = (b.cam ??= { x: tx, y: ty, z, t })
  const delta = 1 - Math.exp(-Math.min(0.09, t - v.t) * 9)
  v.z += (z - v.z) * delta
  v.x += (tx - v.x) * delta
  v.y += (ty - v.y) * delta
  v.t = t
  return v
}
function particle(p) {
  const k = clamp(p.l / p.full, 0, 1)
  c.save()
  c.translate(p.x, p.y)
  if (p.kind === 'ring') {
    // Flat shockwave hugging the ground.
    const grow = 1 - k * k
    c.globalAlpha = k * 0.7
    c.strokeStyle = p.color
    c.lineWidth = 1 + 6 * k
    c.beginPath()
    c.ellipse(0, 0, p.size * grow, p.size * grow * 0.13, 0, 0, tau)
    c.stroke()
  } else if (p.kind === 'flash') {
    // Four thin points, gone within a tenth of a second.
    c.rotate(p.r)
    c.globalAlpha = k
    c.fillStyle = p.color
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? p.size * 0.13 : p.size * (i % 4 ? 0.62 : 1) * (1.25 - k * 0.25)
      c.lineTo(Math.cos((i * tau) / 8) * r, Math.sin((i * tau) / 8) * r)
    }
    c.fill()
  } else if (p.kind === 'dust') {
    c.globalAlpha = k * 0.42
    oval(0, 0, (13 - k * 8) * p.size, (9 - k * 6) * p.size, p.color)
  } else if (p.kind === 'mote') {
    c.globalAlpha = k * 0.85
    oval(0, 0, 0.7 + 1.7 * k * p.size, 0.7 + 1.7 * k * p.size, p.color)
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
    const len = clamp(Math.hypot(p.vx, p.vy) * 0.04, 3, 22)
    box(-len, -1, len, 0.8 + 1.4 * k, p.color)
  }
  c.restore()
}
function stage(b, t, v) {
  scenery(c, b, t, v)
  c.save()
  const j = b.s.shake ? b.shake * 0.56 : 0
  c.translate(v.x + j * Math.cos(430 * t), v.y + j * Math.sin(318 * t))
  c.scale(v.z, v.z)
  const order = b.fighters.filter((a) => a !== b.player)
  order.push(b.player)
  for (const a of order) {
    if (a.dead > 0 && a.dead < 0.62) continue
    if (a.x * v.z + v.x < -165 || a.x * v.z + v.x > c.canvas.width + 165) continue
    fighter(c, b, a, t)
  }
  for (const p of b.stuck) {
    c.save()
    c.globalAlpha = clamp(p.l, 0, 1)
    c.translate(p.x, p.y)
    c.rotate(p.r)
    box(-40, -1.5, 44, 3, '#3a261c')
    box(-42, -3, 10, 6, paper)
    c.restore()
  }
  for (const p of b.shots) {
    const r = Math.atan2(p.vy, p.vx)
    if (p.kind != null) sprite(c, 'w5', p.x, p.y, 0, 42, r + Math.PI / 2 + (p.age || 0) * 21 * Math.sign(p.vx))
    else {
      c.save()
      c.translate(p.x, p.y)
      c.rotate(r)
      if (p.pierce || p.flat) {
        const g = c.createLinearGradient(-130, 0, -20, 0)
        g.addColorStop(0, '#fff0')
        g.addColorStop(1, p.pierce ? '#e0564a99' : '#dff3ff88')
        c.fillStyle = g
        c.fillRect(-130, -2, 112, 4)
      }
      box(-47, -2, 59, 4, '#291817')
      box(-44, -1, 58, 1, gold)
      box(-48, -3, 10, 6, paper)
      label('➤', 13, 6, 15, gold)
      c.restore()
    }
  }
  for (const p of b.sparks) particle(p)
  c.restore()
  shore(c, b, t, v)
  finishLight(c, b)
  for (const a of order) {
    if (a.dead) continue
    const x = a.x * v.z + v.x,
      y = (a.y - 211 * a.size) * v.z + v.y
    if (y < 50 && x > 14 && x < c.canvas.width - 14 && a !== b.player) {
      label('▲', x, 127, 24, a.side ? '#ff8272' : '#45e2cd')
    } else if (x < 14 || x > c.canvas.width - 14) {
      const left = x < 14
      label(
        left ? '◀' : '▶',
        left ? 22 : c.canvas.width - 22,
        clamp(y + 90, 155, 490),
        24,
        a.side ? '#ff8272' : '#45e2cd'
      )
    } else if (a === b.player) label('▾', x, y, 30, gold)
    else {
      if (order.length > 2)
        meter(
          x - 39,
          y - 5,
          78,
          7,
          a.hp / a.max,
          a.role === 'king' ? gold : a.side ? '#f66047' : '#36dccc'
        )
      // Red means the blow can no longer be interrupted.
      if (a.wind > 0) label('!', x, y - 18, a.heavy ? 38 : 32, a.poise >= breaks || a.boss ? '#ff4b36' : '#ffb33d')
    }
  }
  for (const l of b.labels) {
    c.globalAlpha = clamp(l.l * 4, 0, 1)
    label(
      l.txt,
      clamp(v.x + l.x * v.z, 80, c.canvas.width - 80),
      Math.max(117, (l.y - 58) * v.z + v.y),
      l.big ? 24 + 9 * clamp((l.l - 0.5) * 4, 0, 1) : 22,
      l.color
    )
  }
  c.globalAlpha = 1
}
function meter(x, y, w, h, p, col) {
  box(x - 2, y - 2, w + 4, h + 4, '#0a0811')
  rect(x - 2, y - 2, w + 3, h + 3, '#d7b479bc')
  const width = Math.round(w * clamp(p, 0, 1))
  box(x, y, width, h, col)
  box(x, y, width, h * 0.3, '#ffffff42')
}
function status(a, mirror) {
  const x = mirror ? 1139 : 66
  c.save()
  c.translate(x, 58)
  if (mirror) c.scale(-1, 1)
  meter(27, -8, 356, 18, a.hp / a.max, mirror ? '#c93628' : '#ba2536')
  meter(29, 18, 282, 7, a.energy / a.stamina, '#26ae9c')
  oval(0, 0, 45, 45, '#100e18', '#ad8144')
  portrait(c, a.face, 0, 0, 40)
  oval(0, 0, 40, 40, 'transparent', '#f5d590')
  c.restore()
  label(
    a === undefined ? '' : a.name === 'Sen' ? 'Sen' : a.name,
    x + (mirror ? -55 : 55),
    41,
    23,
    paper,
    mirror ? 'right' : 'left'
  )
  label(
    Math.max(0, Math.ceil(a.hp)) + ' / ' + Math.ceil(a.max),
    x + (mirror ? -372 : 372),
    39,
    17,
    gold,
    mirror ? 'left' : 'right'
  )
}
function hud(b, mobile) {
  const p = b.player,
    f = b.nearest(p) || b.fighters.find((a) => a.side)
  fade(c, 0, 145, '#08060dee', '#07071000')
  status(p, false)
  if (f) status(f, true)
  const z = b.route.sections[b.zone]
  label((b.mode === 6 ? 'Kat ' + b.floor + '   ·   ' : '') + z.name, 604, 31, 21, gold)
  label('Sancak  ' + (b.zone + 1) + ' / ' + b.route.sections.length, 604, 60, 17)
  label(b.waveLeft ? 'Kalan  ' + b.waveLeft : 'Sancağa git  ▶', 604, 85, 17, gold)
  label('Can  ' + (b.lives - b.deaths), 420, 101, 15, paper)
  if (b.king) label('Kral  ' + Math.ceil(b.king.hp) + ' / ' + b.king.max, 137, 118, 18, gold, 'left')
  if (b.combo > 1) label(b.combo + ' ×', 75, 145, 34, gold)
  {
    const archer = b.fighters.find((a) => !a.dead && a.sentry && a.wake && p.y - a.y > 98)
    const shield = f?.bulwark && f.block
    const hint = !b.waveLeft
      ? ''
      : archer
        ? p.bow
          ? 'Okçuyu vur'
          : 'Zıpla veya yaya geç'
        : shield
          ? 'Ağır darbeyle kalkanı kır'
          : b.tipAge < 3
            ? b.tip
            : ''
    if (hint) label(hint, 604, 129, 20, paper)
  }
  if (b.stageAge < 4) label('♫  ' + tracks[b.map], 1180, 132, 18, gold, 'right')
  fade(c, mobile ? 484 : 559, mobile ? 236 : 161, '#06070c00', '#060710eb')
  const y = mobile ? 686 : 602
  const width = mobile ? 334 : 560,
    start = 640 - width / 2
  meter(start, y, width, 4, clamp(p.x / b.width, 0, 1), '#dba25c')
  for (const a of b.route.sections) {
    const x = start + (width * a.flag) / b.width
    oval(x, y + 2, 5, 5, a.flag < b.checkpoint + 1 ? gold : '#532129', gold)
  }
  for (const a of b.fighters)
    if (a.side && !a.dead) oval(start + (width * a.x) / b.width, y + 2, 4, 4, '#ff4834')
  oval(start + (width * p.x) / b.width, y + 2, 6, 6, '#92ffcf', '#182728')
  if (!mobile) {
    const items = [
      ['A D', 'Koş'],
      ['W S', 'Zıpla / İn'],
      ['J', 'Vur'],
      ['K', 'Blok'],
      ['E', 'Ağır'],
      ['Q', p.bow ? itemNames[p.gear[0]].split(' ').at(-1) : 'Yay'],
      ['G', p.throwCd ? Math.ceil(p.throwCd) + ' sn' : 'Hançer'],
      ['B', 'Zırh'],
      ['Boşluk', 'Kaçış'],
      ['T', 'Emir'],
    ]
    for (let i = 0; i < items.length; i++) {
      const x = 102 + i * 119
      if (
        (b.mode === 3 && [3, 5, 6].includes(i)) ||
        (i === 9 && !b.fighters.some((a) => a.role === 'ally'))
      )
        c.globalAlpha = 0.33
      label(items[i][0], x, 652, 20, gold)
      label(items[i][1], x, 681, 17, paper)
      c.globalAlpha = 1
    }
  }
  if (p.dead > 0 && !b.pending) label('Yeniden doğuş  ' + Math.ceil(p.dead), 640, 317, 32)
  if (b.count > 0) {
    const title = b.mode === 6 ? 'Kule   /   ' + b.floor : mission(b.n)
    fade(c, 204, 107, '#090b1300', '#090b13bd')
    fade(c, 311, 107, '#090b13bd', '#090b1300')
    label(b.count > 0.52 ? title : 'Savaş!', 640, 324, 46, paper, 'center', 'King')
  }
}
export function paint(b, t, mobile, aim) {
  const v = camera(b, t, mobile)
  stage(b, t, v)

  c.save()
  c.translate(c.canvas.width / 2 - 640, 0)
  hud(b, mobile)
  c.restore()
  if (aim && !mobile && b.player.bow) {
    oval(aim.x, aim.y, 13, 13, '#21141543', paper)
    oval(aim.x, aim.y, 2, 2, gold)
  }
}
