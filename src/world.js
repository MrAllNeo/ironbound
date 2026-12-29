import { lighting, relief } from './light'
import { images, sprite, warrior } from './art'
import { clamp } from './data'
import atlas from './atlas.json'

function surface(w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el
}
function gradient(c, x, y, w, h, top, bottom) {
  const g = c.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  c.fillStyle = g
  c.fillRect(x, y, w, h)
}
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, '#ffae4700')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}
function haze(map) {
  return ['#fed1ad', '#fe984a', '#bde7ff', '#ffb579', '#ce9cc7'][map]
}
function instance(c, id, k, x, y, h, angle = 0) {
  const img = images[id]
  if (!img.naturalWidth) return
  const w = img.naturalWidth / 4,
    H = img.naturalHeight,
    W = (h * w) / H
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.drawImage(img, k * w, 0, w, H, -W * 0.5, -h * (id === 8 ? 0.63 : 0.96), W, h)
  c.restore()
}
function init(b) {
  let seed = b.route.seed + 4321
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const layers = [[], [], []]
  for (let layer = 0; layer < 3; layer++) {
    for (
      let x = -110;
      x < b.width + 1300;
      x +=
        layer === 0 ? 190 + 134 * random() : layer === 1 ? 170 + 125 * random() : 108 + 310 * random()
    ) {
      const id =
        layer === 0
          ? random() < 0.42 || b.map === 1 || b.map === 4
            ? 11
            : 9
          : layer === 1
            ? random() < 0.38
              ? 10
              : 8
            : 8
      const size = (id === 11 ? 383 : id === 9 ? 305 : id === 10 ? 223 : 100) * (0.62 + 0.7 * random())
      layers[layer].push({
        x,
        id,
        size,
        angle: (random() - 0.5) * (id === 8 ? 0.72 : id === 9 ? 0.18 : 0.064),
        k: Math.floor(random() * 4),
      })
    }
  }
  return { layers, tiles: new Map() }
}
// The walk surface and collision solver sample one multi-frequency height field.
// Each strip maps the top and bottom vertices onto the local slope. Cache static tiles.
function paving(b, index) {
  const state = b.scenery
  if (state.tiles.has(index)) return state.tiles.get(index)
  const tile = surface(514, 320),
    c = tile.getContext('2d')
  const [sx, sy, sw, sh] = atlas['p' + b.map],
    im = images[6]
  if (!im.naturalWidth || !state.light) return tile
  const u0 = index * 512
  for (let x = 0; x < 512; x += 8) {
    const y = b.road(u0 + x) - 470,
      dy = b.road(u0 + x + 8) - 470 - y
    c.setTransform(1, dy / 8, 0, 1, x, y)
    if (!state.material && state.light)
      state.material = relief(im, [sx, sy, sw, sh], b.map, state.light)
    if (state.material)
      c.drawImage(
        state.material,
        sw * (0.064 + (0.87 * x) / 512),
        0,
        (sw * 0.87 * 8.8) / 512,
        sh,
        0,
        -9,
        9,
        154
      )
    gradient(c, 0, 6, 9, 149, '#14233300', '#061320ef')
    c.fillStyle = '#07141f'
    c.fillRect(0, 144, 9, 250)
  }
  c.resetTransform()
  if (state.tiles.size > 6) state.tiles.delete(state.tiles.keys().next().value)
  state.tiles.set(index, tile)
  return tile
}
const palettes = [
  ['#316279', '#102f40'],
  ['#653829', '#170f1e'],
  ['#598cae', '#113e5b'],
  ['#633f3f', '#221522'],
  ['#513954', '#1c1027'],
]
function water(c, b, t, left, top) {
  if (top >= 720) return
  // Reflection ripples are indexed from the waterline. More vertices in the foreground.
  const state = b.scenery
  const reflected = (state.reflected ??= surface(640, 104))
  const target = reflected.getContext('2d')
  if (!state.lastMirror || t - state.lastMirror > 0.058 || Math.abs(left - state.mirrorX) > 30) {
    target.setTransform(1, 0, 0, -1, 0, 104)
    target.drawImage(c.canvas, 0, top - 208, c.canvas.width, 208, 0, 0, 640, 104)
    state.lastMirror = t
    state.mirrorX = left
  }
  gradient(c, 0, top, c.canvas.width, 225, ...palettes[b.map])
  if (state.light) {
    c.save()
    c.globalAlpha = 0.24
    c.drawImage(state.light.env, 0, top, c.canvas.width, 161)
    c.restore()
  }
  c.save()
  for (let y = 0; y < 182;) {
    const gap = y < 24 ? 8 : y < 78 ? 5 : 3
    const q = (i) =>
      Math.sin(i * 0.143 + t * 1.7) * 3.1 +
      Math.cos(i * 0.39 - t * 3.4) * 1.6 +
      Math.sin(i * 0.77 + t * 4.1)
    const wave = q(y)
    const sample = Math.min(98, Math.max(0, y * 0.48 + wave))
    c.globalAlpha = 0.43 - y * 0.0019
    c.drawImage(reflected, 0, sample, 640, 3, -17 + wave * 2, top + y, c.canvas.width + 34, gap + 1)
    c.globalAlpha = 0.65
    for (let i = 0; i < 3; i++) {
      const x =
        ((i * 391 + y * 71 + Math.sin(y + 13) * 682 + wave * 5 - left * 0.39 + 13500) % 1320) - 20
      const n = Math.cos(wave + t * 0.5 + i * 0.64)
      if (n > 0.44) {
        c.fillStyle = n > 0.967 ? '#ffdd97' : '#c0f7ff80'
        c.fillRect(x, top + y, 5 + n * 17, 1)
      }
    }
    y += gap
  }
  c.globalAlpha = 0.54
  // Rows are triangle strips with progressively shorter spans near the viewer.
  for (let j = 0; j < 10; j++) {
    const depth = j / 9,
      y = top + 2 + depth * depth * 154,
      gap = Math.round(92 - depth * 67),
      h = 1.2 + depth * 2
    let prevX = -10,
      prevY = y
    for (let x = 0; x <= c.canvas.width + gap; x += gap) {
      const u = x + left * 0.59 + j * 81.3
      const dy = Math.sin(u * 0.016 + t * 1.51) * h + Math.cos(u * 0.066 - t * 2.1) * h * 0.6
      const slope = (y + dy - prevY) / gap
      const spec = clamp((slope + 0.07) * 5, 0, 1) ** 4
      if (spec > 0.07) {
        c.fillStyle = 'rgba(255,219,167,' + spec + ')'
        c.beginPath()
        c.moveTo(prevX, prevY)
        c.lineTo(x, y + dy)
        c.lineTo(x - gap * 0.62, y + dy + 2)
        c.fill()
      }
      prevX = x
      prevY = y + dy
    }
  }
  c.restore()
}
export function scenery(c, b, t, v) {
  const { z, x, y } = v,
    left = -x / z,
    right = left + c.canvas.width / z
  const state = (b.scenery ??= init(b))
  state.light = lighting(b.map, images[b.map + 1])
  const sky = state.light?.skybox,
    fraction = clamp(left / (b.width - c.canvas.width / z), 0, 1)
  const sink = Math.max(0, y + 574 * z - 500)
  if (sky) c.drawImage(sky, -(2222 - c.canvas.width) * fraction, -202 + sink * 0.29, 2222, 1214)
  else {
    c.fillStyle = '#071220'
    c.fillRect(0, 0, c.canvas.width, 720)
  }
  const warm = haze(b.map)
  const horizon = 482 + sink * 0.4
  gradient(c, 0, 0, c.canvas.width, horizon, '#19375108', warm + '73')
  c.save()
  c.globalAlpha = 0.79
  for (const o of state.layers[0]) {
    const xx = o.x - left * 0.48
    if (xx < -200 || xx > c.canvas.width + 210) continue
    if (b.map !== 1 || o.id !== 11) instance(c, o.id, o.k, xx, horizon + 94, o.size * 0.7, o.angle)
  }
  c.restore()
  gradient(c, 0, horizon - 162, c.canvas.width, 318, warm + '00', warm + '75')
  if (b.map !== 1) {
    c.save()
    c.globalCompositeOperation = 'screen'
    glow(c, 992 - 442 * fraction, 158 + sink * 0.18, 212, warm + '5a')
    c.restore()
  }
  c.save()
  c.translate(x, y)
  c.scale(z, z)
  c.globalAlpha = 0.78
  for (const o of state.layers[1]) {
    const xx = o.x + left * 0.17
    if (xx < left - 120 || xx > right + 120) continue
    if (o.id !== 10 || Math.abs(xx - b.marker) > 210)
      instance(c, o.id, o.k, xx, b.road(xx) + 15, o.size * 0.77, o.angle)
  }
  c.globalAlpha = 1
  for (let i = Math.floor(left / 512); i <= Math.floor(right / 512); i++)
    c.drawImage(paving(b, i), i * 512, 470)
  for (const [xx, yy, w] of b.platforms) {
    if (xx > right || xx + w < left) continue
    const h = Math.min(w * 0.2, 84)
    if (yy < 310) {
      c.fillStyle = '#19172391'
      for (const dx of [w * 0.145, w * 0.855]) c.fillRect(xx + dx, yy - 430, 4, 432)
    }
    sprite(c, 'p' + b.map, xx, yy - h * [0.045, 0.048, 0.07, 0.08, 0.054][b.map], w, h, 0, 0, 0)
  }
  for (const xx of b.route.cover) {
    if (xx < left - 90 || xx > right + 90) continue
    const yy = b.road(xx)
    c.fillStyle = '#0007'
    c.beginPath()
    c.ellipse(xx, yy, 66, 8, 0, 0, Math.PI * 2)
    c.fill()
    instance(c, 8, 2, xx, yy - 8, 119)
  }
  for (const [i, section] of b.route.sections.entries()) {
    const xx = section.flag,
      yy = b.road(xx)
    if (xx < left - 90 || xx > right + 90) continue
    instance(c, 10, i < b.zone ? 1 : 0, xx, yy, 318)
    if (i === b.zone) {
      c.fillStyle = '#17121bdd'
      c.fillRect(xx - 108, yy - 326, 216, 36)
      c.font = 'bold 17px UI'
      c.fillStyle = '#ffdc95'
      c.textAlign = 'center'
      c.fillText(b.waveLeft ? section.name : 'Sancağı al', xx, yy - 302)
    }
  }
  c.restore()
}
export function shore(c, b, t, v) {
  const left = -v.x / v.z
  const top = Math.floor(v.y + 661 * v.z)
  water(c, b, t, left, top)
  for (const o of b.scenery.layers[2]) {
    const x = (o.x - left * 1.17) * v.z
    if (x < -120 || x > c.canvas.width + 120) continue
    if (o.k === 2 || o.k === 3) instance(c, 8, o.k, x, top + 127, o.size * 0.78, o.angle)
  }
}
const shadowMap = surface(320, 282),
  mask = shadowMap.getContext('2d')
