import { defend } from './encounters.js'
import { clamp, heroStats, chapter, allies, boss } from './data.js'
import { arrowFeel, bossWeapon, feel, looks, plated, trophies } from './items.js'
import { fx } from './sound.js'
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  range = (v, t) => Math.abs(v) < t,
  rnd = () => Math.random()
import {
  prepare,
  swapArmor,
  throwSidearm,
  begin,
  resolve,
  projectile,
  doubleJump,
  spanFor,
  windPose,
} from './moves.js'
import { plan, road, placeEnemies, capture } from './routes.js'
export const ground = 574
export const breaks = 1 // attacks the player may interrupt before one is unstoppable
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
    this.stuck = []
    this.labels = []
    this.slowmo = 0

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
    const w = big ? bossWeapon[t] : ally ? [5, 0, 3, 1][id] : 0
    const stats = me
      ? heroStats(this.s)
      : {
          hp: king
            ? 190 + n * 4
            : ally
              ? 94 + this.s.cleared * 3 + lvl * 16 + (id === 1 ? 50 : 0)
              : big
                ? 385 + 20 * n
                : 88 + 5.2 * n,
          atk: king
            ? 7
            : ally
              ? 12 + lvl * 3 + this.s.cleared * 0.52
              : big
                ? 25 + n * 0.95
                : 18 + n * 1.2,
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
  // Sounds sit where they happen: panned and softened by distance from the player.
  sfx(kind, at, more) {
    const dx = at ? at.x - this.player.x : 0
    fx(kind, { ...more, pan: clamp(dx / 760, -0.8, 0.8), vol: clamp(1.15 - Math.abs(dx) / 1100, 0.15, 1) })
  }
  // spark: hot metal, dust: soft puff, chip: plate fragment, mote: drifting glow.
  burst(x, y, color, k = 12, { kind = 'spark', dir = 0, speed = 1, up = 1 } = {}) {
    for (let i = 0; i < k && this.sparks.length < 230; i++) {
      const soft = kind === 'dust' || kind === 'mote'
      const l = (soft ? 0.24 : kind === 'chip' ? 0.45 : 0.14) + rnd() * 0.32
      this.sparks.push({
        kind,
        x,
        y,
        color,
        vx: ((rnd() - 0.5) * (dir ? 260 : 470) + dir * (90 + rnd() * 430)) * speed * (soft ? 0.4 : 1),
        vy: (rnd() * -340 * up - 20) * speed * (soft ? 0.4 : 1),
        r: rnd() * 6,
        spin: (rnd() - 0.5) * 26,
        size: 0.6 + rnd() * 0.8,
        l,
        full: l,
      })
    }
  }
  mark(kind, x, y, size, l, color, r = 0) {
    this.sparks.push({ kind, x, y, vx: 0, vy: 0, size, l, full: l, color, r })
  }
  impact(a, b, x, y, dir, heavy, crit, shot) {
    const w = shot ? -1 : a.gear[0],
      look = looks[b.gear[1]] || looks[8],
      many = heavy ? 1.7 : 1
    this.mark('flash', x, y, (heavy ? 46 : 27) * (crit ? 1.25 : 1), 0.1, crit ? '#ffd27a' : '#fff6e2', rnd() * 3)
    if (look.wood) this.burst(x, y, '#a07a55', 5 * many, { kind: 'chip', dir, speed: 0.7 })
    else {
      this.burst(x, y, '#ffdc91', 8 * many, { dir })
      if (heavy) this.burst(x, y, '#9aa4b5', 5, { kind: 'chip', dir, speed: 0.8 })
    }
    this.burst(x, y, '#d9c4a5', 3 * many, { kind: 'dust', dir })
    if (w === 7) this.burst(x, y, '#b98cff', 7 * many, { kind: 'mote', dir: -dir })
    if (!shot && a.gear[1] === 12) this.burst(x, y, '#cdeeff', 7, { kind: 'chip', dir, speed: 0.6 })
    if (crit) this.burst(x, y, '#ffb13b', 8, { dir, speed: 1.2 })
  }
  quake(a) {
    const x = a.x + 62 * a.lockDir
    this.mark('ring', x, a.y, 176, 0.34, '#e8d3ac')
    for (const dir of [-1, 1]) this.burst(x, a.y - 4, '#c7ab82', 12, { kind: 'dust', dir, speed: 1.7 })
    this.burst(x, a.y - 6, '#8b7863', 10, { kind: 'chip', up: 1.5 })
    this.shake = 14
    this.sfx('slam', a)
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
  hit(a, b, power, heavy = false, shot = false, head = false, tag = '', from = a) {
    if (this.pending || b.dead || b.inv > 0 || b.dash > 0) return
    const toward = from.x < b.x || (from !== a && from.vx > 0) ? 1 : -1
    const tune = shot ? arrowFeel : feel(a.gear[0]),
      w = shot ? -1 : a.gear[0],
      wood = !!looks[b.gear[1]]?.wood
    if (!shot && plated.has(b.gear[1])) power *= 0.85
    if (b.block && b.dir === -toward) {
      const sx = b.x - 39 * toward
      if (b.parry > 0) {
        if (!shot) {
          a.stun = 1.05
          a.wind = 0
          a.kb = -370 * toward
        }
        b.energy = b.stamina
        b.riposte = 1.6
        this.text(b, 'TAM SAVUNMA', '#b1ffff')

        this.hitStop = 0.095
        this.sfx('parry', b)
        this.mark('flash', sx, b.y - 98, 58, 0.16, '#dffcff')
        this.burst(sx, b.y - 98, '#fff0c4', 20, { dir: -toward })
        return
      }
      b.energy -=
        (heavy ? 70 : 17) * tune.breaks * (b.bulwark ? 0.7 : 1) * (b.gear[1] === 21 && !b.side ? 1.5 : 1)
      if (b.bulwark && heavy) b.energy = 0
      if (b.energy > 0) {
        b.kb = toward * (heavy ? 245 : 79)
        this.hitStop = Math.max(this.hitStop, tune.stop * 0.5)
        this.mark('flash', sx, b.y - 93, 24, 0.08, '#fff1cf')
        this.burst(sx, b.y - 93, wood ? '#a07a55' : '#fbf3ba', wood ? 7 : 11, {
          kind: wood ? 'chip' : 'spark',
          dir: -toward,
        })
        this.sfx('block', b, { wood, heavy })
        return
      }
      if (b.bulwark) {
        b.braceTime = 0
        b.guardRest = 2.6
        b.guard = 0
      }
      b.stun = 0.82
      b.block = false
      this.burst(sx, b.y - 93, wood ? '#a07a55' : '#aab4c4', 16, { kind: 'chip', dir: toward })
      this.sfx('break', b, { wood })
      this.text(b, 'KIRILDI')
    }
    const me = a === this.player,
      target = b === this.player
    const crit = head || (me && this.combo >= 3 && heavy)
    const loss = Math.round(power * (crit ? (a.gear[2] === 30 ? 1.85 : 1.48) : 1))

    b.hp = Math.max(0, b.hp - loss)
    b.hurt = 0.2
    // A committed greatsword swing and the anvil plate shrug off the flinch.
    const committed = b.swing > 0 && b.powerStrike && !b.bow && b.gear[0] === 6
    const steady = b.boss || committed || (!b.side && b.gear[1] === 11)
    const push = b.boss ? 0.55 : committed ? 0.3 : 1
    b.kb = toward * push * (heavy ? clamp(tune.kb * 1.9, -430, 640) : tune.kb)
    if (heavy && !steady) {
      b.vy = -185
      b.stun = Math.max(b.stun, target ? Math.min(0.3, tune.stun) : tune.stun)
      b.wind = 0
    } else if (!heavy && me && !steady && !b.bulwark) this.flinch(b, tune.stagger)
    if (me) {
      this.combo++
      this.streak = 1.6
    }
    if (target) {
      this.combo = 0
    }
    this.shake = Math.max(this.shake, heavy ? tune.shake * 1.7 : tune.shake)
    // Strikes away from the player never freeze the player's own fight.
    if (me || target) this.hitStop = Math.max(this.hitStop, heavy ? Math.min(0.14, tune.stop * 1.45) : tune.stop)
    this.impact(a, b, b.x - 15 * toward, b.y - (head ? 139 : 82), toward, heavy, crit, shot)
    this.labels.push({
      x: b.x + 18 * rnd(),
      y: b.y - 99,
      txt: (head ? 'BAŞ ' : tag || (crit ? 'KRİTİK ' : '')) + '−' + loss,
      color: target ? '#ff9586' : crit || tag ? '#ffdd59' : '#fff',
      l: 0.73,
      big: heavy || crit || !!tag,
    })
    this.sfx(shot ? (from.kind == null ? 'arrowhit' : 'stab') : 'impact', b, { w, heavy, wood })
    if (b.hp <= 0) this.kill(b, a, toward * (heavy ? 330 : 150), w)
    else if (b.boss && !b.duelling && b.hp < b.max * 0.5) {
      b.duelling = true
      b.rate *= 0.8
      b.guard = 0.4
      b.wind = 0
      this.text(b, 'Yakın savunma')
    }
  }
  // The player's clean hit breaks an attack in progress. After BREAKS broken attacks
  // the rival grits their teeth and the next one cannot be stopped, so dodge or block.
  flinch(b, time) {
    if (b.poise >= breaks) return
    const busy = b.wind > 0 || (b.contact > 0 && b.swing > 0)
    if (!busy) return
    b.stun = Math.max(b.stun, time)
    b.wind = 0
    b.contact = 0
    b.swing = 0
    b.drive = false
    b.cd = Math.min(b.cd, 0.1)
    b.poise++
  }
  kill(b, by, fling = 0, w) {
    const team = 1 - b.side
    this.score[team]++
    if (team === 0) this.kills++
    if (b === this.player) this.deaths++
    b.drive = false
    b.contact = 0
    b.dead = 1.65
    b.fling = fling
    b.block = false
    b.wind = 0
    b.swing = 0
    b.vx = 0
    b.vy = 0
    this.dust(b, b.y, 278)
    this.sfx('fall', b)
    b.air = 0
    if (by && !by.side && !by.dead) {
      const share = (w === 7 ? 0.05 : 0) + (by.gear[1] === 21 ? 0.08 : 0)
      if (share && by.hp < by.max) {
        const gain = Math.round(Math.min(by.max - by.hp, by.max * share))
        by.hp += gain
        this.labels.push({ x: by.x, y: by.y - 120, txt: '+' + gain, color: '#8ff0b0', l: 0.8 })
        this.burst(by.x, by.y - 70, '#8ff0b0', 9, { kind: 'mote' })
      }
    }
    if (b.side) {
      this.waveLeft--
      if (!this.waveLeft) {
        this.text(this.player, 'Sancağa ilerle')
        this.slowmo = b.boss ? 0.45 : 0.16
      }
      const prize = trophies[this.n]
      if (b.boss && prize != null && !this.s.owned.includes(prize)) this.text(b, 'Zırhı artık senin', '#ffd36b')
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
    const kind = a.gear[3]
    this.shots.push({
      a,
      flat: kind === 19,
      pierce: kind === 23 ? 2 : 0,
      x: a.x + vx * 19,
      y: a.y - 154 * a.size + (a.crouch ? 39 : 0) + vy * 19,
      vx: vx * 866,
      vy: vy * 866,
      life: 1.64,
      damage: (a === this.player ? a.bowDmg : a.atk) * bonus,
    })
  }
  strike(a, heavy = false, told = false) {
    begin(this, a, heavy, told)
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
      if (a.wind <= 0) this.strike(a, a.boss || a.heavy > 0, true)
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
        a.wind = a.windMax = 0.86
        a.heavy = 0
        this.sfx('draw', a)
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
      a.wind = a.bow ? 0.48 : a.boss ? 0.54 : ally ? 0.19 : Math.max(0.14, 0.34 - this.tab * 0.005)
      a.heavy = rnd() < 0.14 || a.boss || a.style === 'axe' ? 1 : 0
      // The backswing is part of the warning, so its share of the swing moves here.
      a.wind += spanFor(a, !!a.heavy) * windPose(a)
      a.windMax = a.wind
      if (a.bow) this.sfx('draw', a)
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
      this.sfx('equip', a)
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
    const energyCost = a.gear[1] === 8 ? 15 : a.gear[1] === 11 ? 27 : 21
    if (pressed('dash') && a.roll <= 0 && a.energy >= energyCost) {
      a.energy -= energyCost
      a.roll = this.s.tree[1] >= 2 ? 0.46 : 0.68
      a.dash = 0.2
      a.rollDir = Math.sign(move) || a.dir
      a.edge = 0.95
      this.sfx('dash', a)
      this.burst(a.x, a.y - 6, '#d8c3a0', 7, { kind: 'dust', dir: -a.rollDir })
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
    if (pressed('jump')) {
      const first = a.grounded || a.grace > 0
      if (first || (a.spring && doubleJump(a))) {
        a.vy = first ? -835 : -720
        if (!first) a.spring = false
        a.grounded = false
        a.grace = 0
        this.sfx('jump', a)
        if (!first) {
          this.mark('ring', a.x, a.y, 48, 0.24, '#f2e4c6')
          this.burst(a.x, a.y, '#e6d6b8', 7, { kind: 'dust' })
        }
      }
    }
    if (held('down') && a.y < this.road(a.x) - 4 && a.grounded) {
      a.drop = 0.22
      a.grounded = false
    }
    // A press just before recovery ends still counts.
    if (pressed('attack') || pressed('heavy')) {
      a.buffer = 0.2
      a.wanted = pressed('heavy') ? 'heavy' : 'attack'
    }
    const want = (key) => held(key) || (a.buffer > 0 && a.wanted === key)
    if (a.cd <= 0 && !a.block && !a.swing && !a.throwing) {
      const price = this.s.tree[0] >= 2 ? 18 : 26
      if (want('heavy') && a.energy >= price) {
        a.energy -= price
        a.buffer = 0
        this.strike(a, true)
      } else if (want('attack')) {
        a.buffer = 0
        this.strike(a)
      }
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
    this.slowmo = Math.max(0, this.slowmo - dt)
    this.streak -= dt
    this.shake = Math.max(0, this.shake - dt * 55)
    if (this.streak <= 0) this.combo = 0
    for (const a of this.fighters) {
      if (a.dead > 0) {
        a.x = clamp(a.x + a.fling * dt, 36, this.limit)
        a.fling *= Math.exp(-5 * dt)
        if (a.y < this.floorAt(a)) a.y = Math.min(this.floorAt(a), a.y + 620 * dt)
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
        'edge',
        'riposte',
        'buffer',
        'flowTime',
      ])
        a[key] = Math.max(0, a[key] - dt)
      if (!a.flowTime) a.flow = 0
      if (a.drive && a.swing <= a.span * 0.68) {
        a.drive = false
        if (!a.stun && !a.dash) {
          a.kb = a.lockDir * (a.powerStrike ? 240 : 86)
          this.sfx('swing', a, { w: a.gear[0], heavy: a.powerStrike })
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
    if (event) fx(event === 'win' ? 'win' : 'banner')
    this.shots = this.shots.filter((p) => p.life > 0)

    this.sparks = this.sparks.filter((p) => {
      if (p.kind === 'ring' || p.kind === 'flash') return (p.l -= dt) > 0
      const soft = p.kind === 'dust' || p.kind === 'mote'
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.r += (p.spin || 0) * dt
      if (soft) p.vx *= Math.exp(-3 * dt)
      p.vy += (p.kind === 'mote' ? -120 : p.kind === 'dust' ? 60 : 850) * dt
      const floor = this.road(p.x)
      if (!soft && p.y > floor && p.vy > 0) {
        p.y = floor
        p.vy *= -0.36
        p.vx *= 0.6
        p.spin *= 0.5
      }
      return (p.l -= dt) > 0
    })
    this.stuck = this.stuck.filter((p) => (p.l -= dt) > 0)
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
  floorAt(a) {
    let base = this.road(a.x)
    for (const [x, h, w] of this.platforms)
      if (a.x >= x - 5 && a.x <= x + w + 5 && h >= a.y - 0.5) base = Math.min(base, h)
    return base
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
          if (a === this.player) this.sfx('land', a)
        } else if (Math.floor(a.step / Math.PI) !== Math.floor(prior / Math.PI) && pace > 0.45)
          this.dust(a, base, speed)
        a.grounded = true
        a.spring = true
        a.y = base
        a.vy = 0
      }
    }
    a.air += (Number(!a.grounded) - a.air) * weight
  }
  dust(a, y, v) {
    if (this.sparks.length > 150) return
    const wet = this.map === 2 || (this.map === 0 && Math.abs(this.road(a.x) - y) < 4)
    for (let i = 0; i < Math.min(8, Math.abs(v) / 74); i++) {
      const l = 0.18 + rnd() * 0.3
      this.sparks.push({
        kind: 'dust',
        x: a.x - 14 * a.dir,
        y: y - 2,
        color: wet ? '#d5f4ff' : '#c9aa80',
        vx: (rnd() - 0.5) * 90 - v * 0.06,
        vy: -rnd() * (wet ? 95 : 60),
        r: 0,
        size: 0.6 + rnd() * 0.7,
        l,
        full: l,
      })
    }
  }
}
