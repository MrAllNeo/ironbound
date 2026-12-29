import { items, trophies, towerTrophy } from './items.js'
export const maps = [
  'Günbatımı Hisarı',
  'Demir Ocağı',
  'Ayaz Kalesi',
  'Kanlı Akçaağaç',
  'Tutulma Tahtı',
]
export const tracks = ['Son Sancak', 'Çelik Nabız', 'Buzun Sesi', 'Kızıl Yaprak', 'Taçsız']
export const boss = ['Kara Muhafız', 'Örsün Efendisi', 'Ayaz Komutanı', 'Sessiz Ronin', 'Taç Yiyen']
export const lore = [
  'Yamaçtan geç, taş köprüyü tutan nöbetçileri aş ve kaleye yol aç.',
  'Demir Ocağı’na in. Köprülerdeki okçuları sustur ve cephaneliği ele geçir.',
  'Kuzey geçitlerini aş. Buz tutmuş kemerler, yay için iyi bir mevzi.',
  'Vadinin iki yakasını tutan muhafızlar köprüde seni bekliyor.',
  'Son surları geç ve tahtı koruyan komutanın sancağını indir.',
]
export const objective = [
  'Köprüyü geç, pusuyu atlat ve iç avluda yüzbaşıyı yen.',
  'Yoldaşınla surlara çık. Her sancağı almadan önce bölgeyi temizle.',
  'Kralı dört geçitten sağ çıkar. Önüne geçip okları kalkanınla durdur.',
  'Sadece yay kullan. Üst yoldan atış açısı bul ve beş sancağı al.',
  'İki yoldaşınla altı mevziyi ele geçir. Okçular yükseklerde.',
  'Üç savunma hattını geç ve son burçta komutanı yen.',
]
export const modes = [
  'Düello',
  'Birlik Savaşı',
  'Kralı Koru',
  'Okçu Sınavı',
  'Kuşatma',
  'Hükümdar',
  'Sonsuz Kule',
]
export const names = [
  ['İlk Kan', 'Kırık Mühür', 'Kralın Yolu', 'Sur Okçusu', 'Son Kapı'],
  ['Kızıl Çelik', 'Zincirler', 'Erimiş Taç', 'Köz Yağmuru', 'İsyan'],
  ['Donmuş Nehir', 'Kutup Yıldızı', 'Buzdan Taht', 'Tipi', 'Beyaz Geçit'],
  ['Yaprak Dansı', 'İkiz Bıçaklar', 'Gece Nöbeti', 'Rüzgâr', 'Kızıl Köprü'],
  ['Kül Çemberi', 'Kayıp Ruhlar', 'Gölge Kral', 'Kara Güneş', 'Son Yemin'],
]
export const chapter = (n) => Math.floor(n / 6),
  mission = (n) => names[chapter(n)][n % 6] || boss[chapter(n)]
export const allies = ['Mira', 'Toran', 'Ekin', 'Bora']
export const roles = ['Okçu', 'Kalkan ustası', 'Mızrakçı', 'Baltacı']
export const slot = ['Silah', 'Zırh', 'Miğfer', 'Yay']
// Stable ids also let old saves and ally loadouts use the same compact inventory.
export const itemNames = Object.fromEntries(Object.entries(items).map(([id, v]) => [id, v.name]))
export const catalog = Object.keys(items).map(Number)
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const type = (id) => id
export const category = (id) => items[id].slot
export const itemName = (id) => itemNames[id]
export const cost = (id) => items[id].price
export const itemStat = (id, s) => {
  const t = Math.min(4, chapter(s.cleared)),
    u = s.up[id] || 0,
    v = items[id]
  // Upgrades scale with the item, so a forged weapon really outpaces the enemy.
  if (v.slot === 0)
    return { atk: v.damage + t * 6 + Math.round(v.damage * 0.2 * u), rate: v.rate, reach: v.reach }
  if (v.slot === 1) return { hp: v.hp + t * 17 + u * 10, speed: v.speed }
  if (v.slot === 2) return { hp: v.hp + t * 7 + u * 5, stamina: v.stamina + t * 4 + u * 4 }
  return { atk: v.damage + t * 5 + Math.round(v.damage * 0.2 * u), rate: v.rate }
}
export function heroStats(s) {
  const [w, a, h, b] = s.gear.map((i) => itemStat(i, s))
  const [sword, guard, hunter] = s.tree
  return {
    ...w,
    atk: Math.round(w.atk * (sword ? 1.1 : 1)),
    hp: 76 + a.hp + h.hp + s.cleared * 3 + (guard ? 28 : 0),
    speed: a.speed,
    stamina: 90 + h.stamina,
    bow: Math.round(b.atk * (hunter ? 1.12 : 1)),
    bowRate: b.rate * (hunter >= 2 ? 0.84 : 1),
  }
}
export const statsText = (i, s) =>
  Object.entries(itemStat(i, s))
    .map(
      ([k, v]) =>
        ({
          hp: 'Can',
          speed: 'Hız',
          atk: 'Hasar',
          reach: 'Menzil',
          rate: 'Aralık',
          stamina: 'Enerji',
        })[k] +
        ' ' +
        v +
        (k === 'rate' ? ' sn' : '')
    )
    .join('   ·   ')