export function fighter(c, b, a, t) {
  const z = a.size
  // A foot-anchored dynamic silhouette map. Project it along the light, onto the nearest surface.
  let base = b.road(a.x)
  for (const [x, y, w] of b.platforms)
    if (a.x >= x && a.x <= x + w && y >= a.y - 3) base = Math.min(y, base)
  if (!a.dead) {
    mask.clearRect(0, 0, 320, 282)
    mask.save()
    mask.translate(152 - a.x, 260 - a.y)
    warrior(mask, a, t, z)
    mask.restore()
    c.save()
    c.translate(a.x, base)
    c.globalAlpha = 0.44 * clamp(1 - (base - a.y) / 302, 0, 1)
    c.transform(1, 0, 0.53, 0.085, 0, 0)
    mask.globalCompositeOperation = 'source-in'
    mask.fillStyle = '#10111e'
    mask.fillRect(0, 0, 320, 282)
    mask.globalCompositeOperation = 'source-over'
    c.drawImage(shadowMap, -152, -260)
    c.restore()
  }
  if (a.grounded && !a.dead) {
    for (let r = 1; r <= 4; r++) {
      c.fillStyle = '#09080f39'
      c.beginPath()
      c.ellipse(a.x, a.y, 14 * r, 1.8 * r, 0, 0, 2 * Math.PI)
      c.fill()
    }
  }
  // The silhouette is reused: ghosts behind a dash, a white blink on a fresh wound.
  const stamp = (dx, color, alpha) => {
    mask.globalCompositeOperation = 'source-in'
    mask.fillStyle = color
    mask.fillRect(0, 0, 320, 282)
    mask.globalCompositeOperation = 'source-over'
    c.save()
    c.globalAlpha = alpha
    c.drawImage(shadowMap, a.x + dx - 152, a.y - 260)
    c.restore()
  }
  if (a.dash > 0 && !a.dead)
    for (const k of [3, 2, 1])
      stamp(-(a.rollDir || a.dir) * k * 27, a.gear[1] === 20 ? '#8c1c2c' : '#cbb893', 0.26 - k * 0.055)
  const jolt = b.hitStop > 0 && a.hurt > 0.17 ? Math.sin(t * 190) * 3.2 : 0
  if (jolt) {
    c.save()
    c.translate(jolt, 0)
  }
  warrior(c, a, t, z)
  if (!a.dead && a.hurt > 0.13) stamp(0, '#fff3dd', (a.hurt - 0.13) * 7)
  if (jolt) c.restore()
}
export function finishLight(c, b) {
  const g = c.createRadialGradient(
    c.canvas.width / 2,
    352,
    340,
    c.canvas.width / 2,
    352,
    c.canvas.width * 0.62
  )
  g.addColorStop(0, '#102c3a00')
  g.addColorStop(1, '#09091c60')
  c.fillStyle = g
  c.fillRect(0, 0, c.canvas.width, 720)
}
