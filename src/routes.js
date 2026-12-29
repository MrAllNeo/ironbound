import { deploy, formation } from './encounters.js'
import { clamp } from './data.js'
// Width is in world units. Each sector has a continuous low road and a second route.
// Rectangles [center offset, height over the road, length] are one-way ledges.
const routes = [
  [
    'Dış Kapı',
    [
      [-492, 142, 268],
      [28, 170, 365],
      [486, 128, 264],
    ],
  ],
  [
    'İkiz Kuleler',
    [
      [-588, 130, 217],
      [-342, 292, 321],
      [0, 446, 360],
      [348, 284, 327],
      [556, 126, 206],
    ],
  ],
  [
    'Kırık Köprü',
    [
      [-478, 166, 369],
      [-64, 182, 254],
      [365, 164, 397],
    ],
  ],
  [
    'Dar Geçit',
    [
      [-538, 153, 195],
      [-255, 317, 255],
      [203, 302, 276],
      [410, 146, 333],
    ],
  ],
  [
    'Su Kemeri',
    [
      [-532, 158, 261],
      [-211, 167, 246],
      [136, 161, 260],
      [492, 161, 306],
      [-36, 339, 518],
    ],
  ],
  [
    'İç Avlu',
    [
      [-560, 160, 294],
      [571, 157, 280],
      [-317, 310, 265],
      [277, 318, 249],
    ],
  ],
  [
    'Gözcü Sırtı',
    [
      [-562, 136, 226],
      [-310, 260, 186],
      [-65, 362, 210],
      [191, 451, 270],
      [337, 162, 260],
      [545, 305, 224],
    ],
  ],
  [
    'Tersane',
    [
      [-445, 133, 365],
      [-90, 279, 334],
      [250, 132, 241],
      [492, 285, 197],
    ],
  ],
  [
    'Hisar Yolu',
    [
      [-530, 155, 360],
      [-167, 318, 333],
      [194, 163, 334],
      [536, 323, 260],
    ],
  ],
  [
    'Son Burç',
    [
      [-552, 131, 221],
      [-299, 266, 235],
      [333, 260, 245],
      [571, 132, 219],
      [25, 411, 290],
    ],
  ],
]
const plans = [
  [0, 2, 1, 7, 5],
  [2, 3, 8, 4, 5],
  [0, 4, 7, 5],
  [6, 1, 4, 8, 3],
  [3, 7, 1, 6, 4, 9],
  [2, 8, 5, 9],
  [0, 1, 3, 7],
]
export const routeCount = (m) => plans[m].length
export function plan(n, map, mode, floor) {
  const seed = 17 * n + floor * 31 + map * 7
  const sections = [],
    platforms = [],
    cover = []
  let start = 0
  const order = plans[mode]
  for (let i = 0; i < order.length; i++) {
    const last = i === order.length - 1,
      final = mode === 5 && last
    const layout = final ? 9 : (order[i] + Math.floor(n / 6) * 3 + (mode === 6 ? floor : 0)) % 10
    const [name, rows] = routes[layout]
    const span = 1530 + ((seed + i * 5) % 4) * 86
    const center = start + span * 0.5
    const delta = [0, 43, -31, 25, -12][(map + i) % 5]
    const dir = (seed + i) % 2 ? 1 : -1
    const upper = rows.map(([x, h, w]) => [center + x * dir - w / 2, 574 + delta - h, w])
    platforms.push(...upper)
    const line = formation(mode, i, floor)
    sections.push({
      line,
      count: line.length,
      name,
      upper,
      start,
      center,
      delta,
      span,
      end: start + span,
      flag: start + span - 192,
      final,
    })
    if (!final && layout !== 5) cover.push(center + (i % 2 ? 258 : -264))
    start += span
  }
  return { width: start, sections, platforms, cover, seed }
}
export function road(route, x) {
  const a = route.sections.find((s) => x < s.end) || route.sections.at(-1)
  const u = clamp((x - a.start) / a.span, 0, 1),
    bell = Math.min(1, Math.min(u, 1 - u) * 5)
  const v = x + route.seed * 31
  return (
    574 +
    bell * (a.delta + 15 * Math.sin(v * 0.0053) + 4 * Math.sin(v * 0.024) + 1.6 * Math.sin(v * 0.055))
  )
}
export function placeEnemies(b) {
  const zone = b.route.sections[b.zone]
  b.fighters = b.fighters.filter((a) => !a.side)
  b.waveLeft = zone.count
  deploy(b, zone)
}
// One banner is a real checkpoint. Clearing it still requires the player to traverse the ground.
export function capture(b) {
  const p = b.player,
    z = b.route.sections[b.zone]
  if (b.waveLeft || p.dead || b.pending || p.x < z.flag - 47) return
  if (b.zone === b.route.sections.length - 1) {
    b.pending = b.mode === 6 ? 'rest' : 'win'
    return 'win'
  }
  b.zone++
  b.checkpoint = z.flag
  for (const a of b.fighters) {
    if (a.side || a.dead) continue
    a.hp = Math.min(a.max, a.hp + a.max * (a.role === 'king' ? 0.16 : 0.32))
    a.energy = a.stamina
  }
  b.text(p, 'Sancak alındı')
  placeEnemies(b)
  return 'flag'
}