// Regional duplicates collapse into one item. Keep the highest upgrade and
// reimburse the ore spent on other copies, plus their former gold value.
const legacy = [0, 1, 1, 3, 0, 5, 0, 3, 8, 9, 8, 9, 9, 13, 13, 13, 16, 17, 18, 18]
const legacyCost = (id) => 65 + 15 * (id % 5)
export function migrate(s) {
  if (s.inventoryVersion === 2) return s
  const convert = (id) => legacy[id % 20]
  const owned = new Set(),
    up = {}
  const spent = (u) => (u * (u + 1)) / 2
  const pending = s.unclaimed?.taken?.map((d) => d.item) ?? []
  const ids = [...new Set([...s.owned, ...s.gear, s.spare, 0, 8, 9, 13, 17])].sort((a, b) => a - b)
  // Complete a pending 3.1 choice without opening its retired reward screen.
  const gift = pending.find((id) => !ids.some((other) => convert(other) === convert(id))) ?? pending[0]
  if (gift != null) ids.push(gift)
  for (const id of ids) {
    const target = convert(id)
    if (!catalog.includes(target)) continue
    const old = up[target] || 0,
      level = s.up[id] || 0
    if (owned.has(target)) {
      s.coins += legacyCost(id) + 90 * Math.floor(id / 20)
      s.ore += spent(Math.min(old, level))
    }
    if (level > old) up[target] = level
    owned.add(target)
  }
  s.up = up
  s.owned = [...owned]
  s.gear = s.gear.map(convert)
  s.spare = s.gear[1] === 8 ? 9 : 8
  for (const key of Object.keys(s.kits)) s.kits[key] = s.kits[key].map(convert)
  delete s.unclaimed
  s.inventoryVersion = 2
  return s
}
const key = 'iron.v1'
export function load() {
  let s = {
    cleared: 0,
    coins: 145,
    face: 0,
    helmet: false,
    spare: 9,
    kits: {},
    ore: 3,
    gear: [0, 8, 13, 17],
    owned: [0, 8, 13, 17, 9],
    up: {},
    squad: [0],
    training: [0, 0, 0, 0],
    best: 0,
    tree: [0, 0, 0],
    expert: false,
    elite: {},
    music: 0.52,
    fx: 0.66,
    shake: true,
    tutorial: true,
    records: {},
    level: 1,
  }
  try {
    Object.assign(s, JSON.parse(localStorage.getItem(key) || '{}'))
  } catch {}
  return grant(migrate(s))
}
// Trophies earned before this version, or after a tower run, arrive without replaying.
export function grant(s) {
  for (const [n, id] of Object.entries(trophies))
    if (n < s.cleared && !s.owned.includes(id)) s.owned.push(id)
  if (s.best >= towerTrophy.floor && !s.owned.includes(towerTrophy.item)) s.owned.push(towerTrophy.item)
  return s
}
export function save(s) {
  try {
    localStorage.setItem(key, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}
export function reward(s, n, r) {
  const endless = n === 30,
    bossFight = n % 6 === 5,
    t = chapter(n)
  const first = !endless && r.won && n === s.cleared
  const stars = r.won ? 1 + Number(!r.deaths) + Number(r.hp >= 0.55) : 0
  let coins = endless
    ? r.kills * 8 + (r.won ? 22 : 0)
    : r.won
      ? (first ? 105 + 65 * t : 45 + 25 * t) + (bossFight ? 100 : 0)
      : Math.min(30, r.kills * 5)
  const ore = r.won ? (endless ? 1 : bossFight ? 5 : 2) : 0
  if (s.expert) coins = Math.floor(coins * 1.6)
  if (s.gear[2] === 15) coins = Math.floor(coins * 1.2)
  s.coins += coins
  s.ore += ore
  const prize = first ? trophies[n] : endless && r.won && r.floor >= towerTrophy.floor ? towerTrophy.item : undefined
  const loot = prize != null && !s.owned.includes(prize) ? prize : undefined
  if (endless && r.won) s.best = Math.max(s.best, r.floor)
  if (!endless && r.won) {
    const rec = s.expert ? s.elite : s.records
    rec[n] = Math.max(rec[n] || 0, stars)
    if (first) s.cleared++
  }
  grant(s)
  const result = {
    coins,
    ore,
    stars,
    first,
    won: r.won,
    loot,
    end: endless,
    n,
    floor: r.floor,
    kills: r.kills,
    time: Math.round(r.time),
  }
  return result
}
export const talents = [
  [
    'Düellocu',
    'sword',
    [
      'Yakın dövüş hasarın %10 artar.',
      'Ağır saldırı 8 daha az enerji harcar.',
      'Karşılama için 45 ms daha fazla süren olur.',
    ],
  ],
  [
    'Muhafız',
    'shield',
    [
      'Azami canın 28 artar.',
      'Kaçışın daha çabuk yenilenir.',
      'Dinlenirken dayanıklılığın %25 daha hızlı yenilenir.',
    ],
  ],
  [
    'Avcı',
    'bow',
    [
      'Okların %12 daha fazla hasar verir.',
      'Yayını %16 daha hızlı gerersin.',
      'Tam çekiş tekniği ok hasarını %10 artırır.',
    ],
  ],
]
export const points = (s) => Math.min(6, Math.floor(s.cleared / 3)) - s.tree.reduce((a, b) => a + b, 0)
