import { spanFor } from './moves.js'
// Entries describe a sector from left to right. A sentry keeps the high ground,
// a skirmisher retreats on foot. Archery trials never spawn melee enemies.
const fronts = [
  ['scout spear scout', 'shield axe', 'scout sentry spear', 'flank axe bow scout', 'captain'],
  ['scout bow spear', 'shield scout bow', 'flank spear sentry', 'axe bow scout', 'shield bow captain'],
  ['scout bow', 'flank axe', 'shield sentry', 'spear axe'],
  ['bow sentry', 'sentry bow', 'bow bow', 'sentry sentry', 'bow marksman'],
  [
    'scout spear bow axe',
    'flank axe sentry scout',
    'shield bow spear bow',
    'flank scout bow axe',
    'shield sentry axe scout',
    'spear bow captain',
  ],
  ['spear bow', 'shield axe', 'flank sentry', 'boss'],
  ['scout bow', 'shield spear', 'flank sentry', 'axe bow'],
]
export function formation(mode, zone, floor) {
  const line = fronts[mode][zone].split(' ')
  if (mode === 6) {
    if (floor % 2 === 0) line[0] = ['spear', 'axe', 'scout', 'shield'][zone]
    if (zone === 3 && floor % 3 === 0) line[0] = 'captain'
    line.push(...['scout', 'bow', 'axe'].slice(0, Math.floor(floor / 2)))
  }
  return line
}
const hints = {
  shield: 'Kalkanı ağır darbeyle kır',
  flank: 'Pusu! Arkana dikkat et',
  spear: 'Mızraklıya yaklaşmak için kaçış yap',
  bow: 'Okçuyu yayla hedef al',
  sentry: 'Okçunun yanına zıpla veya yaya geç',
  captain: 'Yüzbaşı gardını indirince vur',
  boss: 'Komutanın ağır hamlesinden kaçın',
  axe: 'Baltaya karşı zamanında kalkan kaldır',
}
const orders = [
  [],
  [
    'Okçuya odaklanma emri ver',
    'Önce kalkanı kır',
    'Yoldaşını pusudan koru',
    'Okçuyu sustur',
    'Yüzbaşıya birlikte saldır',
  ],
  ['Kralın önüne geç', 'Kralın arkasını koru', 'Okları kalkanınla kes', 'Kralı son sancağa götür'],
  [
    'Yükseğe çık ve nişan al',
    'Okların altından geç',
    'Zıplayarak atış açısı bul',
    'Çapraz ateşten kaç',
    'Başokçuyu indir',
  ],
  [
    'Ön hattı birlikte yar',
    'Arkadan geleni karşıla',
    'Kalkanlıyı geç ve okçuları vur',
    'Birliğini yanında tut',
    'Üst yolu ele geçir',
    'Yüzbaşıyı kuşat',
  ],
  [
    'Okçuyu etkisiz hâle getir',
    'Ağır darbeyle kalkanı kır',
    'Pusuya dikkat et',
    'Komutanın ağır hamlesinden kaçın',
  ],
]
const spacing = [
  [0],
  [0, 420],
  [-154, 357],
  [-220, 157, 566],
  [-301, 43, 363, 614],
  [-358, -64, 215, 433, 633],
]
export function deploy(b, z) {
  const index = b.zone,
    mode = b.mode
  const line = z.line
  b.tipAge = 0
  b.tip = orders[mode]?.[index] || hints[line.find((role) => role !== 'scout')] || 'Sancağı ele geçir'
  const low = z.upper.filter((p) => p[1] > 574 + z.delta - 195).sort((a, c) => a[0] - c[0])
  const used = new Set()
  line.forEach((role, i) => {
    const offset = role === 'flank' ? -490 : spacing[line.length][i]
    const style = ['sentry', 'marksman'].includes(role) ? 'bow' : role
    const a = b.spawn(role === 'boss' ? 'boss' : 'foe', 1, z.center + offset, (index + i) % 4)
    a.style = style
    a.bow = style === 'bow'
    a.sentry = role === 'sentry' || role === 'marksman'
    a.alert = i === 0 || a.boss ? 805 : a.bow ? 790 : i === 1 ? 494 : 375
    a.wake = false
    if (!a.boss) {
      a.atk *= mode === 0 ? 0.79 : mode === 2 ? 0.78 : 0.86
      // Later regions bring heavier arms, so a trophy is seen in use before it is won.
      const late = b.region > 1
      a.gear[0] =
        { scout: late && i % 2 ? 4 : 0, spear: 3, axe: late && i % 2 ? 2 : 1, flank: 5, captain: late ? 6 : 0 }[
          style
        ] ?? 0
    }
    if (a.bow || style === 'flank') {
      const choices = low.filter((p) => !used.has(p))
      const perch = choices.sort(
        (l, r) => Math.abs(l[0] + l[2] / 2 - a.x) - Math.abs(r[0] + r[2] / 2 - a.x)
      )[0]
      if (perch) {
        used.add(perch)
        a.x = perch[0] + perch[2] * 0.5
        a.y = perch[1]
      }
      if (style === 'flank') a.ambush = Math.max(z.center - 245, a.x + 108)
      else a.bowRate = mode === 3 ? 1.3 : 1.64
      if (role === 'marksman') {
        a.name = 'Başokçu'
        a.bowRate = 1.04
        a.max = a.hp = Math.round(a.max * 1.35)
        a.gear[3] = 18
      }
    }
    if (style === 'scout' || style === 'flank') a.speed *= 1.32
    if (style === 'spear') {
      a.reach = 151
      a.speed *= 0.82
    }
    if (style === 'axe') {
      a.atk *= 1.29
      a.rate = 1.1
    }
    if (style === 'shield' || style === 'captain') {
      a.bulwark = true
      a.helmet = true
      a.gear[1] = 9
      a.gear[2] = 13
      a.size = 0.87
      a.stamina = a.energy = 64
      a.speed *= 0.8
      a.braceTime = 0
      a.guardRest = 0
      if (style === 'captain') {
        a.hp = a.max = Math.round(a.max * (mode === 0 ? 2.65 : 1.62))
        a.atk *= mode === 0 ? 1.53 : 1.18
        a.name = 'Yüzbaşı'
        a.size = 0.98
        a.reach = 139
        a.helmet = false
        a.speed *= 1.4
      }
    }
    a.home = a.x
  })
}

export function defend(b, a, dt, r, dy) {
  a.guardRest = Math.max(0, a.guardRest - dt)
  if (a.style === 'captain' && !a.rush && a.hp <= a.max * 0.5) {
    a.rush = true
    a.speed *= 1.35
    a.rate = 0.64
    b.text(a, 'Son hamle')
  }
  if (!a.guardRest && !a.swing && a.grounded && r < 485 && Math.abs(dy) < 99 && a.energy >= 15) {
    a.braceTime = a.rush ? 0.73 : 1.46
    a.guardRest = a.braceTime + 1.95
    a.energy = a.stamina
  }
  if (a.braceTime > 0) {
    if (r < 154 || Math.abs(dy) > 95) a.braceTime -= dt
    else a.guardRest += dt
    a.block = true
    a.vx = a.dir * (r > 105 ? a.speed * 0.84 : 0)
    if (a.braceTime <= 0 && r < a.reach + 26) {
      a.heavy = 1
      a.wind = a.windMax = 0.34 + 0.3 * spanFor(a, true)
      a.block = false
    }
    return true
  }
  return false
}
