import { defend } from './encounters.js'
import { clamp, heroStats, chapter, type, allies, boss } from './data.js'
import { fx } from './sound.js'
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  range = (v, t) => Math.abs(v) < t,
  rnd = () => Math.random()
import { prepare, swapArmor, throwSidearm, begin, resolve, projectile } from './moves.js'
import { plan, road, placeEnemies, capture } from './routes.js'
export const ground = 574
export class Battle {
  constructor(s, n) {
    this.n = n
    this.mode = n === 30 ? 6 : n % 6
    this.floor = 1
    this.s = s
    this.deaths = 0
    this.kills = 0
    this.time = 0
    this.difficulty = s.expert ? 1 : 0
    this.command = 0
    this.combo = 0
    this.streak = 0
    this.setup()
  }
  setup() {
    let m = this.mode,
      endless = m === 6
    this.region = endless ? (this.floor - 1) % 5 : chapter(this.n)
    this.map = endless ? this.region : (this.region + (m === 1 ? 1 : m === 3 ? 2 : 0)) % 5
    this.cam = null
    this.scenery = null
    this.route = plan(this.n, this.map, m, this.floor)
    this.zone = 0
    this.checkpoint = 155
    this.width = this.route.width
    this.platforms = this.route.platforms
    this.tab = endless ? Math.min(30, this.s.cleared) + this.floor * 1.3 : this.n
    this.goal = this.route.sections.reduce((sum, z) => sum + z.count, 0)
    this.lives = m === 3 ? 3 : m >= 5 ? 2 : 4
    this.score = [0, 0]
    this.fighters = []
    this.shots = []
    this.sparks = []
    this.labels = []

    this.shake = 0
    this.hitStop = 0
    this.count = 1.6
    this.player = this.spawn('hero', 0, 155)
    if (m === 2) this.king = this.spawn('king', 0, 66)
    if ([1, 4, 6].includes(m))
      this.s.squad.slice(0, m === 1 ? 1 : 2).forEach((v, i) => this.spawn('ally', 0, 277 + i * 90, v))
    this.floorKills = this.kills
    this.floorStart = this.time
    placeEnemies(this)
    this.pending = false

    this.stageAge = 0
  }
  road(x) {
    return road(this.route, x)
  }
  get limit() {
    return this.route.sections[this.zone].end - 32
  }
  get marker() {
    return this.route.sections[this.zone].flag
  }
  spawn(role, side, x, id = 0) {
    const t = this.region,
      n = this.tab,
      me = role === 'hero',
      ally = role === 'ally',
      king = role === 'king',
      big = role === 'boss',
      lvl = this.s.training[id] || 0
    const w = big ? [0, 1, 3, 1, 0][t] : ally ? [5, 0, 3, 1][id] : 0
    const stats = me
      ? heroStats(this.s)
      : {
          hp: king
            ? 190 + n * 4
            : ally
              ? 94 + this.s.cleared * 3 + lvl * 16 + (id === 1 ? 50 : 0)
              : big
                ? 385 + 20 * n
                : 85 + 5.8 * n,
          atk: king
            ? 7
            : ally
              ? 12 + lvl * 3 + this.s.cleared * 0.52
              : big
                ? 22 + n * 0.76
                : 13 + n * 0.72,
          rate: big ? 0.85 : ally ? 0.72 : 0.87,
          reach: big ? 142 : w === 3 ? 132 : 100,
          speed: king ? 110 : ally ? 232 : big ? 184 + 2 * t : 159 + Math.min(n * 2.8, 88),
          stamina: 100,
        }
    const archer = ally ? id === 0 : !big && !king && id === 1 && [1, 4, 6].includes(this.mode)
    if (side) {
      stats.hp = Math.ceil(stats.hp * (1 + this.difficulty * 0.58))
      stats.atk *= 1 + this.difficulty * 0.35
      if (big) stats.rate = 0.94
      if (this.mode === 2) stats.atk *= 0.84
    }
    const a = {
      ...stats,
      max: stats.hp,
      energy: stats.stamina,
      side,
      x,
      y: this.road(x),
      role,
      id,
      dir: side ? -1 : 1,
      boss: big,
      bow: me ? this.mode === 3 : archer,
      cloth: king
        ? '#ffce39'
        : ally
          ? '#269f87'
          : me
            ? '#d8292e'
            : ['#315dbe', '#672878', '#118487'][id % 3],
      gear: me ? this.s.gear : [w, big ? 9 : 8 + (id % 2), king || big ? 13 : id % 2 ? 13 : 16, 17],
      name: big ? boss[t] : king ? 'Kral' : ally ? allies[id] : me ? 'Sen' : '',
      vx: 0,
      vy: 0,
      kb: 0,
      step: 0,
      grounded: true,
      drop: 0,
      cd: 0.2 + id * 0.12,
      wind: 0,
      swing: 0,
      block: false,
      guard: 0,
      parry: 0,
      dash: 0,
      roll: 0,
      inv: 0,
      dead: 0,
      stun: 0,
      hurt: 0,
      jump: 0,
      aim: 0,
      gait: 0,
      lean: 0,
      landing: 0,
      air: 0,
      brace: 0,
      stepSpeed: 0,
      swift: 0,
      heavy: 0,
      draw: 0,
      brain: 0,
      chain: 0,
    }
    if (me) a.bowDmg = stats.bow * (this.s.tree[2] === 3 ? 1.1 : 1)
    prepare(this, a)
    a.leap = 1 + a.id * 0.47
    this.fighters.push(a)
    return a
  }
  text(a, txt, color = '#ffe29b') {
    this.labels.push({ x: a.x, y: a.y - 140, txt, color, l: 0.85 })
  }
  burst(x, y, color, k = 12) {
    for (let i = 0; i < k; i++)
      this.sparks.push({
        x,
        y,
        color,
        vx: (rnd() - 0.5) * 470,
        vy: rnd() * -340,
        l: rnd() * 0.31 + 0.13,
      })
  }
  nearest(a) {
    let b,
      dist = 1e5
    for (let x of this.fighters)
      if (x.side !== a.side && !x.dead && d(a, x) < dist) {
        b = x
        dist = d(a, x)
      }
    return b
  }
  hit(a, b, power, heavy = false, shot = false, head = false) {
    if (this.pending || b.dead || b.inv > 0 || b.dash > 0) return
    const toward = a.x < b.x ? 1 : -1
    const plate = type(b.gear[1])
    if (!shot && plate === 9) power *= 0.85
    if (b.block && b.dir === -toward) {
      if (b.parry > 0) {
        if (!shot) {
          a.stun = 1.05
          a.wind = 0
          a.kb = -370 * toward
        }
        b.energy = b.stamina
        this.text(b, 'TAM SAVUNMA', '#b1ffff')

        this.hitStop = 0.095
        fx('parry')
        this.burst(b.x - 39 * toward, b.y - 98, '#fff0c4', 18)
        return
      }
      b.energy -= (heavy ? 70 : 17) * (b.bulwark ? 0.7 : 1)
      if (b.bulwark && heavy) b.energy = 0
      if (b.energy > 0) {
        b.kb = toward * (heavy ? 245 : 79)
        this.burst(b.x - 39 * toward, b.y - 93, '#fbf3ba')
        fx('clank')
        return
      }
      if (b.bulwark) {
        b.braceTime = 0
        b.guardRest = 2.6
        b.guard = 0
      }
      b.stun = 0.82
      b.block = false
      this.text(b, 'KIRILDI')
    }
    const me = a === this.player,
      target = b === this.player
    const crit = head || (me && this.combo >= 3 && heavy)
    const loss = Math.round(power * (crit ? 1.48 : 1))

    b.hp = Math.max(0, b.hp - loss)
    b.hurt = 0.2
    b.kb = (heavy ? 470 : 200) * toward
    if (heavy && !b.boss) {
      b.vy = -185
      b.stun = 0.25
      b.wind = 0
    }
    if (me) {
      this.combo++
      this.streak = 1.6
    }
    if (target) {
      this.combo = 0
    }
    this.shake = heavy ? 10 : 4
    this.hitStop = heavy ? 0.061 : 0.028
    this.burst(
      b.x - 15 * toward,
      b.y - (head ? 139 : 82),
      crit ? '#ffba3a' : '#ffdc91',
      heavy ? 23 : 10
    )
    this.labels.push({
      x: b.x + 18 * rnd(),
      y: b.y - 99,
      txt: (head ? 'BAŞ ' : crit ? 'KRİTİK ' : '') + '−' + loss,
      color: target ? '#ff9586' : crit ? '#ffdd59' : '#fff',
      l: 0.73,
    })
    fx('hurt')
    if (b.hp <= 0) this.kill(b)
    else if (b.boss && !b.duelling && b.hp < b.max * 0.5) {
      b.duelling = true
      b.rate *= 0.8
      b.guard = 0.4
      b.wind = 0
      this.text(b, 'Yakın savunma')
    }
  }
  kill(b) {
    const team = 1 - b.side
    this.score[team]++
    if (team === 0) this.kills++
    if (b === this.player) this.deaths++
    b.drive = false
    b.contact = 0
    b.dead = 1.65
    b.block = false
    b.wind = 0
    b.swing = 0
    b.vx = 0
    b.vy = 0
    this.dust(b, b.y, 278)
    b.air = 0
    if (b.side) {
      this.waveLeft--
      if (!this.waveLeft) this.text(this.player, 'Sancağa ilerle')
    } else if (b === this.king || this.deaths >= this.lives) {
      this.pending = 'lost'
      fx('boom')
    }
  }
  respawn(a) {
    a.x = a.role === 'hero' ? this.checkpoint : Math.max(44, this.player.x - 130)
    a.y = this.road(a.x)
    a.inv = 0.75
    a.kb = 0
    a.grounded = true
    a.energy = a.stamina
    a.hp = a.max
    a.stun = 0
    a.hurt = 0
    a.cd = 0.15
    a.swapQueued = false
    a.crouch = false
    a.drop = 0
  }
  shoot(a, angle, bonus = 1) {
    const vx = Math.cos(angle) * a.dir,
      vy = Math.sin(angle)
    this.shots.push({
      a,
      x: a.x + vx * 19,
      y: a.y - 154 * a.size + (a.crouch ? 39 : 0) + vy * 19,
      vx: vx * 866,
      vy: vy * 866,
      life: 1.64,
      damage: (a === this.player ? a.bowDmg : a.atk) * bonus,
    })
  }
  strike(a, heavy = false) {
    begin(this, a, heavy)
  }
  ai(a, dt) {
    a.vx = 0
    const ally = a.role === 'ally',
      king = a === this.king,
      hero = this.player
    a.block = a.guard > 0 && a.stun <= 0 && !a.bow && !a.swing
    if (a.stun > 0) return
    if (a.side && !a.wake) {
      if (
        a.hp === a.max &&
        (a.ambush ? hero.x < a.ambush : Math.abs(hero.x - a.home) > (a.alert || 790))
      )
        return
      if (a.ambush) {
        a.drop = 0.24
        a.grounded = false
        this.text(a, 'Pusu!')
      }
      a.wake = true
    }
    const b = this.nearest(a)
    if (!a.side && (!b || !b.wake || king || Math.abs(hero.x - a.x) > 655)) {
      let dx = hero.x - a.x
      if (Math.abs(dx) > (king ? 151 : 122)) {
        a.dir = Math.sign(dx)
        a.vx = a.dir * (king ? 212 : a.speed)
      }
      if (king && b && d(a, b) < 189) {
        a.dir = Math.sign(b.x - a.x) || 1
        a.block = true
      }
      if (a.y < this.road(a.x) - 60 && a.grounded) a.drop = 0.25
      return
    }
    if (!b) return
    let tgt = ally && this.command === 2 ? this.nearest(hero) || b : b
    const dx = tgt.x - a.x,
      dy = tgt.y - a.y,
      r = Math.abs(dx)
    if (a.wind > 0) {
      a.wind -= dt
      if (a.wind <= 0) this.strike(a, a.boss || a.heavy > 0)
      return
    }
    a.dir = dx > 0 ? 1 : -1
    a.aim = Math.atan2(dy + (a.bow ? 25 : 0) - (a.bow ? r * r * 0.00015 : 0), Math.max(1, r))
    if (a.swing > 0 && !a.bow) a.dir = a.lockDir
    if (a.bulwark && defend(this, a, dt, r, dy)) return
    if (a.guard > 0) return
    a.leap -= dt
    if (
      a.leap <= 0 &&
      a.grounded &&
      a.side &&
      !a.bow &&
      this.mode !== 0 &&
      Math.abs(dy) < 40 &&
      r > 165 &&
      r < 370
    ) {
      a.leap = 4.2 + rnd() * 2
      a.vy = -573
      a.kb = a.dir * 602
      a.grounded = false
    }
    if (a.boss && !a.swing && r < 170 && a.cd > 0.35 && a.brain <= 0 && a.energy >= 22) {
      a.guard = 0.38
      a.brain = 2.4
      return
    }
    // An elevated sentry holds the platform. Close in vertically or return fire.
    if (a.sentry && dy > 98 && a.grounded && a.y < this.road(a.x) - 55) {
      if (!a.swing && a.cd <= 0 && r < 720) {
        a.wind = a.windMax = 0.6
        a.heavy = 0
      }
      return
    }
    let dir = r > (a.bow ? 390 : a.reach * 0.88) ? a.dir : a.bow && r < 185 ? -a.dir : 0

    if (ally && this.command === 1 && d(a, this.player) > 150) dir = Math.sign(this.player.x - a.x)
    if (a.bow && (a.x < 92 || a.x > this.limit - 132) && r < 160 && a.grounded && a.leap <= 0) {
      a.vy = -564
      a.dash = 0.21
      a.kb = a.dir * 1250
      a.leap = 3.2
      a.grounded = false
    }
    if (!king && a.grounded) {
      if (dy > 98 && a.y < this.road(a.x) - 5) {
        a.drop = 0.23
        a.grounded = false
      }
      if (dy < -92 && a.jump <= 0) {
        let choices = this.platforms.filter(([x, y, w]) => y < a.y - 10 && y >= a.y - 216)
        if (choices.length) {
          const distance = ([x, y, w]) => Math.abs(clamp(a.x, x + 25, x + w - 25) - a.x)
          choices.sort((p, q) => distance(p) - distance(q))
          const [x, y, w] = choices[0]
          let step = clamp(a.x, x + 31, x + w - 31) - a.x
          dir = Math.sign(step)
          if (Math.abs(step) < 32) {
            a.vy = -835
            a.jump = 0.72
            a.grounded = false
          }
        }
      }
    }
    a.vx = dir * a.speed
    if (
      !a.bulwark &&
      !a.swing &&
      a.brain <= 0 &&
      r < 142 &&
      !a.bow &&
      !king &&
      a.energy > 30 &&
      a.cd > 0
    ) {
      a.brain = 0.78 + rnd() * 0.85
      if (rnd() < 0.47) a.guard = 0.49
    }
    if (!a.swing && a.cd <= 0 && ((a.bow && r < 690) || (r < a.reach + 7 && range(dy, 88)))) {
      a.wind = a.bow ? 0.48 : a.boss ? 0.54 : ally ? 0.19 : Math.max(0.21, 0.43 - this.tab * 0.005)
      a.windMax = a.wind
      a.heavy = rnd() < 0.14 || a.boss || a.style === 'axe' ? 1 : 0
      a.vx = 0
    }
  }
  control(a, input) {
    const { held, pressed, aim, move } = input
    const foe = this.nearest(a)
    if (pressed('order')) {
      this.command = (this.command + 1) % 3
      this.text(a, ['Serbest', 'Beni koru', 'Odaklan'][this.command])
    }
    a.vx = 0
    a.block = false
    if (a.stun > 0) return
    if (pressed('armor')) swapArmor(this, a)
    if (pressed('swap') && this.mode !== 3) a.swapQueued = true
    if (a.swapQueued && !a.swing) {
      a.swapQueued = false
      a.bow = !a.bow
      a.swing = 0
      fx('clank')
    }
    a.crouch = held('down') && a.y >= this.road(a.x) - 2 && a.grounded
    const tx = aim?.x ?? foe?.x,
      ty = aim?.y ?? (foe ? foe.y - (a.bow ? 111 : 85) : 0)
    if (tx != null) {
      a.dir = tx < a.x ? -1 : 1
      a.aim = Math.atan2(
        ty -
          a.y +
          (a.bow ? 154 : 105) * a.size -
          (a.crouch ? 39 : 0) -
          (aim || !a.bow ? 0 : (tx - a.x) ** 2 * 0.00015),
        Math.max(1, Math.abs(tx - a.x))
      )
    } else if (move) a.dir = Math.sign(move)
    if (a.swing > 0 && !a.bow) a.dir = a.lockDir
    if (pressed('throw') && this.mode !== 3 && !held('block')) throwSidearm(this, a)
    const energyCost = type(a.gear[1]) === 8 ? 15 : 21
    if (pressed('dash') && a.roll <= 0 && a.energy >= energyCost) {
      a.energy -= energyCost
      a.roll = this.s.tree[1] >= 2 ? 0.46 : 0.68
      a.dash = 0.2
      a.rollDir = Math.sign(move) || a.dir
      fx('dash')
    }
    if (a.dash > 0) {
      a.vx = 865 * a.rollDir
      return
    }
    a.block = held('block') && a.energy > 1 && a.swing <= 0
    if (pressed('block') && a.block) a.parry = this.s.tree[0] === 3 ? 0.245 : 0.2
    if (a.block && this.mode !== 3) a.bow = false
    if (this.mode === 3) {
      a.bow = true
      a.block = false
    }
    a.vx = move * a.speed * (a.block || a.crouch ? 0.42 : 1)
    if (pressed('jump') && (a.grounded || a.grace > 0)) {
      a.vy = -835
      a.grounded = false
      a.grace = 0
      fx('dash')
    }
    if (held('down') && a.y < this.road(a.x) - 4 && a.grounded) {
      a.drop = 0.22
      a.grounded = false
    }
    if (a.cd <= 0 && !a.block && !a.swing && !a.throwing) {
      const price = this.s.tree[0] >= 2 ? 18 : 26
      if (held('heavy') && a.energy >= price) {
        a.energy -= price
        this.strike(a, true)
      } else if (held('attack')) this.strike(a)
    }
  }
  tick(dt, input) {
    if (this.pending) return
    if (this.count > 0) {
      this.count -= dt
      return
    }
    if (this.hitStop > 0) {
      this.hitStop -= dt
      return
    }
    this.time += dt
    this.stageAge += dt
    this.streak -= dt
    this.shake = Math.max(0, this.shake - dt * 55)
    if (this.streak <= 0) this.combo = 0
    for (const a of this.fighters) {
      if (a.dead > 0) {
        if (a.side) {
          a.dead = Math.max(0.001, a.dead - dt)
          continue
        }
        a.dead = Math.max(0, a.dead - dt)
        if (a.dead === 0) this.respawn(a)
        continue
      }
      for (const key of [
        'cd',
        'swing',
        'gearCd',
        'throwCd',
        'slow',
        'throwing',
        'drop',
        'roll',
        'guard',
        'parry',
        'inv',
        'dash',
        'hurt',
        'jump',
        'landing',
        'brain',
        'stun',
      ])
        a[key] = Math.max(0, a[key] - dt)
      if (a.drive && a.swing <= a.span * 0.68) {
        a.drive = false
        if (!a.stun && !a.dash) {
          a.kb = a.lockDir * (a.powerStrike ? 240 : 86)
          fx('slash')
        }
      }
      if (a.contact > 0) {
        a.contact -= dt
        if (a.contact <= 0) resolve(this, a)
      }
      if (this.pending) break
      a.energy = clamp(
        a.energy +
          dt * (a.block ? -3 : a.cd > 0 ? 8 : a === this.player && this.s.tree[1] === 3 ? 30 : 24),
        0,
        a.stamina
      )
      a.grace = a.grounded ? 0.08 : Math.max(0, (a.grace || 0) - dt)
      if (a === this.player) this.control(a, input)
      else this.ai(a, dt)
      if (this.pending) break
      if (a.slow > 0) a.vx *= 0.52
      this.integrate(a, dt)
    }
    for (let a of this.fighters)
      for (let b of this.fighters)
        if (
          a.side !== b.side &&
          !a.dead &&
          !b.dead &&
          a.dash <= 0 &&
          b.dash <= 0 &&
          Math.abs(a.y - b.y) < 48 &&
          Math.abs(a.x - b.x) < (a.side === b.side ? 54 : 87)
        ) {
          a.x = clamp(
            a.x +
              (a.x > b.x ? 1 : -1) *
                Math.min(3, ((a.side === b.side ? 54 : 87) - Math.abs(a.x - b.x)) * 0.31),
            36,
            this.limit
          )
        }
    input.clear()
    for (const p of this.shots) projectile(this, p, dt)
    this.tipAge += dt
    const event = capture(this)
    if (event) fx(event === 'win' ? 'win' : 'clank')
    this.shots = this.shots.filter((p) => p.life > 0)

    this.sparks = this.sparks.filter((p) => {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 850 * dt
      return (p.l -= dt) > 0
    })
    this.labels = this.labels.filter((p) => {
      p.y -= 56 * dt
      return (p.l -= dt) > 0
    })
  }
  advance() {
    this.floor++
    this.deaths = 0
    this.setup()
  }
  integrate(a, dt) {
    const y = a.y,
      old = a.x,
      planted = a.grounded
    const walking = planted && Math.abs(y - this.road(old)) < 6
    a.stepSpeed += (a.vx - a.stepSpeed) * (1 - Math.exp(-(a.dash ? 60 : planted ? 22 : 12) * dt))
    if (a.swing && !a.bow && a.grounded && !a.dash) a.stepSpeed *= 0.91
    a.x = clamp(a.x + (a.stepSpeed + a.kb) * dt, 36, this.limit)
    a.kb *= Math.exp(-9 * dt)
    const speed = (a.x - old) / dt
    const weight = 1 - Math.exp(-dt * 13)
    const pace = Math.min(1, Math.abs(speed) / 235)
    a.gait += (pace - a.gait) * weight
    a.lean += (clamp((speed * a.dir) / 295, -1, 1) - a.lean) * weight
    a.brace += (Number(a.block) - a.brace) * weight
    const prior = a.step
    if (planted && !a.dash)
      a.step += (clamp(speed, -384, 384) * a.dir * dt * Math.PI) / (62 + 32 * a.gait)
    a.vy += 1580 * dt
    a.y += a.vy * dt
    a.grounded = false
    if (a.vy >= 0) {
      let base = this.road(a.x)
      if (a.drop <= 0)
        for (const [x, h, w] of this.platforms)
          if (a.x >= x - 5 && a.x <= x + w + 5 && y <= h + 0.5 && a.y >= h) base = Math.min(base, h)
      if (a.y >= base || (walking && a.y > base - 8)) {
        if (a.vy > 290) {
          a.landing = 0.16
          this.dust(a, base, a.vy)
        } else if (Math.floor(a.step / Math.PI) !== Math.floor(prior / Math.PI) && pace > 0.45)
          this.dust(a, base, speed)
        a.grounded = true
        a.y = base
        a.vy = 0
      }
    }
    a.air += (Number(!a.grounded) - a.air) * weight
  }
  dust(a, y, v) {
    if (this.sparks.length > 120) return
    for (let i = 0; i < Math.min(9, Math.abs(v) / 74); i++) {
      const wet = this.map === 2 || (this.map === 0 && Math.abs(this.road(a.x) - y) < 4)
      this.sparks.push({
        dust: true,
        x: a.x - 14 * a.dir,
        y: y - 2,
        color: wet ? '#d5f4ff' : '#c9aa80',
        vx: (rnd() - 0.5) * 90 - v * 0.06,
        vy: -rnd() * (wet ? 155 : 103),
        l: 0.1 + rnd() * 0.21,
      })
    }
  }
}
