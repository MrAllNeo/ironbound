import test from 'node:test'
import assert from 'node:assert/strict'
import { arenas } from '../src/arenas.js'
import { navigation, route } from '../src/nav.js'
import { Match } from '../src/game.js'
import { items, catalog, starters, fighterStats } from '../src/items.js'
import { cup, roster, prize, openTier } from '../src/cup.js'
const rng = (s) => () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
const base = [0, 9, 13, 17, 40]
const play = (o, sec = 320) => {
  const m = new Match(o)
  for (let i = 0; i < 90 * sec && m.phase !== 'end'; i++) {
    m.tick(1 / 90, null)
    m.sounds.length = m.events.length = 0
    for (const a of m.fighters) assert(Number.isFinite(a.x + a.y + a.hp))
  }
  return m
}
const crew = (n) => [...Array(n)].map((_, i) => ({ name: 'B' + i, face: i % 6, gear: base, skill: 0.6 }))
const duel = (more = {}) => {
  const m = new Match({ arena: 0, format: [1, 1], target: 5, roster: [{ name: 'a', face: 0, gear: base, human: true, ...more }, { name: 'b', face: 1, gear: base }], rnd: rng(3) })
  m.phase = 'play'
  const [a, b] = m.fighters
  Object.assign(a, { x: 600, y: 1080, dir: 1 })
  Object.assign(b, { x: 690, y: 1080, dir: -1, human: true })
  return { m, a, b }
}
const steps = (m, sec, f) => {
  for (let i = 0; i < sec * 90; i++) m.tick(1 / 90, (q) => f(q, i / 90) || {})
}
test('En yavaş ve en hızlı zırhla her platforma gidilir ve dönülür', () => {
  for (const arena of arenas)
    for (const [speed, air] of [[224, 0], [352, 1]]) {
      const n = navigation(arena, speed, air)
      assert(n.list.length > 18)
      for (const s of n.list) for (const g of n.list) assert(route(n, s.id, (s.a + s.b) / 2, g.id, g.a), arena.name)
    }
})
test('Her arena ve format biter; hedefe ulaşan takım kazanır', () => {
  const formats = [[1, 1], [1, 1, 1], [1, 2, 2], [1, 2, 2, 1], [3, 3]]
  for (let arena = 0; arena < 5; arena++) {
    const format = formats[arena]
    const m = play({ arena, format, target: 6, roster: crew(format.reduce((a, b) => a + b)), rnd: rng(arena + 11) })
    assert.equal(m.phase, 'end')
    assert.equal(m.winner.score, Math.max(...m.teams.map((t) => t.score)))
    assert(m.winner.score >= 6 || m.time >= 300)
    assert.equal(m.fighters.reduce((s, a) => s + a.kills, 0), m.teams.reduce((s, t) => s + t.score, 0))
  }
})
test('Vuruş, ağır vuruş, blok ve tam zamanında blok', () => {
  let { m, a, b } = duel()
  steps(m, 0.6, (q, t) => q === a && { aimX: b.x, aimY: 1000, attackHit: t === 0, attack: t < 0.03 })
  const light = b.max - b.hp
  assert(light > 0)
  ;({ m, a, b } = duel())
  steps(m, 0.9, (q, t) => q === a && { aimX: b.x, aimY: 1000, attackHit: t === 0, attack: t < 0.6 })
  assert(b.max - b.hp > light * 1.4)
  ;({ m, a, b } = duel())
  steps(m, 0.6, (q, t) => (q === a ? { aimX: b.x, aimY: 1000, attackHit: t === 0 } : { block: true, aimX: a.x, aimY: 1000 }))
  assert.equal(b.hp, b.max)
  assert(b.energy < b.st.stamina)
  ;({ m, a, b } = duel())
  steps(m, 0.45, (q, t) => (q === a ? { aimX: b.x, aimY: 1000, attackHit: t === 0 } : { block: t > 0.2, aimX: a.x, aimY: 1000 }))
  assert(a.stun > 0)
})
test('Yay: tam gerilen ok sert, kafa vuruşu yıkıcı', () => {
  const shoot = (hold, y) => {
    const { m, a, b } = duel()
    a.bow = true
    b.x = 1000 - 60
    let max = 0
    steps(m, hold + 0.8, (q, t) => {
      max = Math.max(max, b.max - b.hp)
      if (q === a) return { aimX: b.x, aimY: b.y - y, attack: t < hold }
    })
    return max
  }
  const weak = shoot(0.15, 70),
    full = shoot(0.7, 70),
    head = shoot(0.7, 150)
  assert(full > weak * 1.5, full + ' ' + weak)
  assert(head > full * 2, head + ' ' + full)
})
test('Boşluğa savrulanın öldürmesi savurana yazılır', () => {
  const m = new Match({ arena: 4, format: [1, 1], target: 5, roster: crew(2).map((q) => ({ ...q, human: true })), rnd: rng(9) })
  m.phase = 'play'
  const [a, b] = m.fighters
  m.hit(a, b, 5, { feel: items[0].feel, w: 0, kind: 'kesici' })
  Object.assign(b, { x: 1200, y: 1120, grounded: false })
  steps(m, 0.5, () => {})
  assert.equal(m.teams[0].score, 1)
})
test('Zırh ve silah türleri istatistiği gerçekten değiştirir', () => {
  assert(fighterStats([0, 11, 13, 17, 40]).hp > fighterStats([0, 20, 13, 17, 40]).hp + 25)
  assert(items[20].speed / items[11].speed > 1.5)
  assert(fighterStats(base, { 0: 3 }).damage > fighterStats(base).damage * 1.2)
  assert.equal(catalog.length, 28)
  for (const id of starters) assert.equal(items[id].price, 0)
  for (const id of catalog) assert(items[id].perk && (starters.includes(id) || items[id].price > 0))
})
test('Turnuva: 20 maç, geçerli kadrolar, artan zorluk', () => {
  assert.equal(cup.length, 20)
  const me = { name: 'Sen', human: true, face: 0, gear: base, skill: 1 }
  cup.forEach((g, i) => {
    const r = roster(me, g)
    assert.equal(r.length, g.format.reduce((a, b) => a + b))
    assert(r.length <= 6 && g.format.length <= 4)
    for (const q of r) q.gear.forEach((id, slot) => assert.equal(items[id].slot, slot))
    if (i) assert(g.skill > cup[i - 1].skill)
    assert(prize(g, true) > prize(g, false))
  })
  assert.equal(openTier(20), 4)
})
