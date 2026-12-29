import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle, breaks } from '../src/battle.js'
import { items, trophies, towerTrophy, bossArmor, whereFrom, feel } from '../src/items.js'
import { load, cost, heroStats, reward, catalog, migrate, points, category, itemStat } from '../src/data.js'
const input = { held: (k) => k === 'attack', pressed: () => false, clear() {}, move: 0 }
test('Ironbound • 30 missions, both difficulty tracks, rewards and compact kit', () => {
  const s = load()
  assert.equal(catalog.length, 25)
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
  assert.equal(new Set(s.owned).size, 5 + Object.keys(trophies).length)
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

const idle = { held: () => false, pressed: () => false, move: 0, clear() {} }
function duel(weapon, armor = 8, helmet = 13) {
  const s = load()
  s.gear = [weapon, armor, helmet, 17]
  const b = new Battle(s, 0)
  b.count = 0
  const p = b.player,
    f = b.fighters.find((a) => a.side)
  b.fighters = [p, f]
  Object.assign(f, { x: p.x + 84, y: p.y, wake: true, cd: 9, brain: 9, leap: 9, hp: 2000, max: 2000 })
  return { b, p, f }
}
// Swing once and report what the first contact did.
function blow(set, heavy, prepare) {
  const { b, p, f } = set
  prepare?.(p, f)
  const hp = f.hp
  b.strike(p, heavy)
  for (let i = 0; i < 130; i++) {
    b.tick(1 / 90, idle)
    if (f.hp < hp) return { loss: hp - f.hp, stop: b.hitStop, kb: f.kb, stun: f.stun, wind: f.wind }
  }
  return { loss: 0, cd: p.cd }
}
test('Every item can be earned or bought, and each commander wears the prize', () => {
  for (const id of catalog) {
    const free = [0, 8, 9, 13, 17].includes(id)
    assert(free || cost(id) > 0 || whereFrom(id), items[id].name)
    assert(items[id].perk)
  }
  for (let t = 0; t < 5; t++) assert.equal(trophies[t * 6 + 5], bossArmor[t])
  const s = load(),
    win = { won: true, deaths: 0, hp: 1, kills: 1, time: 1 }
  s.cleared = 5
  assert.equal(reward(s, 5, { ...win, won: false }).loot, undefined)
  assert.equal(reward(s, 5, win).loot, 10)
  assert.equal(reward(s, 5, win).loot, undefined)
  assert.equal(reward(s, 30, { ...win, floor: 4 }).loot, undefined)
  assert.equal(reward(s, 30, { ...win, floor: 5 }).loot, towerTrophy.item)
})
test('Weapons differ in freeze, push and heavy timing', () => {
  const light = [0, 1, 2, 3, 4, 5, 6, 7].map((w) => blow(duel(w), false))
  assert(light.every((r) => r.loss > 0))
  assert.equal(new Set(light.map((r) => r.stop)).size, 8)
  assert(light[7].kb < 0 && light[3].kb > light[5].kb * 2)
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((w) => feel(w).heavy)).size, 8)
})
test('A clean hit interrupts, an interruption hardens the rival, a miss costs time', () => {
  const windup = (p, f) => (f.wind = f.windMax = 3)
  assert.equal(blow(duel(0), false, windup).wind, 0)
  const hard = blow(duel(0), false, (p, f) => {
    windup(p, f)
    f.poise = breaks
  })
  assert(hard.wind > 0 && hard.stun === 0)
  const guard = blow(duel(0), false, (p, f) => {
    windup(p, f)
    f.boss = true
  })
  assert(guard.wind > 0)
  const { b, p, f } = duel(2)
  f.x += 600
  b.strike(p)
  const before = p.cd
  while (p.contact > 0) b.tick(1 / 90, idle)
  assert(p.cd > before - p.span * 0.52 + feel(2).whiff * 0.8)
})
test('Armor and weapon perks do what their text says', () => {
  const near = (a, b) => assert(Math.abs(a - b) <= 1.01, a + ' ≈ ' + b)
  const base = blow(duel(0), false).loss
  near(blow(duel(0), false, (p) => (p.chain = 2)).loss, base * 1.45)
  near(blow(duel(0, 20), false, (p) => (p.edge = 0.9)).loss, base * 1.7)
  near(blow(duel(0, 10), false, (p) => (p.riposte = 1)).loss, base * 1.6)
  assert(blow(duel(0, 8, 14), true).loss > blow(duel(0), true).loss)
  // Hammer reaches a rival standing behind the player.
  const set = duel(2)
  set.f.x = set.p.x - 90
  set.p.dir = 1
  set.f.block = false
  set.p.x += 0
  set.b.nearest = () => undefined
  assert(blow(set, true).loss > 0)
  // Healing on kill, capped at the maximum.
  const reap = duel(7, 21)
  reap.p.hp = reap.p.max * 0.5
  reap.f.hp = 1
  blow(reap, false)
  assert(reap.p.hp > reap.p.max * 0.6)
  // Second jump only in light armor.
  for (const [armor, springs] of [
    [8, true],
    [9, false],
    [22, true],
  ]) {
    const { b, p } = duel(0, armor)
    const jump = { ...idle, pressed: (k) => k === 'jump' }
    b.tick(1 / 90, jump)
    for (let i = 0; i < 30; i++) b.tick(1 / 90, idle)
    b.tick(1 / 90, jump)
    assert.equal(p.vy < -600, springs)
    for (let i = 0; i < 20; i++) b.tick(1 / 90, idle)
    b.tick(1 / 90, jump)
    assert(p.vy > -600)
  }
})
