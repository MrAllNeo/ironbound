import test from 'node:test'
import assert from 'node:assert/strict'
import { arenas } from '../src/arenas.js'
import { navigation, route } from '../src/nav.js'
import { Match } from '../src/game.js'
import { items, catalog, starters, fighterStats } from '../src/items.js'
import { cup, roster, prize, openTier, trophyOf, rivalLine, practice } from '../src/cup.js'
import { champions, mates } from '../src/story.js'
const rng = (s) => () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
const base = [0, 9, 13, 17, 40, 50]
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
    for (const [speed, air, shut] of [[200, 0, false], [352, 1, false], [200, 0, true]]) {
      const n = navigation(arena, speed, air, shut)
      assert(n.list.length > 18)
      for (const s of n.list) for (const g of n.list) assert(route(n, s.id, (s.a + s.b) / 2, g.id, g.a), arena.name)
    }
})
test('Her arena ve format biter; hedefe ulaşan takım kazanır', () => {
  const formats = [[1, 1], [1, 1, 1], [1, 2, 2], [1, 2, 2, 1], [3, 3], [2, 2], [1, 1, 1], [3, 3]]
  for (let arena = 0; arena < 8; arena++) {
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
  b.shieldDown = 9
  steps(m, 0.6, (q, t) => q === a && { aimX: b.x, aimY: 1000, attackHit: t === 0, attack: t < 0.03 })
  const light = b.max - b.hp
  assert(light > 0)
  ;({ m, a, b } = duel())
  b.shieldDown = 9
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
    b.shieldDown = 9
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
  assert(fighterStats([0, 11, 13, 17, 40]).hp > fighterStats([0, 20, 13, 17, 40]).hp + 12)
  assert(items[20].speed / items[11].speed > 1.5)
  assert(fighterStats(base, { 0: 3 }).damage > fighterStats(base).damage * 1.2)
  assert.equal(catalog.length, 52)
  for (const id of starters) assert.equal(items[id].price, 0)
  for (const id of catalog) assert(items[id].perk && (starters.includes(id) || items[id].price > 0 || items[id].trophy != null))
})
test('Turnuva: 32 maç, geçerli kadrolar, artan zorluk', () => {
  assert.equal(cup.length, 32)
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

test('Kalkan yalnız bakılan yönde ve kendi boyu kadar otomatik korur', () => {
  // Rakip hiçbir tuşa basmıyor.
  const arrow = (up, more = {}) => {
    const { m, a, b } = duel()
    Object.assign(b, more)
    m.shots.push({ a, team: 0, x: b.x - 60, y: b.y - up, px: b.x - 60, py: b.y - up, y0: b.y, kind: 'ok', vx: 1400, vy: 0, g: 0, power: 1, damage: 20, pierce: 0, life: 1, trail: [], hit: [] })
    steps(m, 0.12, () => {})
    return b.max - b.hp
  }
  assert.equal(arrow(85), 0) // göğüs: kalkan
  assert(arrow(140) > 0) // kafa açık
  assert(arrow(30) > 0) // bacak açık
  assert(arrow(85, { dir: 1 }) > 0) // arkası dönük
  assert(arrow(85, { bow: true }) > 0) // yay elinde
  assert(arrow(85, { energy: 0 }) > 0) // enerji bitti
  assert(arrow(85, { gear: [2, 9, 13, 17, 40, 50] }) > 0) // iki elli: önü açık
  assert.equal(arrow(85, { gear: [2, 9, 13, 17, 40, 50], dir: 1 }), 0) // iki elli: sırtı kapalı
  const { m, a, b } = duel()
  steps(m, 0.5, (q, t) => q === a && { aimX: b.x, aimY: 1000, attackHit: t === 0 })
  assert.equal(b.hp, b.max)
  assert(b.energy < b.st.stamina)
})
test('Rakip, oyuncunun ekranında görünmeden ok ya da bıçak atmaz', () => {
  let total = 0
  for (let seed = 1; seed < 7; seed++) {
    const archer = { name: 'okçu', face: 1, gear: [0, 9, 13, 18, 40, 50], skill: 1, taste: 1 }
    const m = new Match({ arena: seed % 5, format: [1, 1], target: 99, roster: [{ name: 'ben', face: 0, gear: base, human: true }, archer], rnd: rng(seed * 13) })
    const [me, foe] = m.fighters
    let shots = 0,
      last = 0
    for (let i = 0; i < 90 * 60; i++) {
      me.hp = me.max
      m.view = { x0: me.x - 484, x1: me.x + 484, y0: me.y - 105 - 272, y1: me.y - 105 + 272 }
      const n = m.shots.length ? Math.max(...m.shots.map((p) => p.life)) : 0
      m.tick(1 / 90, () => ({}))
      for (const p of m.shots)
        if (p.a === foe && !p.seen) {
          p.seen = true
          shots++
          assert(foe.x > m.view.x0 && foe.x < m.view.x1 && foe.y > m.view.y0 && foe.y - 150 < m.view.y1, 'ekran dışından atış')
        }
    }
    total += shots
  }
  assert(total > 15, 'okçu yaklaşıp atmalı: ' + total)
})

test('Her şampiyonun hikâyesi, huyu ve ganimeti var', () => {
  assert.equal(champions.length, 8)
  champions.forEach((c, act) => {
    for (const k of ['bio', 'intro', 'win', 'lose']) assert(c[k], c.name + ' ' + k)
    assert.equal(c.gear.length, 6)
    assert(items[trophyOf(act)], c.name)
    assert.equal(cup[act * 4 + 3].champion, c)
  })
  assert.notEqual(rivalLine([]), rivalLine([true]))
  assert.notEqual(rivalLine([true]), rivalLine([false]))
})
test('Yoldaş emri dinler: tepeyi tut ve yanımda kal', () => {
  const me = { name: 'ben', human: true, face: 0, gear: base }
  const go = (order, spot) => {
    const g = { arena: 0, format: [2, 1], target: 50, skill: 0.1, tier: 1 }
    const m = new Match({ ...g, roster: roster(me, g, 0, rng(4), [{ ...mates[1], wins: 0 }]), rnd: rng(8) })
    m.phase = 'play'
    const [a, b, foe] = m.fighters
    m.order = order
    let near = 0,
      n = 0
    for (let i = 0; i < 90 * 26; i++) {
      Object.assign(foe, { x: 150, y: 900, vx: 0, hp: foe.max, stun: 1 })
      Object.assign(a, { hp: a.max, inv: 1 })
      m.rune.next = 99
      m.tick(1 / 90, () => ({}))
      if (i > 90 * 12) {
        n++
        const t = spot(m, a)
        near += Math.hypot(b.x - t[0], b.y - t[1]) < 240
      }
    }
    return near / n
  }
  assert(go(3, (m) => m.arena.rune) > 0.8, 'tepe')
  assert(go(1, (m, a) => [a.x, a.y]) > 0.8, 'yanında')
})
test('Zehir işler ve öldürmesi atana yazılır; alıştırma hedefi vurmaz', () => {
  const { m, a, b } = duel()
  m.afflict(a, b, ['zehir', 10, 4])
  steps(m, 4.5, () => {})
  assert(b.max - b.hp >= 30 && b.max - b.hp <= 45, String(b.max - b.hp))
  b.hp = 3
  m.afflict(a, b, ['yan', 10, 2])
  steps(m, 1, () => {})
  assert.equal(m.teams[0].score, 1)
  const t = new Match({ ...practice, roster: practice.roster({ name: 'ben', human: true, face: 0, gear: base }), rnd: rng(2) })
  t.phase = 'play'
  for (let i = 0; i < 90 * 30; i++) t.tick(1 / 90, () => ({}))
  assert.equal(t.player.hp, t.player.max)
  assert.equal(t.phase, 'play')
})
test('Kapı kapanınca kimse içinde kalmaz, çöken zemin geri gelir', () => {
  const m = play({ arena: 7, format: [3, 3], target: 99, limit: 60, roster: crew(6), rnd: rng(21) }, 45)
  for (const a of m.fighters) for (const [x, y, w, h] of m.gateShut ? m.base.gates : []) assert(!(a.x > x && a.x < x + w && a.y > y + 5 && a.y <= y + h))
  const c = new Match({ arena: 6, format: [1, 1], target: 9, roster: crew(2).map((q) => ({ ...q, human: true })), rnd: rng(2) })
  c.phase = 'play'
  const [x, y, w] = c.base.crumbs[0]
  Object.assign(c.fighters[0], { x: x + w / 2, y, grounded: true })
  steps(c, 1.4, () => {})
  assert(c.fighters[0].y > y + 40)
  steps(c, 5.5, () => {})
  assert.equal(c.arena.ledges[c.base.ledges.length][1], y)
})

// ---------- Düğmeler: basılan hiçbir şey boşa gitmemeli
const alone = () => {
  const m = new Match({ arena: 0, format: [1, 1], target: 9, roster: [
    { name: 'S', human: true, gear: [1, 9, 14, 17, 40, 50] },
    { name: 'R', gear: [1, 9, 14, 17, 40, 50] },
  ] })
  while (m.phase === 'intro') m.tick(1 / 90, () => ({}))
  m.fighters[1].dead = 1e6
  const log = []
  const old = m.sfx.bind(m)
  m.sfx = (k, a, x) => (a === m.player && log.push(k), old(k, a, x))
  // tuşlar: { ad: [bas, bırak] } saniye
  const run = (sec, keys) => {
    const hits = { attack: 'attackHit', block: 'blockHit' }
    for (let i = 0; i < sec * 90; i++) m.tick(1 / 90, () => {
      const c = { blockHit: false, attackHit: false }
      for (const [k, [a, b]] of keys) {
        const on = i / 90 >= a && i / 90 < b, first = on && (i - 1) / 90 < a
        if (k === 'attack' || k === 'block') { c[k] ||= on; c[hits[k]] ||= first }
        else c[k] ||= first
      }
      return c
    })
    return log
  }
  return { m, p: m.player, log, run }
}
const count = (l, k) => l.filter((q) => q === k).length
test('Vuruş sürerken basılan her düğme sırasını bekler', () => {
  for (const [key, snd] of [['dash', 'dash'], ['toss', 'throw'], ['swap', 'equip']]) {
    const { run } = alone()
    assert.equal(count(run(1.5, [['attack', [0.1, 0.15]], [key, [0.18, 0.22]]]), snd), 1, key)
  }
})
test('Kalkan basılıyken saldırı vurur, sonra kalkan geri kalkar', () => {
  const { p, run } = alone()
  assert.equal(count(run(1.5, [['block', [0.1, 9]], ['attack', [0.5, 0.55]]]), 'swing'), 1)
  assert(p.block)
})
test('Yayda kısa dokunuş tek ok atar, kalkan düğmesi kılıca geçirir', () => {
  const { p, run } = alone()
  p.bow = true
  assert.equal(count(run(2, [['attack', [0.1, 0.14]]]), 'release'), 1)
  run(0.6, [['block', [0.1, 9]]])
  assert(!p.bow && p.block)
})
test('Saldırı basılı tutulunca vuruş sürer, tek basış tek vuruştur', () => {
  assert(count(alone().run(3, [['attack', [0.1, 3]]]), 'swing') >= 3)
  assert.equal(count(alone().run(3, [['attack', [0.1, 0.15]]]), 'swing'), 1)
})
test('Sersemken basılan kaçış ve zıplama ayılınca yapılır, tek kez', () => {
  for (const [key, snd] of [['dash', 'dash'], ['jump', 'jump']]) {
    const { p, run } = alone()
    p.stun = 0.25
    assert.equal(count(run(1.5, [[key, [0.05, 0.1]]]), snd), 1, key)
  }
})
