import { items, bySlot, clamp } from './items.js'
// 20 maç: her arenada dört, sonuncusu o arenanın şampiyonu. İlk sayı senin takımın.
export const champions = [
  { name: 'Kara Muhafız', face: 3, gear: [0, 10, 13, 17, 40], taste: 0.25 },
  { name: 'Sessiz Ronin', face: 2, gear: [4, 20, 16, 18, 40], taste: 0.35 },
  { name: 'Örs Efendisi', face: 1, gear: [2, 11, 14, 17, 41], taste: 0.05 },
  { name: 'Ayaz Komutanı', face: 5, gear: [3, 12, 14, 19, 40], taste: 0.9 },
  { name: 'Taç Yiyen', face: 4, gear: [7, 21, 30, 23, 42], taste: 0.5 },
]
const order = [0, 3, 1, 2, 4]
const plan = [
  ['İlk Kan', [1, 1], 5], ['Üç Yabancı', [1, 1, 1], 7], ['Omuz Omuza', [2, 2], 10], [null, [1, 1], 7],
  ['Yaprak Gölgesi', [1, 1, 1, 1], 8], ['Yalnız Kurt', [1, 2, 2], 10], ['Ağaç Evler', [2, 2, 2], 14], [null, [1, 1], 8],
  ['Kor Çukuru', [1, 1, 1], 9], ['Dört Kapı', [1, 2, 2, 1], 12], ['Lav Düğünü', [3, 3], 18], [null, [1, 2], 10],
  ['Uzun Menzil', [2, 2], 12], ['Buz Meydanı', [1, 1, 1, 1], 10], ['Kar Körlüğü', [2, 1, 2, 1], 15], [null, [1, 1], 10],
  ['Boşluğun Kıyısı', [1, 1, 1], 10], ['Çifte Kuşatma', [2, 2, 2], 18], ['Son Yemin', [3, 3], 22], [null, [1, 1], 12],
]
export const cup = plan.map(([name, format, target], n) => {
  const act = Math.floor(n / 4)
  return {
    n, act, arena: order[act], format, target, champion: name ? null : champions[act], name: name || champions[act].name,
    skill: 0.14 + n * 0.031, tier: clamp(1 + n * 0.17, 1, 4),
  }
})
export const names = [['Rurik', 1], ['Mira', 2], ['Toran', 3], ['Yrsa', 4], ['Korvin', 5], ['Sargon', 1], ['Selka', 2], ['Harun', 3], ['Aylin', 4], ['Boran', 5], ['Eren', 0], ['Vuk', 1], ['Dara', 2], ['Kaan', 3]]
export const openTier = (won) => clamp(1 + Math.floor(won / 4), 1, 4)
const pick = (list, R) => list[Math.floor(R() * list.length)]
export function randomGear(tier, R = Math.random) {
  // Çoğu parça kendi kademesinde, arada bir üstünden bir şey çıkar.
  return [0, 1, 2, 3, 4].map((slot) => {
    const cap = clamp(Math.floor(tier + R() * 1.1), 1, 4)
    const all = bySlot(slot).filter((i) => items[i].tier <= cap)
    const top = all.filter((i) => items[i].tier >= cap - 1)
    return pick(top.length ? top : all, R)
  })
}
export function roster(hero, game, tweak = 0, R = Math.random) {
  const total = game.format.reduce((a, b) => a + b),
    out = [hero],
    pool = names.filter(([, f]) => f !== hero.face).sort(() => R() - 0.5)
  // Çok takımlı maçta herkes herkese vurur; rakipler orada bir tık daha acemi.
  const skill = clamp(game.skill + tweak - [0, 0, 0, 0.04, 0.13][game.format.length], 0.05, 1)
  for (let i = 1; i < total; i++) {
    const mate = i < game.format[0],
      boss = game.champion && i === game.format[0]
    if (boss) {
      out.push({ ...game.champion, champion: true, skill: clamp(skill + 0.03, 0, 1) })
      continue
    }
    const [name, face] = pool[i % pool.length],
      gear = randomGear(game.tier, R)
    out.push({ name, face, gear, skill: clamp(mate ? Math.max(0.35, skill) : skill + (R() - 0.5) * 0.14, 0.05, 1), taste: R(), spare: R() < 0.3 ? 9 : undefined })
  }
  return out
}
export const prize = (game, first) => Math.round((90 + game.tier * 55 + (game.champion ? 160 : 0)) * (first ? 1.6 : 1) / 5) * 5
