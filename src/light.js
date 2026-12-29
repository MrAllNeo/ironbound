// RGBE irradiance probes from Blender's CC0 studio skies. Precompute lights
// and normals on scene changes. The CPU renderer also runs in WebViews without WebGL.
const sky = Uint8Array.from(atob(ASSETS.probes), (x) => x.charCodeAt(0))
function sample(m, u, v) {
  const j = (m * 8192 + (v & 63) * 128 + (u & 127)) * 4,
    e = 2 ** (sky[j + 3] - 136)
  return [sky[j] * e, sky[j + 1] * e, sky[j + 2] * e]
}
const clip = (x) => Math.max(0, Math.min(1, x)),
  tone = (x) => 255 * Math.pow(x / (1 + x), 0.48)
function surface(w, h) {
  let a = document.createElement('canvas')
  a.width = w
  a.height = h
  return a
}
let cache
export function lighting(map, img) {
  if (!img.naturalWidth) return
  if (cache?.map === map) return cache
  const bright = [76, 32, 41, 76, 36][map]
  const sun = sample(map, bright, [34, 52, 32, 33, 34][map]),
    peak = Math.max(...sun)
  const key = sun.map((ch) => 0.32 + (0.68 * ch) / peak)
  const env = surface(128, 30),
    ectx = env.getContext('2d')
  const tex = ectx.createImageData(128, 30)
  for (let i = 0; i < 128 * 30; i++) {
    const rgb = sample(map, (i % 128) + bright - 92, 62 - Math.floor(i / 128))
    for (let j = 0; j < 3; j++) tex.data[4 * i + j] = tone(rgb[j])
    tex.data[4 * i + 3] = 255
  }
  ectx.putImageData(tex, 0, 0)
  const skybox = surface(1920, 1050),
    ctx = skybox.getContext('2d')
  ctx.drawImage(img, 0, 0, 1920, 1050)
  ctx.save()
  ctx.globalCompositeOperation = 'soft-light'
  ctx.globalAlpha = map === 1 ? 0.12 : 0.28
  ctx.drawImage(env, 0, 0, 1920, 490)
  ctx.restore()
  // Luminance threshold prevents fogging dark walls. Grade only the environment.
  const small = surface(480, 263),
    c = small.getContext('2d', { willReadFrequently: true })
  c.drawImage(skybox, 0, 0, 480, 263)
  const a = c.getImageData(0, 0, 480, 263),
    d = a.data
  for (let i = 0; i < d.length; i += 4) {
    let y = 0.24 * d[i] + 0.66 * d[i + 1] + 0.1 * d[i + 2]
    const pass = clip((y - 214) / 35)
    d[i + 3] = Math.floor(190 * pass * pass)
  }
  c.putImageData(a, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  if ('filter' in ctx) ctx.filter = 'blur(14px)'
  ctx.drawImage(small, 0, 0, 1920, 1050)
  ctx.restore()
  ctx.globalCompositeOperation = 'soft-light'
  const split = ctx.createLinearGradient(0, 0, 0, 1050)
  split.addColorStop(0, '#ffae6145')
  split.addColorStop(0.52, '#ffb77125')
  split.addColorStop(1, '#12677d70')
  ctx.fillStyle = split
  ctx.fillRect(0, 0, 1920, 1050)
  ctx.globalCompositeOperation = 'source-over'
  const film = ctx.getImageData(0, 0, 1920, 1050)
  let seed = 84
  for (let i = 0; i < film.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    const v = seed >> 29
    for (let j = 0; j < 3; j++) film.data[i + j] += v
  }
  ctx.putImageData(film, 0, 0)
  cache = { map, key, env, skybox }
  return cache
}
// Derive a two-band height/normal map from the large joints and hairline cracks
// of a tile, with directional lighting, occlusion and a damp specular lobe.
export function relief(image, b, map, light) {
  const [x, y, w, h] = b,
    canvas = surface(w, h),
    c = canvas.getContext('2d', { willReadFrequently: true })
  c.drawImage(image, x, y, w, h, 0, 0, w, h)
  const pixels = c.getImageData(0, 0, w, h),
    d = pixels.data
  const H = new Float32Array(w * h)
  for (let i = 0; i < H.length; i++) H[i] = (d[4 * i] + 2 * d[4 * i + 1] + d[4 * i + 2]) / 1020
  const metal = map === 1 ? 0.55 : 0.025,
    rough = [0.62, 0.46, 0.28, 0.73, 0.58][map]
  for (let j = 4; j < h - 4; j++)
    for (let i = 4; i < w - 4; i++) {
      const p = j * w + i
      if (!d[4 * p + 3]) continue
      const a = H[p],
        nx = (H[p - 4] - H[p + 4]) * 0.61 + (H[p - 1] - H[p + 1]) * 0.38
      const ny = (H[p - 4 * w] - H[p + 4 * w]) * 0.61 + (H[p - w] - H[p + w]) * 0.38
      const cavity = clip((H[p - 4] + H[p + 4] + H[p - 4 * w] + H[p + 4 * w]) * 0.25 - a)
      const facing = clip((0.65 + 0.48 * nx - 0.59 * ny) / Math.sqrt(1 + nx * nx + ny * ny))
      const r = rough + Math.sin(p * 0.051) * 0.035 - (j < 20 ? 0.16 : 0) + cavity * 0.2
      const gloss = (1 - r) ** 2 * facing ** 6
      for (let ch = 0; ch < 3; ch++) {
        const base = d[p * 4 + ch]
        d[p * 4 + ch] =
          base * (0.78 + facing * 0.33 - cavity * 0.56) + gloss * (100 + base * metal) * light.key[ch]
      }
    }
  c.putImageData(pixels, 0, 0)
  return canvas
}
