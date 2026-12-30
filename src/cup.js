import { items, bySlot, clamp, DEFAULT } from './items.js'
import { champions, rival, mates } from './story.js'
export { champions }
// 32 maç: her arenada dört, sonuncusu o arenanın şampiyonu. İlk sayı senin takımın.
const order = [0, 3, 1, 2, 4, 5, 6, 7]
const plan = [
  ['İlk Kan', [1, 1], 5], ['Üç Yabancı', [1, 1, 1], 7, 'rakip'], ['Omuz Omuza', [2, 2], 10], [null, [1, 1], 7],
  ['Yaprak Gölgesi', [1, 1, 1, 1], 8], ['Yalnız Kurt', [1, 2, 2], 10], ['Ağaç Evler', [2, 2, 2], 14, 'rakip'], [null, [1, 1], 8],
  ['Kor Çukuru', [1, 1, 1], 9], ['Dört Kapı', [1, 2, 2, 1], 12], ['Lav Düğünü', [3, 3], 18, 'rakip'], [null, [1, 2], 10],
  ['Uzun Menzil', [2, 2], 12], ['Buz Meydanı', [1, 1, 1, 1], 10], ['Kar Körlüğü', [2, 1, 2, 1], 15, 'rakip'], [null, [1, 1], 10],
  ['Boşluğun Kıyısı', [1, 1, 1], 10], ['Çifte Kuşatma', [2, 2, 2], 18, 'rakip'], ['Son Yemin', [3, 3], 22], [null, [1, 1], 12],
  ['Kanatların Altı', [1, 1, 1], 10], ['Dişliler', [2, 2, 1], 14], ['Asansör Savaşı', [3, 3], 22, 'rakip'], [null, [1, 1], 12],
  ['Çürük Tahta', [1, 1, 1, 1], 11], ['Gece Nöbeti', [2, 2], 14], ['Karan', [1, 1], 10, 'rakip'], [null, [1, 1, 1], 12],
  ['Kilitli Oda', [2, 2, 2], 18], ['Kaçış Yok', [1, 2, 2], 13], ['Son Yoldaşlık', [3, 3], 25, 'rakip'], [null, [1, 1], 15],
]
export const cup = plan.map(([name, format, target, who], n) => {
  const act = Math.floor(n / 4)
  return {
    n, act, arena: order[act], format, target, champion: name ? null : champions[act], rival: who === 'rakip', name: name || champions[act].name,
    skill: 0.14 + n * 0.0215, tier: clamp(1 + n * 0.115, 1, 4),
  }
})
export const names = [['Rurik', 1], ['Dara', 2], ['Korvin', 5], ['Sargon', 1], ['Selka', 2], ['Aylin', 4], ['Boran', 5], ['Eren', 0], ['Kaan', 3], ['Tuna', 0], ['Oben', 3], ['İlge', 4], ['Sencer', 5], ['Asel', 2]]
export const openTier = (won) => clamp(1 + Math.floor(won / 4), 1, 4)
const pick = (list, R) => list[Math.floor(R() * list.length)]
export function randomGear(tier, R = Math.random) {
  return [0, 1, 2, 3, 4, 5].map((slot) => {
    const cap = clamp(Math.floor(tier + R() * 1.1), 1, 4)
    const all = bySlot(slot, false).filter((i) => items[i].tier <= cap),
      top = all.filter((i) => items[i].tier >= cap - 1)
    return pick(top.length ? top : all, R)
  })
}
// Yoldaşlar birlikte kazandıkça ustalaşır.
export const mateSkill = (wins = 0) => clamp(0.4 + wins * 0.025, 0.4, 0.85)
export function rivalLine(past = []) {
  if (!past.length) return rival.first
  if (past.length >= 7) return rival.last
  const list = past.at(-1) ? rival.afterLoss : rival.afterWin
  return list[past.length % list.length]
}
export function roster(hero, game, tweak = 0, R = Math.random, party = []) {
  const total = game.format.reduce((a, b) => a + b),
    out = [hero],
    pool = names.filter(([, f]) => f !== hero.face).sort(() => R() - 0.5)
  const skill = clamp(game.skill + tweak - [0, 0, 0, 0.06, 0.13][game.format.length], 0.05, 1)
  for (let i = 1; i < total; i++) {
    const own = i < game.format[0],
      lead = i === game.format[0]
    if (own) {
      const m = party[i - 1] || { ...mates.filter((x) => !party.some((y) => y.id === x.id))[i - 1 - party.length], wins: 0 }
      out.push({ mate: true, name: m.name, face: m.face, gear: m.gear.length > 5 ? m.gear : [...m.gear, 50], up: hero.up, taste: m.taste, style: m.style, lines: { kill: m.kill }, skill: Math.max(mateSkill(m.wins), skill - 0.05) })
      continue
    }
    if (lead && game.champion) {
      const c = game.champion
      out.push({ ...c, champion: true, lines: { kill: c.kill }, skill })
      continue
    }
    if (lead && game.rival) {
      out.push({ name: rival.name, face: hero.face === 3 ? 0 : 3, gear: randomGear(clamp(game.tier + 0.4, 1, 4), R), rival: true, style: rival.style, lines: { kill: rival.kill }, taste: 0.35, skill: clamp(skill + 0.05, 0, 1) })
      continue
    }
    const [name, face] = pool[i % pool.length]
    out.push({ name, face, gear: randomGear(game.tier, R), skill: clamp(skill + (R() - 0.5) * 0.14, 0.05, 1), taste: R(), spare: R() < 0.3 ? 9 : undefined })
  }
  return out
}
export const prize = (game, first) => Math.round((90 + game.tier * 55 + (game.champion ? 160 : 0) + (game.rival ? 60 : 0)) * (first ? 1.6 : 1) / 5) * 5
export const trophyOf = (act) => Object.keys(items).map(Number).find((i) => items[i].trophy === act)
// Alıştırma: vurmayan üç hedef. Biri kalkanlı, biri kalkansız, biri dolaşıyor.
export const practice = {
  practice: true, arena: 0, format: [1, 3], target: 999, limit: 1e9, name: 'Alıştırma',
  roster: (hero) => [hero, { name: 'Kalkanlı', face: 1, gear: [0, 9, 13, 17, 40, 51], dummy: 'dur', skill: 0 }, { name: 'Kalkansız', face: 5, gear: [2, 9, 13, 17, 40, 50], dummy: 'dur', skill: 0 }, { name: 'Gezen', face: 4, gear: [0, 8, 16, 17, 40, 50], dummy: 'gez', skill: 0 }],
}
export { DEFAULT }
