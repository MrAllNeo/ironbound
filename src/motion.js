// Curves use a single contact time (.52) shared with the combat simulation.
// Time, wrist x/y, blade rotation, pelvis travel, torso pitch, compression.
const high = [
  [0, 44, 26, 0.61, 0, 0, 0],
  [0.17, 31, -17, -0.42, -4, -0.07, 4],
  [0.305, 8, -49, -1.04, -9, -0.19, 8],
  [0.412, 43, -41, -0.37, 1, -0.036, 3],
  [0.52, 64, 7, 1.57, 12, 0.245, 9],
  [0.666, 42, 45, 2.65, 14, 0.31, 15],
  [0.794, 29, 49, 2.31, 8, 0.16, 10],
  [1, 44, 26, 0.61, 0, 0, 0],
]
const low = [
  [0, 44, 26, 0.61, 0, 0, 0],
  [0.16, 31, 49, 1.68, -5, -0.048, 6],
  [0.31, 15, 61, 2.69, -8, -0.08, 18],
  [0.434, 50, 40, 2.48, 1, 0.12, 16],
  [0.52, 63, 4, 1.57, 9, 0.21, 10],
  [0.674, 41, -43, -0.18, 10, 0.12, 2],
  [0.792, 29, -20, -0.3, 4, 0.006, 0],
  [1, 44, 26, 0.61, 0, 0, 0],
]
const point = [
  [0, 44, 26, 0.61, 0, 0, 0],
  [0.29, 13, 33, 1.48, -9, -0.084, 12],
  [0.4, 22, 20, 1.59, -4, 0.056, 10],
  [0.52, 65, 13, 1.58, 16, 0.28, 14],
  [0.61, 62, 12, 1.6, 18, 0.31, 16],
  [0.8, 24, 24, 1.48, 4, 0.076, 7],
  [1, 44, 26, 0.61, 0, 0, 0],
]
const clamp = (x) => Math.max(0, Math.min(1, x))
export function poseAt(k, t) {
  let keys = k === 2 ? point : k === 1 ? low : high,
    i = 1
  while (i < keys.length - 1 && keys[i][0] < t) i++
  const b = keys[i],
    a = keys[i - 1],
    prev = keys[i - 2] || a,
    next = keys[i + 1] || b,
    d = b[0] - a[0],
    u = clamp((t - a[0]) / d)
  const f = u * u * (3 - 2 * u),
    m = d * u * (1 - u)
  const data = []
  for (let j = 1; j <= 6; j++) {
    const l = prev === a ? 0 : (b[j] - prev[j]) / (b[0] - prev[0])
    const r = next === b ? 0 : (next[j] - a[j]) / (next[0] - a[0])
    data.push(a[j] + f * (b[j] - a[j]) + m * ((1 - u) * l - u * r))
  }
  return data
}
// One contact, toe-off, recovery behind the hip, knee drive, then heel first.
export function stride(f, amount) {
  const u = (((f / (Math.PI * 2)) % 1) + 1) % 1
  const reach = (62 + 32 * amount) * 0.425
  if (u < 0.425) return [reach * (1 - (2 * u) / 0.425), 0, -0.12 * Math.max(0, 1 - u * 14)]
  const v = (u - 0.425) / 0.575,
    s = Math.sin(v * Math.PI)
  return [
    -reach * Math.cos(v * Math.PI) - s * 12,
    s * (32 + 11 * Math.cos(v * Math.PI)),
    s * (0.46 + 0.5 * Math.cos(v * Math.PI)) - 0.12 * v,
  ]
}
