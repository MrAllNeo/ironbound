import { images, rig, sprite } from './art.js'
import atlas from './atlas.json'
import { surface, masonry, palette, rand } from './texture.js'
import { W as WORLD, H as TALL } from './arenas.js'
export const TEX = 1.3 // dünya birimi başına piksel
const TILE = 600
const tau = Math.PI * 2
function blur(src, px) {
  const el = surface(src.width, src.height),
    c = el.getContext('2d')
  if ('filter' in c) {
    c.filter = 'blur(' + px + 'px)'
    c.drawImage(src, 0, 0)
  } else {
    // Safari: küçültüp büyüterek aynı yumuşaklık.
    const s = surface(src.width / (px + 1), src.height / (px + 1))
    s.getContext('2d').drawImage(src, 0, 0, s.width, s.height)
    c.drawImage(s, 0, 0, src.width, src.height)
  }
  return el
}
const stone = (c, theme, k = 1) => {
  const p = c.createPattern(masonry(theme), 'repeat')
  if (k !== 1 && p.setTransform) p.setTransform(new DOMMatrix().scale(k))
  return p
}
// Boyalı korniş üç parçadan kurulur: uçlar bozulmaz, orta kısım tekrar eder.
const lift = [0.045, 0.048, 0.07, 0.08, 0.054]
export function cornice(c, theme, x, y, w, h = 62) {
  const [sx, sy, sw, sh] = atlas['p' + theme],
    cap = sw * 0.2,
    k = h / sh,
    top = y - h * lift[theme],
    cw = Math.min(cap * k, w / 2)
  const mid = sw - cap * 2,
    room = w - cw * 2,
    n = Math.max(1, Math.round(room / (mid * k)))
  for (let i = 0; i < n && room > 1; i++) c.drawImage(rig, sx + cap, sy, mid, sh, x + cw + (room * i) / n, top, room / n + 0.6, h)
  c.drawImage(rig, sx, sy, cap, sh, x, top, cw + 0.6, h)
  c.drawImage(rig, sx + sw - cap, sy, cap, sh, x + w - cw, top, cw, h)
}
function column(c, theme, x, y, w, h, shade = 0.5) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.translate(x, y)
  c.fillStyle = stone(c, theme, 0.62)
  c.fillRect(0, 0, w, h)
  const g = c.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, 'rgba(0,0,0,.15)')
  g.addColorStop(0.28, 'rgba(255,240,215,.14)')
  g.addColorStop(1, 'rgba(0,0,0,.72)')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.fillStyle = palette[theme].dark
  c.globalAlpha = shade
  c.fillRect(0, 0, w, h)
  c.restore()
}
function chain(c, x, y, len, color, size = 7) {
  c.strokeStyle = color
  for (let i = 0; i * size * 1.7 < len; i++) {
    c.lineWidth = size * 0.36
    c.beginPath()
    c.ellipse(x, y + i * size * 1.7 + size, i % 2 ? size * 0.2 : size * 0.6, size, 0, 0, tau)
    c.stroke()
  }
}
function leaves(c, x, y, r, R, colors, n = 60) {
  for (let i = 0; i < n; i++) {
    const a = R() * tau,
      d = Math.sqrt(R()) * r
    c.save()
    c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.55)
    c.rotate(R() * tau)
    c.fillStyle = colors[Math.floor(R() * colors.length)]
    const s = 5 + R() * 9
    c.beginPath()
    for (let k = 0; k < 10; k++) {
      const q = k % 2 ? s * 0.42 : s
      c.lineTo(Math.cos((k * tau) / 10) * q, Math.sin((k * tau) / 10) * q)
    }
    c.fill()
    c.restore()
  }
}
const nextBelow = (arena, x, y) => {
  let best = 1140
  for (const [sx, sy, sw] of [...arena.solids, ...arena.ledges]) if (sy > y + 20 && x > sx && x < sx + sw) best = Math.min(best, sy)
  return best
}
const nextAbove = (arena, x, y) => {
  let best = -200
  for (const [sx, sy, sw] of [...arena.solids, ...arena.ledges]) if (sy < y - 20 && x > sx && x < sx + sw) best = Math.max(best, sy)
  return best
}
export class Scene {
  constructor(arena) {
    this.arena = arena
    this.theme = arena.theme
    this.tiles = new Map()
    this.lamps = this.findLamps()
    this.sky = this.makeSky()
    this.mid = this.theme === 4 || this.arena.sky != null ? null : this.makeMid()
    this.front = this.makeFront()
    this.air = [...Array(46)].map(() => ({ x: Math.random() * 1500, y: Math.random() * 800, z: 0.5 + Math.random() * 1.1, s: Math.random() * 9 }))
  }
  findLamps() {
    const out = []
    for (const [x, y, w] of this.arena.ledges) if (w > 215) out.push([x + 26, y + 58], ...(w > 330 ? [[x + w - 26, y + 58]] : []))
    return out.filter((_, i) => i % 2 === 0).slice(0, 14)
  }
  makeSky() {
    const el = surface(1500, 844),
      c = el.getContext('2d')
    const im = images[this.arena.sky ?? this.theme + 1]
    c.drawImage(im, 0, 0, 1500, 844)
    if (this.arena.dusk) {
      // Aynı manzaranın başka bir saati: ışık yukarıdan aşağı renk değiştirir.
      const [up, low] = this.arena.dusk,
        d = c.createLinearGradient(0, 0, 0, 844)
      d.addColorStop(0, up)
      d.addColorStop(1, low)
      c.globalCompositeOperation = 'multiply'
      c.fillStyle = d
      c.fillRect(0, 0, 1500, 844)
      c.globalCompositeOperation = 'source-over'
    }
    const soft = blur(el, 1.6),
      s = soft.getContext('2d')
    const g = s.createLinearGradient(0, 0, 0, 844),
      p = palette[this.theme]
    if ('filter' in s) s.filter = 'none'
    g.addColorStop(0, 'rgba(10,14,26,.16)')
    g.addColorStop(0.55, (this.arena.dusk?.[1] || p.haze) + '30')
    g.addColorStop(1, (this.arena.dusk?.[1] || p.haze) + '88')
    s.fillStyle = g
    s.fillRect(0, 0, 1500, 844)
    return soft
  }
  // Uzaktaki mimari. Uzaklık dokuyla değil havayla anlatılır: düz siluet, aşağı doğru sise karışır.
  makeMid() {
    const w = 2300,
      h = 1000,
      el = surface(w, h),
      c = el.getContext('2d'),
      R = rand(7 + this.theme * 13),
      th = this.theme
    const [far, close] = [['#7f93ad', '#5f7490'], ['#8a4c2b', '#5e2f20'], ['#5f8db8', '#3f6a96'], ['#a8637c', '#7c3f5c'], ['#6e4d9c', '#4b3177']][th]
    // Aynı şekli yatayda sarmala ki tekrar ederken ek yeri belli olmasın.
    const wrap = (f) => {
      for (const o of [-w, 0, w]) {
        c.save()
        c.translate(o, 0)
        f()
        c.restore()
      }
    }
    for (const depth of [0, 1]) {
      c.fillStyle = depth ? close : far
      if (th === 3) {
        for (let i = 0; i < 5; i++) {
          const x = 180 + i * 460 + (depth ? 210 : 0) + R() * 60,
            t = depth ? 44 : 27,
            bend = (R() - 0.5) * 130
          wrap(() => {
            c.beginPath()
            c.moveTo(x - t * 2.2, h)
            c.bezierCurveTo(x - t * 0.4, h * 0.7, x - t + bend, h * 0.4, x - t * 0.5 + bend, -20)
            c.lineTo(x + t * 0.5 + bend, -20)
            c.bezierCurveTo(x + t + bend, h * 0.4, x + t * 0.5, h * 0.7, x + t * 2.4, h)
            c.fill()
            for (const [y, d] of [[330, 1], [210, -1], [470, -1]]) {
              c.beginPath()
              c.moveTo(x + bend * 0.7, y + 46)
              c.quadraticCurveTo(x + bend * 0.7 + d * 90, y + 10, x + bend * 0.7 + d * 200, y - 60)
              c.quadraticCurveTo(x + bend * 0.7 + d * 90, y - 8, x + bend * 0.7, y + 14)
              c.fill()
            }
          })
          const q = rand(i * 9 + depth)
          for (let j = 0; j < 5; j++) {
            const lx = x + bend * 0.6 + (R() - 0.5) * 420,
              ly = 60 + R() * 260
            wrap(() => leaves(c, lx, ly, 120, q, depth ? ['#a5344a', '#8c2a42'] : ['#c4627a', '#b5526e'], 70))
          }
          c.fillStyle = depth ? close : far
        }
      } else {
        const gap = depth ? 383.33 : 230,
          pw = depth ? 56 : 32
        for (const [base, tall] of depth ? [[330, 700]] : [[120, 420], [470, 560]])
          for (let i = 0; i < Math.round(w / gap); i++) {
            const x = i * gap,
              y = base,
              broken = R() < (depth ? 0.45 : 0.25)
            if (broken) {
              const cut = 60 + R() * 200
              wrap(() => {
                c.beginPath()
                c.moveTo(x, h)
                c.lineTo(x, y + cut)
                c.lineTo(x + pw * 0.4, y + cut - 24)
                c.lineTo(x + pw, y + cut + 16)
                c.lineTo(x + pw, h)
                c.fill()
              })
              continue
            }
            wrap(() => {
              c.fillRect(x, y, pw, tall + 200)
              c.fillRect(x - 7, y + 128, pw + 14, 10)
              c.beginPath()
              c.moveTo(x - 6, y - 26)
              c.lineTo(x + gap + pw + 6, y - 26)
              c.lineTo(x + gap + pw + 6, y + 130)
              c.lineTo(x + gap, y + 130)
              c.quadraticCurveTo(x + gap, y + 30, x + pw / 2 + gap / 2, y + 6)
              c.quadraticCurveTo(x + pw, y + 30, x + pw, y + 130)
              c.lineTo(x - 6, y + 130)
              c.fill()
            })
          }
      }
      // Her derinlik arasına ince bir sis perdesi.
      c.globalCompositeOperation = 'source-atop'
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, palette[th].haze + (depth ? '22' : '5a'))
      g.addColorStop(1, palette[th].haze + (depth ? '88' : 'cc'))
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      c.globalCompositeOperation = 'source-over'
    }
    c.globalCompositeOperation = 'destination-out'
    const g = c.createLinearGradient(0, h * 0.42, 0, h)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,1)')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    return blur(el, 1.8)
  }
  // Kameraya en yakın katman: koyu, bulanık, yalnız kenarlarda.
  makeFront() {
    const th = this.theme,
      R = rand(50 + th),
      el = surface(1200, 300),
      c = el.getContext('2d'),
      dark = palette[th].dark
    c.fillStyle = dark
    if (th === 3) for (let i = 0; i < 4; i++) leaves(c, 140 + i * 310, 30, 150, R, ['#3a0f1a', '#54131d', '#2a0b14'], 120)
    else if (th === 1 || th === 4) for (let i = 0; i < 6; i++) chain(c, 90 + i * 205 + R() * 60, -10, 90 + R() * 170, dark, 17)
    else
      for (let i = 0; i < 4; i++) {
        const x = 60 + i * 310
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x + 110, 0)
        c.lineTo(x + 104, 150 + R() * 60)
        c.lineTo(x + 56, 120)
        c.lineTo(x + 6, 180 + R() * 60)
        c.fill()
      }
    return blur(el, 5)
  }
  tile(i, j) {
    const key = i + ':' + j
    if (this.tiles.has(key)) return this.tiles.get(key)
    const el = surface(TILE * TEX, TILE * TEX),
      c = el.getContext('2d')
    c.scale(TEX, TEX)
    c.translate(-i * TILE, -j * TILE)
    this.build(c, i * TILE, j * TILE)
    this.tiles.set(key, el)
    return el
  }
  build(c, ox, oy) {
    const { arena, theme: th } = this,
      p = palette[th]
    const seen = (x, y, w, h) => x < ox + TILE + 90 && x + w > ox - 90 && y < oy + TILE + 90 && y + h > oy - 90
    // Taşıyıcılar: hiçbir platform havada asılı durmasın.
    for (const [x, y, w] of arena.ledges) {
      for (const at of w > 250 ? [0.13, 0.87] : [0.5]) {
        const px = x + w * at
        if (th === 1 || th === 4) {
          const up = nextAbove(arena, px, y)
          if (seen(px - 10, up, 20, y - up)) {
            chain(c, px, up + 10, y - up - 8, '#0d090d', 9)
            c.save()
            c.translate(-1.4, -1)
            chain(c, px, up + 10, y - up - 8, th === 1 ? '#6d4a3c' : '#5e4b80', 8)
            c.restore()
          }
        } else {
          const down = nextBelow(arena, px, y)
          if (seen(px - 15, y, 30, down - y)) column(c, th, px - 13, y + 8, 26, down - y - 8, 0.44)
        }
      }
    }
    for (const [x, y, w, h] of arena.solids) {
      if (!seen(x, y, w, h)) continue
      c.save()
      c.beginPath()
      if (arena.open) {
        // Yüzen ada: altı sivrilen kaya.
        c.moveTo(x, y)
        c.lineTo(x + w, y)
        c.lineTo(x + w - 8, y + h * 0.6)
        const n = 9
        for (let i = 0; i <= n; i++) {
          const u = 1 - i / n
          c.lineTo(x + w * (0.05 + 0.9 * u), y + h + Math.sin(u * Math.PI) * (90 + 26 * Math.sin(i * 2.7 + x)) - (i % 2) * 20)
        }
        c.lineTo(x + 8, y + h * 0.6)
      } else c.rect(x, y, w, h)
      c.clip()
      const big = h + (arena.open ? 150 : 0)
      c.fillStyle = stone(c, th)
      c.fillRect(x, y, w, big)
      // İçeri doğru kararma: dolu kütle hissi.
      const g = c.createLinearGradient(0, y, 0, y + Math.min(big, 330))
      g.addColorStop(0, 'rgba(0,0,0,0)')
      g.addColorStop(1, p.dark + (h > 200 ? 'f2' : '99'))
      c.fillStyle = g
      c.fillRect(x, y, w, big)
      if (h > 90)
        for (const s of [0, 1]) {
          const e = c.createLinearGradient(s ? x + w : x, 0, s ? x + w - 46 : x + 46, 0)
          e.addColorStop(0, s ? 'rgba(0,0,0,.6)' : 'rgba(255,238,210,.2)')
          e.addColorStop(1, 'rgba(0,0,0,0)')
          c.fillStyle = e
          c.fillRect(x, y, w, big)
        }
      c.restore()
      if (y > 0) {
        c.fillStyle = 'rgba(0,0,0,.42)'
        c.fillRect(x + 4, y + 30, w - 8, 12)
        cornice(c, th, x - 7, y, w + 14, 52)
      } else {
        // Arena duvarı: iç yüzü aydınlık, boydan boya.
        const inner = x < 0 ? x + w : x,
          dir = x < 0 ? -1 : 1
        const e = c.createLinearGradient(inner, 0, inner + dir * 170, 0)
        e.addColorStop(0, 'rgba(0,0,0,0)')
        e.addColorStop(1, p.dark)
        c.fillStyle = e
        c.fillRect(x, -300, w, 1900)
        for (let yy = -60; yy < 1080; yy += 260) cornice(c, th, inner + (dir < 0 ? -150 : -8), yy + 30, 158, 40)
      }
    }
    for (const [x, y, w] of arena.ledges) {
      if (!seen(x, y, w, 70)) continue
      cornice(c, th, x - 6, y, w + 12, 60)
    }
    for (const [x, y] of arena.pads) {
      c.fillStyle = '#0c0808'
      c.fillRect(x - 40, y - 5, 80, 12)
      for (let i = -3; i <= 3; i++) {
        c.fillStyle = i % 2 ? '#8a6248' : '#c08a5a'
        c.fillRect(x + i * 11 - 4, y - 8, 8, 9)
      }
    }
    if (th === 2)
      for (const [x, w] of arena.pits)
        for (let i = 0; i < w / 26; i++) {
          const sx = x + i * 26 + 4,
            sh = 46 + 34 * Math.abs(Math.sin(i * 1.9))
          const g = c.createLinearGradient(sx, 0, sx + 24, 0)
          g.addColorStop(0, '#e8f8ff')
          g.addColorStop(0.45, '#79b4dd')
          g.addColorStop(1, '#1f4a74')
          c.fillStyle = g
          c.beginPath()
          c.moveTo(sx, 1180)
          c.lineTo(sx + 12 + (i % 3) * 3 - 3, 1180 - sh)
          c.lineTo(sx + 25, 1180)
          c.fill()
        }
  }
  warm() {
    // Maç başlamadan bütün parçaları hazırla ki oyunda takılma olmasın.
    for (let i = -1; i <= 5; i++) for (let j = -1; j <= 2; j++) this.tile(i, j)
  }
  back(c, v, W, t) {
    const { x, y, z } = v,
      fx = (x - 500) / (WORLD - 1000),
      fy = (y - 250) / (TALL - 500),
      p = palette[this.theme]
    const sw = Math.max(W * 1.16, 1500),
      sh = Math.max(860, sw * 0.563)
    c.drawImage(this.sky, -(sw - W) * Math.min(1, Math.max(0, fx)), -(sh - 720) * Math.min(1, Math.max(0, fy)), sw, sh)
    this.rays(c, W, t)
    const k = z * 0.62,
      mw = 2300 * k
    let mx = -(((x * 0.5 * z) % mw) + mw) % mw
    const my = 360 - (y - 575) * 0.5 * z - 520 * k
    // Hisar ve Tutulma manzarasının kendi derinliği yeterli; orada katman kısık ya da kapalı.
    const show = this.mid ? [0.24, 0.85, 0.55, 1, 0][this.theme] * (this.arena.dusk ? 0.5 : 1) : 0
    c.globalAlpha = show
    for (; show && mx < W; mx += mw) c.drawImage(this.mid, mx, my, mw, 1000 * k)
    c.globalAlpha = 1
    const g = c.createLinearGradient(0, 260, 0, 720)
    g.addColorStop(0, p.haze + '00')
    g.addColorStop(1, (this.arena.dusk?.[1] || p.haze) + '55')
    c.fillStyle = g
    c.fillRect(0, 0, W, 720)
    // Arka planı bir tık geri it ki savaşanlar öne çıksın.
    c.fillStyle = 'rgba(16,16,32,.17)'
    c.fillRect(0, 0, W, 720)
  }
  rays(c, W, t) {
    if (this.theme === 1) return
    c.save()
    c.globalCompositeOperation = 'screen'
    for (let i = 0; i < 4; i++) {
      const x = W * (0.12 + i * 0.25) + Math.sin(t * 0.13 + i * 2) * 40,
        a = 0.075 + 0.035 * Math.sin(t * 0.4 + i * 1.7)
      const g = c.createLinearGradient(0, 0, 0, 640)
      g.addColorStop(0, `rgba(255,240,210,${a})`)
      g.addColorStop(1, 'rgba(255,240,210,0)')
      c.fillStyle = g
      c.beginPath()
      c.moveTo(x, -10)
      c.lineTo(x + 90 + i * 20, -10)
      c.lineTo(x - 170 + i * 20, 640)
      c.lineTo(x - 360, 640)
      c.fill()
    }
    c.restore()
  }
  play(c, v, W, t) {
    const { x, y, z } = v,
      l = x - W / 2 / z,
      r = x + W / 2 / z,
      top = y - 360 / z,
      bot = y + 360 / z
    this.pitBack(c, l, r, t)
    // Parçalar tam piksele oturtulur; yoksa aralarında kıl gibi çizgi görünür.
    const q = c.getTransform(),
      px = (u) => Math.round(q.a * u + q.e),
      py = (u) => Math.round(q.d * u + q.f)
    c.setTransform(1, 0, 0, 1, 0, 0)
    for (let i = Math.floor(l / TILE); i <= Math.floor(r / TILE); i++)
      for (let j = Math.floor(top / TILE); j <= Math.floor(bot / TILE); j++)
        if (i > -2 && i < 6 && j > -2 && j < 3) c.drawImage(this.tile(i, j), px(i * TILE), py(j * TILE), px((i + 1) * TILE) - px(i * TILE), py((j + 1) * TILE) - py(j * TILE))
    c.setTransform(q)
    c.save()
    c.globalCompositeOperation = 'screen'
    for (const [lx, ly] of this.lamps) {
      if (lx < l - 160 || lx > r + 160) continue
      const f = 1 + 0.12 * Math.sin(t * 9 + lx) + 0.08 * Math.sin(t * 23 + ly)
      glow(c, lx, ly, 150 * f, palette[this.theme].lamp, 0.32)
    }
    c.restore()
    for (const [lx, ly] of this.lamps) if (lx > l - 40 && lx < r + 40) lantern(c, lx, ly, t, this.theme)
  }
  // Hareketli parçalar her karede çizilir; görselleri bir kez hazırlanır.
  slab(w) {
    this.slabs ??= new Map()
    if (!this.slabs.has(w)) {
      const el = surface((w + 14) * TEX, 74 * TEX),
        c = el.getContext('2d')
      c.scale(TEX, TEX)
      cornice(c, this.theme, 0, 6, w + 12, 60)
      this.slabs.set(w, el)
    }
    return this.slabs.get(w)
  }
  moving(c, m, t) {
    const b = m.base,
      n = b.ledges.length
    ;(b.movers || []).forEach((q, i) => {
      const [x, y, w] = m.arena.ledges[n + i]
      if (q.dy) {
        const top = Math.min(q.box[1], q.box[1] + q.dy) - 210
        for (const px of [x + 14, x + w - 14]) chain(c, px, top, y - top, '#1a1416', 7)
        c.fillStyle = '#221a1c'
        c.fillRect(x - 6, top - 10, w + 12, 12)
      } else {
        c.fillStyle = '#2a2023'
        c.fillRect(Math.min(q.box[0], q.box[0] + q.dx), y - 262, w + Math.abs(q.dx), 7)
        for (const px of [x + 16, x + w - 16]) chain(c, px, y - 256, 258, '#1a1416', 6)
      }
      c.drawImage(this.slab(w), x - 6, y - 6, w + 14, 74)
    })
    ;(b.crumbs || []).forEach((q, i) => {
      const s = m.cracks?.[i],
        [x, y, w] = q
      if (s?.gone > 0) {
        if (s.gone < 1) {
          c.globalAlpha = 0.3 + 0.2 * Math.sin(t * 20)
          c.drawImage(this.slab(w), x - 6, y - 6, w + 14, 74)
          c.globalAlpha = 1
        }
        return
      }
      const worn = Math.min(1, (s?.worn || 0) / 0.75),
        j = worn ? Math.sin(t * 70) * 3 * worn : 0
      c.drawImage(this.slab(w), x - 6 + j, y - 6 + worn * 5, w + 14, 74)
      c.strokeStyle = '#120a0a'
      c.lineWidth = 2 + worn * 2
      for (const k of [0.27, 0.55, 0.78]) {
        c.beginPath()
        c.moveTo(x + w * k + j, y)
        c.lineTo(x + w * k + 7 + j, y + 9)
        c.lineTo(x + w * k - 3 + j, y + 19)
        c.lineTo(x + w * k + 5 + j, y + 30 + worn * 12)
        c.stroke()
      }
    })
    for (const [x, y, w, h] of b.gates || []) {
      const drop = m.gateShut ? 1 : m.gateWarn ? 0.16 + 0.03 * Math.sin(t * 40) : 0.1
      c.save()
      c.beginPath()
      c.rect(x - 8, y - 4, w + 16, h + 4)
      c.clip()
      const bottom = y + h * drop
      for (let i = 0; i < 3; i++) {
        const bx = x + 3 + i * (w - 8) * 0.5
        c.fillStyle = '#15100f'
        c.fillRect(bx - 1, y - 200, 9, bottom - y + 190)
        c.fillStyle = '#7d706a'
        c.fillRect(bx + 1, y - 200, 2.5, bottom - y + 188)
        c.fillStyle = '#a79b92'
        c.beginPath()
        c.moveTo(bx - 1, bottom - 12)
        c.lineTo(bx + 8, bottom - 12)
        c.lineTo(bx + 3.5, bottom)
        c.fill()
      }
      for (let yy = bottom - 34; yy > y - 20; yy -= 34) {
        c.fillStyle = '#15100f'
        c.fillRect(x - 4, yy, w + 8, 9)
        c.fillStyle = '#6a5d57'
        c.fillRect(x - 4, yy + 1, w + 8, 2)
      }
      c.restore()
      if (m.gateWarn && !m.gateShut) {
        c.fillStyle = `rgba(255,90,60,${0.35 + 0.3 * Math.sin(t * 16)})`
        c.fillRect(x - 6, y + h - 5, w + 12, 5)
      }
    }
  }
  pitBack(c, l, r, t) {
    if (this.theme !== 1) return
    for (const [x, w] of this.arena.pits) {
      if (x > r || x + w < l) continue
      const g = c.createLinearGradient(0, 1100, 0, 1250)
      g.addColorStop(0, '#ffcf5a')
      g.addColorStop(0.2, '#ff7a22')
      g.addColorStop(1, '#8c1d0b')
      c.fillStyle = g
      c.beginPath()
      c.moveTo(x - 6, 1480)
      for (let i = 0; i <= 20; i++) c.lineTo(x - 6 + ((w + 12) * i) / 20, 1122 + Math.sin(i * 0.9 + t * 2.1) * 4 + Math.sin(i * 2.1 - t * 1.3) * 2)
      c.lineTo(x + w + 6, 1480)
      c.fill()
      c.save()
      c.globalCompositeOperation = 'screen'
      glow(c, x + w / 2, 1120, 330, '#ff6a1e', 0.55)
      c.restore()
    }
  }
  over(c, v, W, t) {
    const { x, y, z } = v,
      p = palette[this.theme]
    if (this.theme === 4) {
      const top = (1090 - y) * z + 360
      if (top < 720) {
        const g = c.createLinearGradient(0, top, 0, top + 190)
        g.addColorStop(0, '#8a5cd000')
        g.addColorStop(1, '#5d2ea8dd')
        c.fillStyle = g
        c.fillRect(0, top, W, 720 - top)
      }
    }
    if (this.arena.night) {
      c.fillStyle = `rgba(16,24,74,${this.arena.night})`
      c.fillRect(0, 0, W, 720)
    }
    // Havadaki toz, köz, kar ya da yaprak: derinliğe göre farklı hızda kayar.
    for (const q of this.air) {
      const fall = [6, -34, 48, 40, -12][this.theme]
      const sx = ((((q.x + Math.sin(t * 0.7 + q.s) * 40 - x * z * 0.55 * q.z + t * 9 * q.z) % 1500) + 1500) % 1500) * (W / 1440) - 20,
        sy = ((((q.y + t * fall * q.z - y * z * 0.55 * q.z) % 800) + 800) % 800) - 40
      c.globalAlpha = 0.3 + 0.35 * Math.sin(t * 1.3 + q.s) ** 2
      c.fillStyle = ['#fff0cf', '#ff9a4a', '#f4fbff', '#d8433f', '#d9b6ff'][this.theme]
      if (this.theme === 3) {
        c.save()
        c.translate(sx, sy)
        c.rotate(t * 1.4 + q.s)
        c.beginPath()
        c.ellipse(0, 0, 6 * q.z, 2.6 * q.z, 0, 0, tau)
        c.fill()
        c.restore()
      } else c.fillRect(sx, sy, 2.4 * q.z, 2.4 * q.z)
    }
    c.globalAlpha = 1
    const fw = 1200,
      top = (-40 - y) * z * 1.25 + 330
    if (top > -280)
      for (let sx = -((((x * z * 1.32) % fw) + fw) % fw); sx < W; sx += fw) {
        c.globalAlpha = 0.85
        c.drawImage(this.front, sx, Math.min(-8, top))
      }
    c.globalAlpha = 1
    const g = c.createRadialGradient(W / 2, 340, 330, W / 2, 360, W * 0.68)
    g.addColorStop(0, 'rgba(5,6,14,0)')
    g.addColorStop(1, 'rgba(5,6,14,.58)')
    c.fillStyle = g
    c.fillRect(0, 0, W, 720)
  }
}
export function glow(c, x, y, r, color, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  c.globalAlpha = a
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.globalAlpha = 1
}
function lantern(c, x, y, t, theme) {
  const col = palette[theme].lamp,
    sway = Math.sin(t * 1.4 + x) * 0.07
  c.save()
  c.translate(x, y - 8)
  c.rotate(sway)
  c.fillStyle = '#120c0e'
  c.fillRect(-1, -10, 2, 14)
  c.fillRect(-8, 4, 16, 4)
  c.fillRect(-7, 25, 14, 3)
  c.fillStyle = col
  c.fillRect(-5, 8, 10, 17)
  c.fillStyle = '#fff6dc'
  c.fillRect(-2, 11 + Math.sin(t * 13 + x) * 1.5, 4, 11)
  c.fillStyle = '#120c0e'
  c.fillRect(-7, 8, 2, 17)
  c.fillRect(5, 8, 2, 17)
  c.restore()
}
// Küçük harita ve menü önizlemesi aynı geometriden çizilir.
export function plan(c, arena, x, y, w, h, solid, ledge) {
  const kx = w / WORLD,
    ky = h / 1190
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.fillStyle = solid
  for (const [a, b, d, e] of arena.solids) c.fillRect(x + a * kx, y + b * ky, d * kx, e * ky)
  c.fillStyle = ledge
  for (const [a, b, d] of arena.ledges) c.fillRect(x + a * kx, y + b * ky, d * kx, Math.max(1.6, 16 * ky))
  c.restore()
}
