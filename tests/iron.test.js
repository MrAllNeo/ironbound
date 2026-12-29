import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../src/battle.js'
import { load, heroStats, reward, catalog, migrate, points, category, itemStat } from '../src/data.js'
const input = { held: (k) => k === 'attack', pressed: () => false, clear() {}, move: 0 }
test('Ironbound • 30 missions, both difficulty tracks, rewards and compact kit', () => {
  const s = load()
  assert.equal(catalog.length, 10)
  for (const i of catalog) {
    const slot = category(i)
    assert(slot >= 0 && slot < 4)
    assert(Object.values(itemStat(i, s)).every(Number.isFinite))
  }
  for (let n = 0; n < 30; n++) {
    const b = new Battle(s, n)
    assert.equal(b.mode, n % 6)
    for (const a of b.fighters) assert(a.hp > 0 && a.max >= a.hp)
    for (let k = 0; k < 500; k++) b.tick(1 / 90, input)
    for (const a of b.fighters) assert(Number.isFinite(a.x + a.y + a.hp))
    const result = { won: true, deaths: 0, hp: 0.9, time: 30, kills: b.goal }
    const first = reward(s, n, result)
    assert(first.first)
    assert.equal(reward(s, n, result).first, false)
    assert.equal(s.unclaimed, undefined)
    assert.equal(s.cleared, n + 1)
    assert.equal(s.records[n], 3)
  }
  assert.equal(points(s), 6)
  assert.equal(new Set(s.owned).size, 5)
  s.expert = true
  reward(s, 0, { won: true, deaths: 3, hp: 0.1, time: 42, kills: 13 })
  assert.equal(s.elite[0], 1)
  assert.equal(s.records[0], 3)
  const base = heroStats(s)
  s.tree = [3, 2, 1]
  const trained = heroStats(s)
  assert(trained.hp > base.hp && trained.atk > base.atk && trained.bow > base.bow)
})
test('Ironbound • parry, projectile, tower camp and commander guard', () => {
  const s = load(),
    b = new Battle(s, 5)
  while (b.zone < b.route.sections.length - 1) {
    b.waveLeft = 0
    b.count = 0
    b.player.x = b.marker
    b.tick(1 / 90, input)
  }
  const [hero, enemy] = b.fighters
  assert(enemy.boss)
  hero.dir = Math.sign(enemy.x - hero.x)
  hero.block = true
  hero.parry = 0.1
  b.hit(enemy, hero, 100)
  assert.equal(hero.hp, hero.max)
  assert(enemy.stun > 0)
  b.hit(hero, enemy, enemy.max * 0.55)
  assert.equal(enemy.hp, enemy.max - Math.round(enemy.max * 0.55 * 0.85))
  assert(!enemy.duelling)
  b.hit(hero, enemy, enemy.max * 0.1)
  assert(enemy.duelling && enemy.guard > 0)
  const tower = new Battle(s, 30)
  tower.shoot(tower.player, 0)
  assert(tower.shots[0].damage > 0)
  tower.player.hp = 1
  tower.advance()
  assert.equal(tower.player.hp, tower.player.max)
  assert(!('focus' in tower) && !('rings' in tower))
  assert.equal(tower.floor, 2)
})
test('Ironbound • end-to-end battles across all 30 missions and the tower', (t) => {
  const original = Math.random
  t.after(() => {
    Math.random = original
  })
  let seed = 1
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let n = 0; n <= 30; n++) {
    const s = load()
    s.cleared = n
    if (n) {
      s.gear = [3, 9, 13, 17]
      s.up[3] = Math.min(n, 4)
      s.up[17] = Math.min(n, 3)
      s.squad = n >= 4 ? [0, 1] : [0]
      s.training = [3, 3, 0, 0]
      s.tree = [Math.min(2, Math.floor(n / 3)), Math.min(3, Math.max(0, Math.floor(n / 3) - 2)), 0]
    }
    const b = new Battle(s, n)
    for (let i = 0; i < 90 * 185 && !b.pending; i++) {
      const a = b.player,
        f = b.nearest(a)
      const dx = (f?.x ?? b.marker) - a.x,
        dy = f ? f.y - a.y : 0
      const d = Math.abs(dx)
      const archer = f?.sentry && dy < -90
      const move = d > (!f ? 4 : a.bow ? 310 : n ? 116 : 86) ? Math.sign(dx) : 0
      const keys = new Set()
      if (f?.wind > 0 && f.wind < 0.15 && a.cd <= 0 && !a.bow) keys.add('block')
      if (!!archer !== a.bow && !a.swapQueued && b.mode !== 3) keys.add('swap')
      if (f && d < (a.bow ? 706 : n ? 135 : 110) && Math.abs(dy) < (a.bow ? 540 : 130))
        keys.add(f.block && a.energy >= 26 ? 'heavy' : 'attack')
      if (dy > 75) keys.add('down')
      if (dy < -88 && d < 200 && !a.bow) keys.add('jump')
      if (f && d < 700 && d > 176) keys.add('throw')
      if (i % 155 === 0 && a.bow) keys.add('jump')
      b.tick(1 / 90, { held: (k) => keys.has(k), pressed: (k) => keys.has(k), move, clear() {} })
    }
    assert.equal(b.pending, n === 30 ? 'rest' : 'win', 'mission ' + n)
    assert.equal(b.kills, b.goal)
    assert.equal(b.taken, undefined)
    if (n === 0) {
      assert(b.width > 8000)
      assert(b.time > 32)
      assert(b.player.x > 8000)
    }
  }
})
test('Ironbound • contact frames, armor swap and aimed throws', () => {
  const s = load(),
    b = new Battle(s, 0),
    [p, f] = b.fighters
  const quiet = { held: () => false, pressed: () => false, move: 0, clear() {} }
  b.count = 0
  f.x = p.x + 96
  f.cd = 3
  f.brain = 3
  b.strike(p)
  assert.equal(f.hp, f.max)
  f.x += 300
  for (let i = 0; i < 60; i++) b.tick(1 / 90, quiet)
  assert.equal(f.hp, f.max)
  f.x = p.x + 99
  b.strike(p)
  for (let i = 0; i < 32; i++) b.tick(1 / 90, quiet)
  assert(f.hp < f.max)
  p.hp = p.max / 2
  b.control(p, { ...quiet, pressed: (k) => k === 'armor' })
  assert.equal(p.gear[1], 9)
  assert.equal(s.gear[1], 8)
  assert.equal(p.hp / p.max, 0.5)
  b.control(p, { ...quiet, pressed: (k) => k === 'armor' })
  assert.equal(p.gear[1], 9)
  p.swing = 0
  b.control(p, { ...quiet, pressed: (k) => k === 'throw' })
  assert.equal(b.shots[0].kind, 0)
  assert(p.throwCd > 0)
})
test('Ironbound • custom hero and allied gear load into combat', () => {
  const s = load()
  s.face = 4
  s.helmet = true
  s.kits[0] = [0, 9, 13, 18]
  const b = new Battle(s, 1)
  assert.equal(b.player.face, 4)
  assert.equal(b.player.helmet, true)
  assert.deepEqual(b.fighters.find((a) => a.role === 'ally').gear, [0, 9, 13, 18])
})

