// Arena taşları tek tek çizilmiş görsel değil: yükseklik haritası üretilip ışıklandırılıyor.
// Böylece her blokta gerçek kenar, çatlak ve leke oluyor, ölçek ne olursa olsun keskin kalıyor.
export function surface(w, h) {
  const el = document.createElement('canvas')
  el.width = Math.ceil(w)
  el.height = Math.ceil(h)
  return el
}
export const rand = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const palette = [
  { stone: [158, 145, 124], joint: [52, 45, 41], stain: [92, 104, 58], stainAt: 0.6, haze: '#cfdcea', dark: '#141a26', lamp: '#ffb45e', row: 40, wet: 0.08 },
  { stone: [98, 80, 74], joint: [20, 13, 14], stain: [146, 66, 30], stainAt: 0.56, haze: '#e08a45', dark: '#140a0c', lamp: '#ff7a2e', row: 46, wet: 0.2 },
  { stone: [138, 160, 186], joint: [40, 58, 84], stain: [226, 240, 252], stainAt: 0.55, haze: '#a9d6f5', dark: '#0b1a30', lamp: '#9fe0ff', row: 42, wet: 0.4 },
  { stone: [126, 76, 54], joint: [30, 15, 14], stain: [88, 42, 36], stainAt: 0.55, haze: '#f1b7c0', dark: '#1d0f16', lamp: '#ffc070', row: 34, wood: true, wet: 0.06 },
  { stone: [92, 80, 116], joint: [22, 14, 38], stain: [142, 88, 214], stainAt: 0.66, haze: '#c49cf0', dark: '#120a22', lamp: '#b98cff', row: 48, wet: 0.24 },
]
const cache = []
export function masonry(theme) {
  if (cache[theme]) return cache[theme]
  const N = 512,
    p = palette[theme],
    R = rand(91 + theme * 37)
  const grid = new Float32Array(64 * 64).map(() => R())
  const noise = (x, y, f) => {
    x = (x / N) * f
    y = (y / N) * f
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      s = u * u * (3 - 2 * u),
      t = v * v * (3 - 2 * v)
    const g = (a, b) => grid[((((b % f) + f) % f) % 64) * 64 + ((((a % f) + f) % f) % 64)]
    return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t
  }
  const fbm = (x, y, f) => noise(x, y, f) * 0.5 + noise(x, y, f * 2) * 0.27 + noise(x, y, f * 4) * 0.15 + noise(x, y, Math.min(64, f * 8)) * 0.08
  const rows = Math.round(N / p.row),
    rh = N / rows,
    H = new Float32Array(N * N),
    T = new Float32Array(N * N),
    J = new Float32Array(N * N)
  const layout = [...Array(rows)].map(() => {
    const cuts = []
    let x = R() * 60
    while (x < N - 34) {
      cuts.push(x)
      x += p.wood ? 170 + R() * 160 : 52 + R() * 62
    }
    return cuts.map((c, i) => ({ a: c, b: i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + N, tone: 0.8 + R() * 0.38, lift: R() * 0.2, tilt: (R() - 0.5) * 0.004, hue: R() }))
  })
  for (let y = 0; y < N; y++) {
    const r = Math.floor(y / rh),
      row = layout[r]
    for (let x = 0; x < N; x++) {
      const wob = (noise(x, y, 32) - 0.5) * 7
      let xx = x + wob,
        b = row.find((q) => xx >= q.a && xx < q.b)
      if (!b) {
        xx += N
        b = row.find((q) => xx >= q.a && xx < q.b) || row[0]
      }
      const yy = y - r * rh + (noise(x + 200, y, 32) - 0.5) * 4
      const d = Math.min(xx - b.a, b.b - xx, yy, rh - yy),
        edge = Math.max(0, Math.min(1, d / 6.5))
      const k = y * N + x
      const grain = p.wood ? noise(x * 0.25, y * 3.2, 40) * 0.5 + Math.sin((y - r * rh) * 1.1 + noise(x, y, 8) * 9) * 0.1 : fbm(x, y, 16)
      const crack = Math.abs(fbm(x + 90, y + 40, 6) - 0.5) < 0.008 ? 0.22 : 0
      H[k] = Math.sqrt(edge) * (0.72 + b.lift) + grain * 0.34 - crack + (xx - b.a) * b.tilt
      T[k] = b.tone * (0.86 + grain * 0.3)
      J[k] = edge
    }
  }
  const el = surface(N, N),
    c = el.getContext('2d'),
    im = c.createImageData(N, N)
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = y * N + x,
        at = (dx, dy) => H[((y + dy + N) % N) * N + ((x + dx + N) % N)]
      const nx = at(-1, 0) - at(1, 0) + 0.5 * (at(-3, 0) - at(3, 0)),
        ny = at(0, -1) - at(0, 1) + 0.5 * (at(0, -3) - at(0, 3))
      const light = Math.max(0.25, Math.min(1.7, 0.92 - nx * 0.75 - ny * 1.25))
      const cavity = Math.max(0, (at(-4, 0) + at(4, 0) + at(0, -4) + at(0, 4)) / 4 - H[k])
      const s = Math.max(0, Math.min(1, (fbm(x + 40, y + 300, 5) - p.stainAt) * 7))
      const spec = Math.max(0, light - 1.12) * p.wet * 260
      for (let ch = 0; ch < 3; ch++) {
        const base = (p.stone[ch] * (1 - s * 0.7) + p.stain[ch] * s * 0.7) * T[k]
        im.data[k * 4 + ch] = (p.joint[ch] * (1 - J[k]) + base * J[k]) * light * (1 - Math.min(0.6, cavity * 1.6)) + spec
      }
      im.data[k * 4 + 3] = 255
    }
  c.putImageData(im, 0, 0)
  return (cache[theme] = el)
}