import { capture } from '../src/routes.js'

test('The new guards, ambushes and archers stay, without chests or loot selection', () => {
  const roles = new Set()
  for (let n = 0; n <= 30; n++) {
    const s = load()
    const b = new Battle(s, n)
    for (let round = 0; round < (n === 30 ? 12 : 1); round++) {
      while (!b.pending) {
        assert.equal(b.cache, undefined)
        for (const a of b.fighters) {
          assert(a.gear.every((id, k) => catalog.includes(id) && category(id) === k))
          if (!a.side) continue
          roles.add(a.style)
          if (n % 6 === 3) assert(a.bow)
          assert.equal(a.trophy, undefined)
          b.kill(a)
        }
        b.player.x = b.marker
        capture(b)
      }
      const result = { won: true, hp: 1, kills: b.kills - b.floorKills, time: b.time, floor: b.floor }
      const before = s.coins
      const pay = reward(s, n, result)
      assert.equal(s.coins, before + pay.coins)
      assert.equal(s.unclaimed, undefined)
      if (n === 30) {
        assert.equal(pay.coins, 8 * result.kills + 22)
        assert.equal(s.best, b.floor)
        b.advance()
      }
    }
  }
  for (const v of ['shield', 'flank', 'bow', 'spear', 'captain', 'boss']) assert(roles.has(v))
})
test('Existing inventory merges once without losing progression or upgrade spending', () => {
  const s = {
    ...load(),
    inventoryVersion: undefined,
    cleared: 22,
    records: { 3: 2 },
    gear: [87, 92, 94, 99],
    kits: { 1: [46, 51, 54, 59] },
    owned: [0, 8, 9, 13, 17, 3, 87, 92, 94, 99],
    up: { 3: 2, 87: 4, 9: 3, 92: 1 },
    unclaimed: { taken: [{ item: 87 }, { item: 45 }] },
  }
  const next = migrate(s)
  assert.deepEqual(next.gear, [3, 9, 13, 18])
  assert.deepEqual(next.kits[1], [0, 9, 13, 18])
  assert.equal(next.spare, 8)
  assert.equal(next.unclaimed, undefined)
  assert(next.owned.includes(5))
  assert.equal(next.cleared, 22)
  assert.equal(next.records[3], 2)
  assert.equal(next.up[3], 4)
  assert.equal(next.up[9], 3)
  assert.equal(next.ore, 7)
  assert(next.coins > 145)
  const persisted = structuredClone(next)
  assert.deepEqual(migrate(next), persisted)
})
