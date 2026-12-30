import { items, fighterStats, clamp, boost, twoHanded, like } from './items.js'
import { arenas } from './arenas.js'
import { step, inPit, blocked, HW, TALL, JUMP, AIRJUMP } from './physics.js'
import { motionFor, CONTACT } from './moves.js'
import { surfaces } from './nav.js'
import { think } from './ai.js'
export const COLORS = ['#4fb0ff', '#ff5a4d', '#ffc53d', '#62d67a']
export const TEAMS = ['Mavi', 'Kızıl', 'Altın', 'Yeşil']
export const RUNES = {
  ofke: { name: 'Öfke Rünü', text: '10 sn %40 fazla hasar', color: '#ff6a3d' },
  can: { name: 'Can Rünü', text: 'Canın doldu', color: '#5fe08a' },
  ruzgar: { name: 'Rüzgâr Rünü', text: '10 sn %30 hızlı, enerjin bitmez', color: '#8fd8ff' },
}
const ARROW_G = 900
export const formatName = (f) => f.join('v')
export class Match {
  constructor({ arena, format, target, roster, limit = 300, rnd = Math.random, intro = 3.6, practice = false }) {
    // Hareketli parçalar maça özel; ana plan yol bulma için sabit kalır.
    this.base = arenas[arena]
    this.gateShut = false
    this.arena = this.live()
    this.practice = practice
    this.map = arena
    this.format = format
    this.target = target
    this.limit = limit
    this.rnd = rnd
    this.time = 0
    this.phase = 'intro'
    this.count = this.introTime = intro
    this.pools = []
    this.order = 0
    this.fighters = []
    this.shots = []
    this.stuck = []
    this.sparks = []
    this.labels = []
    this.events = []
    this.feed = []
    this.sounds = []
    this.shake = this.hitStop = this.slowmo = 0
    this.rune = { next: 18, kind: null }
    this.surfaces = surfaces(this.base)
    const most = Math.max(...format)
    this.teams = format.map((size, id) => ({ id, size, score: 0, color: COLORS[id], name: TEAMS[id] }))
    let n = 0
    format.forEach((size, team) => {
      for (let i = 0; i < size; i++) this.spawnNew(roster[n], n++, team, most - size)
    })
    for (const a of this.fighters) this.place(a, true)
    this.player = this.fighters.find((a) => a.human)
  }
  spawnNew(who, id, team, lonely) {
    const st = fighterStats(who.gear, who.up)
    // Eksik kişi başına dayanıklılık: 1v2v2'de tek kalan da kazanabilsin.
    const hp = Math.round(st.hp * (1 + 0.6 * lonely))
    const a = {
      id, team, mate: !!who.mate, dummy: who.dummy, lines: who.lines, style: who.style || {}, dots: {}, name: who.name, face: who.face, human: !!who.human, skill: who.skill ?? 0.5, champion: !!who.champion,
      taste: who.taste ?? this.rnd(), gear: who.gear.slice(), up: who.up || {}, spare: who.spare, lonely, st, hp, max: hp,
      size: who.champion ? 0.84 : 0.79, cloth: COLORS[team], helmet: true, color: COLORS[team],
      x: 0, y: 0, vx: 0, vy: 0, dir: 1, energy: st.stamina, bow: false, chain: 0, ammo: st.ammo,
      kills: 0, deaths: 0, heads: 0, damage: 0, streak: 0, best: 0, coins: 0, multi: 0, multiTime: 0, aim: 0, draw: 0, revenge: null,
      span: 0.5, swing: 0, contact: 0, motion: 0, step: 0, gait: 0, air: 0, lean: 0, brace: 0, powerStrike: false, brain: {},
    }
    for (const k of timers) a[k] = 0
    this.fighters.push(a)
  }
  live() {
    const b = this.base
    return { ...b, solids: [...b.solids, ...(this.gateShut ? b.gates || [] : [])], ledges: [...b.ledges, ...(b.movers || []).map((q) => q.at || (q.at = q.box.slice())), ...(b.crumbs || []).map((q) => q.slice())] }
  }
  // Asansörler, çöken köprüler ve kapılar.
  machinery(dt) {
    const b = this.base
    if (b.movers) {
      const n = b.ledges.length
      b.movers.forEach((q, i) => {
        const at = this.arena.ledges[n + i],
          k = 0.5 - 0.5 * Math.cos(((this.time + (q.phase || 0)) / q.time) * Math.PI * 2)
        const nx = q.box[0] + q.dx * k,
          ny = q.box[1] + q.dy * k
        for (const a of this.fighters)
          if (!a.dead && a.on === at && a.grounded) {
            a.x += nx - at[0]
            a.y += ny - at[1]
          }
        at[0] = nx
        at[1] = ny
      })
    }
    if (b.crumbs) {
      const n = b.ledges.length + (b.movers?.length || 0)
      this.cracks ??= b.crumbs.map(() => ({ worn: 0, gone: 0 }))
      b.crumbs.forEach((q, i) => {
        const at = this.arena.ledges[n + i],
          s = this.cracks[i]
        if (s.gone > 0) {
          if ((s.gone -= dt) <= 0) {
            s.worn = 0
            at[1] = q[1]
          }
          return
        }
        if (this.fighters.some((a) => !a.dead && a.grounded && a.on === at)) s.worn += dt
        else s.worn = Math.max(0, s.worn - dt * 0.5)
        if (s.worn > 0.75) {
          s.gone = 5
          at[1] = 9000
          for (let k = 0; k < 4; k++) this.burst(q[0] + (q[2] * (k + 0.5)) / 4, q[1] + 10, '#9a7a5c', 6, { kind: 'chip', up: 0.4 })
          this.sfx('break', { x: q[0] + q[2] / 2, y: q[1] }, { wood: true })
        }
      })
    }
    if (b.gates && this.phase === 'play') {
      const t = this.time % 18,
        shut = t > 10
      this.gateWarn = !shut && t > 8.5
      if (shut !== this.gateShut) {
        this.gateShut = shut
        const old = this.arena
        this.arena = this.live()
        this.arena.ledges = old.ledges
        for (const [x, y, w, h] of b.gates) {
          this.sfx('slam', { x: x + w / 2, y: y + h })
          this.burst(x + w / 2, y + h, '#a89a86', 14, { kind: 'dust' })
          // Kapının altında kalan ezilmez, kenara itilir.
          if (shut)
            for (const a of this.fighters)
              if (!a.dead && a.y > y && a.y - TALL < y + h && Math.abs(a.x - x - w / 2) < w / 2 + HW) {
                a.x = a.x < x + w / 2 ? x - HW - 1 : x + w + HW + 1
                a.stun = 0.4
              }
        }
        for (const a of this.fighters) a.brain.path = null
      }
    }
  }
  // Zehir ve yanma. Aynı tür yenilenir, üst üste binmez.
  afflict(a, b, [kind, dps, time]) {
    if (b.dead || b.inv > 0) return
    b.dots[kind] = { by: a, dps, t: time * b.st.cure, tick: b.dots[kind]?.tick ?? 0.5 }
  }
  burning(dt) {
    for (const p of this.pools) {
      p.t -= dt
      if (Math.random() < dt * 26) this.sparks.push({ kind: 'mote', x: p.x + (Math.random() - 0.5) * p.r * 1.8, y: p.y - 4, vx: 0, vy: -70 - Math.random() * 90, size: 1.4 + Math.random() * 1.6, l: 0.5, full: 0.5, r: 0, color: Math.random() < 0.5 ? '#ff8a2c' : '#ffd05a' })
      for (const b of this.fighters) if (b.team !== p.a.team && !b.dead && Math.abs(b.x - p.x) < p.r && b.y > p.y - 50 && b.y < p.y + 12) this.afflict(p.a, b, ['yan', 11, 1.2])
    }
    this.pools = this.pools.filter((p) => p.t > 0)
    for (const b of this.fighters) {
      if (b.dead) {
        b.dots = {}
        continue
      }
      for (const kind in b.dots) {
        const d = b.dots[kind]
        d.t -= dt
        if ((d.tick -= dt) <= 0) {
          d.tick = 0.5
          const loss = Math.max(1, Math.round(d.dps * 0.5))
          b.hp -= loss
          b.calm = 0
          d.by.damage += loss
          b.last = { a: d.by, t: this.time, w: -1, dot: kind }
          this.burst(b.x, b.y - 80, kind === 'zehir' ? '#7fe04a' : '#ff9a3c', 4, { kind: 'mote' })
          if (d.by.human || b.human) this.label(b, '−' + loss, kind === 'zehir' ? '#a4ee6a' : '#ffb15c')
          if (b.hp <= 0) {
            this.kill(b, d.by, 0, b.last)
            break
          }
        }
        if (d.t <= 0) delete b.dots[kind]
      }
      b.calm = (b.calm || 0) + dt
      if (b.gear[1] === 26 && !b.dead && b.calm > 3 && b.hp < b.max) b.hp = Math.min(b.max, b.hp + b.max * 0.035 * dt)
    }
  }
  foes(a) {
    return this.fighters.filter((b) => b.team !== a.team && !b.dead)
  }
  leader() {
    const s = [...this.teams].sort((p, q) => q.score - p.score)
    return s[0].score > (s[1]?.score ?? 0) ? s[0] : null
  }
  // Rastgele ama adil: rakiplere en uzak üç noktadan biri.
  place(a, first) {
    const spots = []
    for (const s of this.surfaces)
      for (let x = s.a + 60; x < s.b - 50; x += 130) {
        if (s.y < 380) continue
        let near = 1e9
        for (const b of this.fighters)
          if (b !== a && !b.dead && b.x && (b.team !== a.team || first)) near = Math.min(near, Math.hypot(b.x - x, (b.y - s.y) * 1.3))
        spots.push([Math.min(near, 1300) + this.rnd() * 260, x, s.y])
      }
    spots.sort((p, q) => q[0] - p[0])
    let [, x, y] = spots[Math.floor(this.rnd() * Math.min(3, spots.length))]
    if (a.home) [x, y] = a.home
    Object.assign(a, { want: {}, quick: false, hold: 0, buffer: 0, x, y, vx: 0, vy: 0, hp: a.max, energy: a.st.stamina, dead: 0, grounded: true, swing: 0, contact: 0, draw: 0, bow: a.brain.bow ?? false, block: false, dir: x < 1500 ? 1 : -1, last: null, flow: 0, ammo: a.st.ammo, dots: {}, calm: 0 })
    for (const k of timers) a[k] = 0
    a.inv = first ? 0 : 1.3
    a.brain.path = null
    if (!first) {
      this.burst(x, y - 70, a.color, 16, { kind: 'mote' })
      this.mark('ring', x, y, 70, 0.4, a.color)
      this.sfx('spawn', a)
    }
  }
  sfx(kind, at, more) {
    if (this.sounds.length < 24) this.sounds.push({ kind, x: at?.x, y: at?.y, ...more })
  }
  say(type, data = {}) {
    this.events.push({ type, ...data })
  }
  burst(x, y, color, k = 10, { kind = 'spark', dir = 0, speed = 1, up = 1 } = {}) {
    const R = Math.random
    for (let i = 0; i < k && this.sparks.length < 260; i++) {
      const soft = kind === 'dust' || kind === 'mote'
      const l = (soft ? 0.3 : kind === 'chip' ? 0.5 : 0.16) + R() * 0.34
      this.sparks.push({
        kind, x, y, color,
        vx: ((R() - 0.5) * (dir ? 280 : 500) + dir * (100 + R() * 460)) * speed * (soft ? 0.4 : 1),
        vy: (R() * -360 * up - 20) * speed * (soft ? 0.4 : 1),
        r: R() * 6, spin: (R() - 0.5) * 26, size: 0.7 + R() * 0.9, l, full: l,
      })
    }
  }
  mark(kind, x, y, size, l, color, r = 0) {
    this.sparks.push({ kind, x, y, vx: 0, vy: 0, size, l, full: l, color, r })
  }
  label(a, txt, color = '#fff', big = false, dy = 0) {
    this.labels.push({ x: a.x + (Math.random() - 0.5) * 26, y: a.y - 118 + dy, txt, color, l: big ? 0.95 : 0.7, full: big ? 0.95 : 0.7, big })
  }
  // cmd: { move, jump, jumpHeld, down, attack, attackHit, block, dash, swap, toss, armor, aimX, aimY }
  // Oyuncunun bastığı düğme o an yapılamıyorsa kısa süre akılda tutulur, ilk fırsatta yapılır.
  recall(a, c, dt) {
    const w = (a.want ||= {}),
      no = (txt) => this.label(a, txt, '#ffb08a', false, -34)
    if (c.dash && !(a.dash > 0) && a.energy < this.dashCost(a)) no('Nefesin yetmiyor')
    if (c.toss && a.ammo <= 0) no('Fırlatacak kalmadı')
    if (c.armor && a.spare == null) no('Yedek zırh seçmedin')
    if (c.blockHit && a.shieldDown > 0) no('Kalkanın düştü')
    for (const k in KEEP) {
      w[k] = c[k] ? KEEP[k] : Math.max(0, (w[k] || 0) - dt)
      if (!(a.stun > 0)) c[k] = w[k] > 0
    }
    if (!(a.stun > 0)) w.jump = 0
    if (c.attackHit) a.buffer = 0.7
    if (c.blockHit) {
      w.guard = true
      w.block = 0.18
      // Elinde yay varken kalkana basarsan kılıca geçip siper alırsın.
      if (a.bow && !(a.draw > 0) && !(a.stun > 0)) c.swap = true
    } else w.block = Math.max(0, (w.block || 0) - dt)
    if (w.block > 0) c.block = true
  }
  dashCost(a) {
    return a.wind > 0 ? 0 : { hafif: 18, orta: 25, agir: 32 }[items[a.gear[1]].cls] * a.st.dash
  }
  control(a, c, dt) {
    const st = a.st
    if (a.human) this.recall(a, c, dt)
    const want = a.want || {}
    let speed = st.speed * (a.wind > 0 ? 1.3 : 1) * (a.slow > 0 ? 0.62 : 1)
    if (a.stun > 0) {
      a.block = false
      a.draw = 0
      this.body(a, 0, dt, c)
      return
    }
    const sx = a.x,
      sy = a.y - (a.bow ? 122 : 86)
    const tx = c.aimX ?? a.x + a.dir * 100,
      ty = c.aimY ?? sy
    const facing = c.aimX != null ? Math.sign(tx - a.x) || a.dir : c.move ? Math.sign(c.move) : a.dir
    if (!a.swing && !(a.dash > 0)) a.dir = facing
    a.aim = clamp(Math.atan2(ty - sy, Math.max(1, Math.abs(tx - sx))), -1.45, 1.45)

    if (c.swap && !a.swing && !(a.swapCd > 0)) {
      a.bow = !a.bow
      a.draw = 0
      a.swapCd = 0.2
      want.swap = 0
      a.cd = Math.max(a.cd, 0.1)
      this.sfx('equip', a)
    }
    if (c.armor && a.spare != null && !(a.gearCd > 0) && !a.swing) {
      this.swapArmor(a)
      want.armor = 0
    }

    const canBlock = !a.bow && !a.swing && !(a.dash > 0) && !(a.shieldDown > 0) && a.energy > 4 && !(a.human && a.buffer > 0 && a.cd <= 0)
    if (c.block && a.draw > 0) {
      a.draw = 0
      a.quick = false
      a.needRelease = true
    }
    if (c.block && canBlock) {
      // Savuşturma yeni basışa verilir; düğmeyi basılı tutmak her vuruştan sonra bedava savuşturma vermez.
      if (!a.block && (c.blockHit === undefined || want.guard)) a.parry = st.parry
      want.guard = false
      a.block = true
    } else a.block = false

    if (c.dash && !(a.dash > 0) && !(a.dashCd > 0) && (!a.swing || a.contact <= 0)) {
      const cost = this.dashCost(a)
      if (a.energy >= cost) {
        a.energy -= cost
        // Vuruş indikten sonra kaçış, savurmanın sonunu beklemez.
        a.swing = 0
        want.dash = 0
        a.dash = 0.2
        a.dashCd = 0.42
        a.rollDir = Math.sign(c.move) || a.dir
        a.vx = a.rollDir * (st.speed * 0.9 + 520)
        a.vy = Math.min(a.vy, 0) * 0.4
        a.edge = 0.95
        a.draw = 0
        this.sfx('dash', a)
        this.burst(a.x, a.y - 6, '#cbb79a', 7, { kind: 'dust', dir: -a.rollDir })
      }
    }
    if (c.jump) a.jumpBuf = 0.13
    if (a.jumpBuf > 0 && !(a.dash > 0)) {
      const first = a.grounded || a.grace > 0
      if (first || a.spring > 0) {
        a.vy = first ? -JUMP : -AIRJUMP
        if (first) a.spring = st.air
        else {
          a.spring--
          this.mark('ring', a.x, a.y, 50, 0.24, '#efe2c4')
          this.burst(a.x, a.y, '#dccdb0', 7, { kind: 'dust' })
        }
        a.grounded = false
        a.grace = a.jumpBuf = 0
        a.rising = true
        this.sfx('jump', a)
      }
    }
    if (a.rising && a.vy < 0 && !c.jumpHeld) {
      a.vy *= 0.55
      a.rising = false
    }
    if (a.vy >= 0) a.rising = false
    if (c.down && a.grounded && this.arena.ledges.some(([x, y, w]) => Math.abs(y - a.y) < 3 && a.x > x - HW && a.x < x + w + HW)) {
      a.drop = 0.2
      a.grounded = false
      a.y += 3
    }
    if (c.toss && a.ammo > 0 && !(a.throwing > 0) && !a.swing && (a.human || !a.block) && a.draw <= 0) {
      this.toss(a, c)
      a.block = false
      want.toss = 0
    }

    if (a.bow) this.archery(a, c, dt)
    else this.melee(a, c, dt)

    if (a.block) speed *= 0.42
    if (a.draw > 0) speed *= 0.5
    if (a.swing > 0) speed *= a.grounded ? 0.5 : 0.85
    if (a.dash > 0) this.body(a, a.rollDir * (st.speed * 0.9 + 420), dt, c)
    else this.body(a, clamp(c.move || 0, -1, 1) * speed, dt, c)
  }
  body(a, want, dt, c) {
    const was = a.grounded
    const v = step(this.arena, a, want, dt, { down: c.down, grip: a.shoved > 0 ? 0.12 : 1 })
    if (a.launched) {
      a.launched = false
      a.spring = a.st.air
      a.grounded = false
      this.sfx('pad', a)
      this.burst(a.x, a.y, '#ffd9a0', 18, { kind: 'dust', up: 3, speed: 1.4 })
      this.mark('ring', a.x, a.y, 80, 0.35, '#ffe7bd')
    }
    if (a.grounded) {
      a.grace = 0.09
      a.spring = a.st.air
      if (!was && v > 260) {
        a.landing = 0.16
        this.burst(a.x, a.y - 2, '#c9b08c', Math.min(9, v / 110), { kind: 'dust' })
        this.sfx('land', a, { vol: clamp(v / 900, 0.3, 1) })
      }
    }
  }
  begin(a, heavy) {
    const w = a.gear[0],
      f = items[w].feel
    a.powerStrike = heavy
    a.motion = motionFor(w, a.chain, heavy)
    a.finisher = !heavy && like(w) === 0 && a.motion === 2
    a.chain++
    a.chainTime = 1.1
    a.span = heavy ? f.heavy : clamp(a.st.rate + 0.16, 0.36, 0.78) * (like(w) === 4 ? 1 - 0.07 * Math.min(4, a.flow || 0) : 1)
    a.swing = a.span
    a.contact = a.span * CONTACT
    a.cd = Math.max(a.span, a.st.rate)
    a.strikeAim = clamp(a.aim, -0.95, 1.05)
    a.lockDir = a.dir
    a.whooshed = false
  }
  // Basınca vurur. Basılı tutarsan aynı hareket ağır vuruşa döner; gecikme yok.
  melee(a, c, dt) {
    if (c.attackHit && !a.human) a.buffer = 0.18
    a.hold = a.human && c.attack && !a.swing && a.cd <= 0 && !a.block && !(a.dash > 0) ? (a.hold || 0) + dt : 0
    if (a.swing > 0) {
      const p = 1 - a.swing / a.span
      if (!a.powerStrike && p > 0.27 && p < 0.42 && c.attack && !a.judged) {
        a.judged = true
        if (a.energy >= 24) {
          a.energy -= 24
          const heavy = items[a.gear[0]].feel.heavy
          a.powerStrike = true
          a.finisher = false
          a.motion = motionFor(a.gear[0], a.chain - 1, true)
          a.span = heavy
          a.swing = heavy * 0.72
          a.contact = heavy * (CONTACT - 0.28)
          a.cd = Math.max(a.cd, a.swing)
          a.wound = 0.1
          this.mark('flash', a.x - a.dir * 20, a.y - 168 * a.size, 20, 0.14, '#ffd27a')
        }
      }
      return
    }
    if (a.buffer > 0 && a.cd <= 0 && !a.block && !(a.dash > 0) && !(a.throwing > 0)) {
      a.buffer = 0
      a.judged = false
      this.begin(a, false)
    } else if (a.hold > 0.1 && !(a.throwing > 0)) {
      // Düğmeyi bırakmadıysan vurmaya devam eder; nefesi yalnız ilk ağır vuruş harcar.
      a.hold = 0
      a.judged = true
      this.begin(a, false)
    }
  }
  archery(a, c, dt) {
    if (!c.attack) a.needRelease = false
    // Yayda kısa dokunuş da ok atar: gerilme en az yüzde 40'a varınca bırakılır.
    if (a.human && a.buffer > 0 && a.cd <= 0 && !(a.dash > 0) && !a.needRelease) {
      if (!a.draw) a.quick = true
      a.buffer = 0
    }
    if (a.draw >= 0.4) a.quick = false
    const pull = c.attack || a.quick
    if (pull && !a.needRelease && a.cd <= 0 && !(a.dash > 0)) {
      if (!a.draw) this.sfx('draw', a, { len: a.st.draw })
      const was = a.draw
      a.draw = Math.min(1, a.draw + dt / a.st.draw)
      a.held = a.draw >= 1 ? (a.held || 0) + dt : 0
      if (a.draw >= 1 && was < 1) this.sfx('nock', a)
    } else if (a.draw > 0 && !pull) {
      if (a.draw > 0.14) this.loose(a)
      a.draw = 0
      a.held = 0
    }
  }
  muzzle(a, r = a.aim) {
    return [a.x + a.dir * (12 + Math.cos(r) * 46) * 0.9, a.y - 128 * (a.size / 0.79) + Math.sin(r) * 46]
  }
  loose(a) {
    // Uzun süre gergin tutunca kol titrer.
    const tremble = Math.max(0, (a.held || 0) - 1.1) * 0.035
    const r = a.aim + (this.rnd() - 0.5) * Math.min(0.12, tremble)
    const bow = items[a.gear[3]],
      power = a.draw
    const v = a.st.velocity * (0.45 + 0.55 * power),
      n = bow.arrows || 1
    let x, y
    for (let i = 0; i < n; i++) {
      const q = r + (i - (n - 1) / 2) * 0.085
      ;[x, y] = this.muzzle(a, q)
      this.shots.push({
      a, team: a.team, x, y, px: x, py: y, y0: a.y, kind: 'ok', bow: a.gear[3], vx: Math.cos(q) * a.dir * v, vy: Math.sin(q) * v, dot: bow.dot,
      g: ARROW_G * (bow.flat ? 0.3 : 1), power, damage: a.st.bow * (0.35 + 0.65 * power), pierce: bow.pierce || 0, life: 2.6, trail: [], hit: [],
      })
    }
    a.cd = 0.24
    a.loosed = 0.22
    a.vx -= a.dir * 40 * power
    if (a.human) this.shake = Math.max(this.shake, 3 * power)
    this.sfx('release', a, { heavy: power > 0.9 })
    this.burst(x, y, '#fff2d0', 3 + 4 * power, { dir: a.dir, speed: 0.7 })
  }
  toss(a, c) {
    const t = items[a.gear[4]],
      r = a.aim,
      [x, y] = [a.x + 22 * a.dir, a.y - 112]
    a.ammo--
    a.throwing = 0.3
    if (!(a.reload > 0)) a.reload = t.reload
    const v = t.velocity
    this.shots.push({
      a, team: a.team, x, y, px: x, py: y, y0: a.y, kind: 'at', item: a.gear[4], vx: Math.cos(r) * a.dir * v, vy: Math.sin(r) * v - (a.gear[4] === 41 || a.gear[4] === 44 ? 160 : 0),
      dot: t.dot, g: a.gear[4] === 41 || a.gear[4] === 44 ? 1300 : a.gear[4] === 42 ? 0 : 420, damage: a.st.thrown, power: 1, life: a.gear[4] === 42 ? 1.7 : 2, pierce: a.gear[4] === 42 ? 9 : 0, trail: [], hit: [], spin: 0,
    })
    this.sfx('throw', a)
  }
  swapArmor(a) {
    ;[a.gear[1], a.spare] = [a.spare, a.gear[1]]
    const share = a.hp / a.max
    a.st = fighterStats(a.gear, a.up)
    a.max = Math.round(a.st.hp * (1 + 0.6 * a.lonely))
    a.hp = Math.max(1, Math.round(a.max * share))
    a.gearCd = 2.5
    a.cd = Math.max(a.cd, 0.25)
    this.sfx('equip', a)
    this.label(a, items[a.gear[1]].name, '#ffe2a8')
    this.burst(a.x, a.y - 80, '#ffe2a8', 10, { kind: 'mote' })
  }
  resolve(a) {
    if (a.stun > 0 || a.dead) return
    const w = a.gear[0],
      it = items[w],
      f = it.feel,
      heavy = a.powerStrike
    const reach = a.st.reach + (heavy ? 18 : 0) + (a.finisher ? 26 : 0)
    const dive = !a.grounded && a.vy > 330
    const oy = a.y - 88,
      hits = [],
      lineAt = new Map()
    for (const b of this.foes(a)) {
      let dx = (b.x - a.x) * a.lockDir
      if (w === 60 && heavy) dx = Math.abs(dx)
      if (dx < -26 || dx > reach + 16) continue
      const lineY = oy + Math.sin(a.strikeAim) * Math.max(50, dx)
      const pad = (a.motion === 2 ? 16 : heavy ? 74 : 50) + (dive ? 40 : 0)
      if (lineY < b.y - TALL - pad || lineY > b.y + pad) continue
      if (blocked(this.arena, a.x, oy, b.x, clamp(lineY, b.y - TALL + 8, b.y - 12))) continue
      lineAt.set(b, lineY)
      hits.push([b, dx])
    }
    let k = heavy ? 1.65 * (a.gear[2] === 14 ? 1.15 : 1) : 1,
      tag = ''
    if (a.finisher) k *= 1.4
    if (dive) {
      k *= 1.4
      tag = 'DALIŞ '
    }
    if (a.gear[1] === 20 && a.edge > 0) k *= 1.6
    if (w === 65 && a.edge > 0) {
      k *= 1.8
      tag = 'GÖLGE '
    }
    if (a.gear[5] === 52 && a.lion > 0) k *= 1.25
    if (a.gear[1] === 10 && a.riposte > 0) {
      k *= 1.7
      tag = 'KARŞI '
    }
    if (a.gear[1] === 22 && !a.grounded) k *= 1.25
    for (const [b, dx] of hits) {
      const behind = w === 5 && b.dir === a.lockDir
      const near = (like(w) === 3 && dx < 62 ? 0.7 : 1) * (w === 62 && b.stun > 0 ? 1.35 : 1)
      const landed = this.hit(a, b, a.st.damage * k * near * (behind ? 2 : 1), { heavy, kind: it.kind, feel: f, w, tag: behind ? 'ARKADAN ' : tag, at: dive ? null : lineAt.get(b) })
      if (a.gear[1] === 12 || (w === 66 && landed)) b.slow = Math.max(b.slow, 1.2 * b.st.cure)
      if (landed && it.dot && (w !== 64 || heavy)) this.afflict(a, b, it.dot)
    }
    if (hits.length) {
      a.flow = (a.flow || 0) + 1
      a.edge = a.riposte = 0
      if (dive) a.vy = -260
    } else {
      a.flow = 0
      a.cd += f.whiff
    }
    if (heavy && w === 2 && a.grounded) this.quake(a, hits.map(([b]) => b))
  }
  quake(a, done) {
    const x = a.x + 66 * a.lockDir
    this.mark('ring', x, a.y, 190, 0.36, '#e8d3ac')
    for (const dir of [-1, 1]) this.burst(x, a.y - 4, '#c7ab82', 13, { kind: 'dust', dir, speed: 1.8 })
    this.burst(x, a.y - 6, '#8b7863', 10, { kind: 'chip', up: 1.6 })
    if (this.near(a)) this.shake = 15
    this.sfx('slam', a)
    for (const b of this.foes(a))
      if (!done.includes(b) && b.grounded && Math.abs(b.y - a.y) < 30 && Math.abs(b.x - x) < 170)
        this.hit(a, b, a.st.damage * 0.75, { heavy: true, kind: 'ezici', feel: items[2].feel, w: 2, tag: 'SARSINTI ' })
  }
  // Kalkan kendiliğinden korur: yakın silah eldeyken, vurmuyorken, enerjin varken.
  shieldUp(b) {
    return !b.dead && !b.bow && !(b.swing > 0) && !(b.dash > 0) && !(b.stun > 0) && !(b.throwing > 0) && !(b.shieldDown > 0) && b.energy > 5
  }
  // Rakip, hedefini ancak aynı ekrandayken görür. Oyuncu için gerçek kamera alanı sayılır.
  onScreen(a, b) {
    const v = b.human && this.view
    if (v) return a.x > v.x0 + 24 && a.x < v.x1 - 24 && a.y - 60 > v.y0 && a.y - 90 < v.y1
    return Math.abs(a.x - b.x) < 480 && Math.abs(a.y - b.y) < 270
  }
  near(a) {
    const p = this.player
    return !p || Math.hypot(p.x - a.x, p.y - a.y) < 620
  }
  // Bütün hasar buradan geçer. from: okun kendisi ya da vuran kişi.
  hit(a, b, power, { heavy = false, kind, feel, w = -1, tag = '', shot = null, head = false, at = null }) {
    if (b.dead || b.inv > 0 || b.dash > 0 || this.phase === 'end') return false
    const mine = a.human,
      me = b.human,
      it = items[b.gear[1]]
    const toward = shot ? Math.sign(shot.vx) || 1 : Math.sign(b.x - a.x) || a.dir
    let sx = b.x - 40 * toward
    // Kalkan önden gelen her şeyi tutar; tepeden inen ok üstünden geçer.
    const above = shot && Math.abs(shot.vy) > Math.abs(shot.vx) * 0.85 && shot.vy > 0
    // Otomatik kalkan yalnız çizildiği yeri korur: göğüs hizası. Kafa ve bacak açıktır.
    const y0 = shot ? shot.y : at,
      h = y0 == null ? -1 : (b.y - y0) / (b.size / 0.79)
    const back = twoHanded.has(b.gear[0])
    const cover = !b.block && this.shieldUp(b) && !above && (shot ? h > b.st.shield.low && h < b.st.shield.high : h > 28 && h < 130 && !back) && b.dir === (back ? toward : -toward)
    if ((b.block && b.dir === -toward && !above) || cover) {
      if (b.block && b.parry > 0) {
        b.energy = Math.min(b.st.stamina, b.energy + 30)
        b.riposte = 1.6
        if (!shot) {
          a.stun = 0.85
          a.swing = a.contact = 0
          a.vx = -300 * toward
          a.shoved = 0.2
        }
        this.label(b, 'TAM BLOK', '#b1ffff', true)
        if (mine || me) this.hitStop = 0.09
        this.mark('flash', sx, b.y - 98, 62, 0.16, '#dffcff')
        this.burst(sx, b.y - 98, '#fff0c4', 18, { dir: -toward })
        this.sfx('parry', b)
        return false
      }
      b.energy -= (heavy ? 44 : shot ? 13 : 17) * feel.breaks * (cover ? 1.15 : 0.75) * b.st.blockCost
      b.lion = 1.5
      if (b.gear[5] === 54 && !shot) this.afflict(b, a, ['yan', 7, 2])
      b.guarded = 0.7
      b.guardPop = 0.2
      const wood = !!b.st.shield.wood
      if (b.energy > 0) {
        // Teber kalkanın üstünden uzanır.
        if (w === 61 && !b.dead) {
          const slip = Math.round(power * 0.35 * (1 - b.st.guard))
          b.hp -= slip
          b.hurt = 0.12
          a.damage += slip
          b.last = { a, t: this.time, w }
          this.label(b, '−' + slip, '#ffe2b0')
          if (b.hp <= 0) this.kill(b, a, toward * 220)
        }
        b.vx = (toward * (heavy ? 260 : 110)) / b.st.weight
        b.shoved = 0.1
        if (mine || me) this.hitStop = Math.max(this.hitStop, feel.stop * 0.5)
        this.mark('flash', sx, b.y - 93, 26, 0.08, '#fff1cf')
        this.burst(sx, b.y - 93, wood ? '#a07a55' : '#fbf3ba', 8, { kind: wood ? 'chip' : 'spark', dir: -toward })
        this.sfx('block', b, { wood, heavy })
        return false
      }
      b.energy = 0
      b.shieldDown = 2.4
      b.stun = cover ? 0.4 : 0.7
      b.block = false
      this.sfx('break', b, { wood })
      this.label(b, 'KALKAN DÜŞTÜ', '#ffb0a0', true)
      this.burst(sx, b.y - 93, wood ? '#a07a55' : '#aab4c4', 16, { kind: 'chip', dir: toward })
    }
    if (head) power *= 1 + 2.3 * (1 - b.st.head)
    if (kind === 'kesici' && it.cls === 'hafif') power *= 1.15
    if (kind === 'ezici' && it.cls === 'agir') power *= 1.15
    let guard = b.st.guard
    if (kind === 'ezici') guard *= 0.25
    if (kind === 'delici') guard *= 0.67
    power *= 1 - guard
    if (a.rage > 0) power *= 1.4
    power *= 1 + 0.25 * a.lonely
    const loss = Math.max(1, Math.round(power))
    const real = Math.min(b.hp, loss)
    b.hp -= loss
    b.calm = 0
    if (b.gear[1] === 24 && !shot && !a.dead && a.hp > 1) {
      const back = Math.min(a.hp - 1, Math.round(loss * 0.25))
      a.hp -= back
      if (back && (mine || me)) this.label(a, '−' + back, '#ff9ad0')
    }
    b.hurt = 0.2
    a.damage += real
    if (mine) a.focus = b
    b.last = { a, t: this.time, w, shot, head, tag }
    ;(b.helpers ??= new Map()).set(a, this.time)

    const committed = b.swing > 0 && b.powerStrike && b.gear[0] === 6 && !b.bow
    const steady = committed || b.gear[1] === 11
    const kb = clamp(feel.kb * (heavy ? 1.7 : 1), -420, 760) / b.st.weight / (committed ? 3 : 1)
    b.vx = toward * kb + (heavy ? 0 : b.vx * 0.2)
    b.shoved = heavy ? 0.24 : 0.13
    if (heavy && !steady) {
      b.vy = Math.min(b.vy, -300 / Math.sqrt(b.st.weight))
      b.grounded = false
    }
    if (!steady) {
      const t = heavy ? feel.stun : feel.stagger
      // Üst üste sersemletme azalır, köşede kilitlenme olmaz.
      b.stagger = (b.staggerTime > 0 ? b.stagger : 0) + 1
      b.staggerTime = 1.4
      const s = t / (1 + 0.45 * (b.stagger - 1))
      if (s > 0.07) {
        b.stun = Math.max(b.stun, s)
        if (b.contact > 0) b.swing = b.contact = 0
        b.draw = 0
      }
    }
    const x = b.x - 14 * toward,
      y = shot ? shot.y : b.y - (head ? 140 : 84)
    const wood = !!looksWood(b)
    this.mark('flash', x, y, (heavy ? 48 : 28) * (head ? 1.5 : 1), 0.1, head ? '#ffd27a' : '#fff6e2', Math.random() * 3)
    this.burst(x, y, wood ? '#b08a62' : '#ffdc91', heavy ? 13 : 8, { kind: wood ? 'chip' : 'spark', dir: toward })
    this.burst(x, y, '#d9c4a5', heavy ? 6 : 3, { kind: 'dust', dir: toward })
    if (head && mine) this.practiceHeads = (this.practiceHeads || 0) + 1
    if (head) this.burst(x, y, '#ffb13b', 12, { dir: toward, speed: 1.3 })
    if (w === 7) this.burst(x, y, '#b98cff', 7, { kind: 'mote', dir: -toward })
    if (mine || me) {
      const s = head ? 0.1 : heavy ? Math.min(0.14, feel.stop * 1.4) : feel.stop
      this.hitStop = Math.max(this.hitStop, s)
      this.shake = Math.max(this.shake, feel.shake * (heavy ? 1.6 : 1) * (head ? 1.6 : 1))
    }
    if (mine) a.marker = 0.16
    if (mine || me || this.near(b)) this.label(b, (head ? 'KAFA ' : tag) + '−' + loss, me ? '#ff9586' : head || tag ? '#ffdd59' : '#fff', heavy || head || !!tag)
    this.sfx(head ? 'headshot' : shot ? (shot.kind === 'ok' ? 'arrowhit' : 'stab') : 'impact', b, { w: w < 0 ? 0 : like(w), heavy, wood })
    if (b.hp <= 0) this.kill(b, a, toward * (heavy || head ? 420 : 220))
    return true
  }
  kill(b, by, fling = 0, how = b.last) {
    if (b.dead) return
    b.dead = b.human ? 2.6 : 2.4
    b.fling = fling
    b.deaths++
    b.hp = 0
    b.swing = b.contact = b.draw = 0
    b.block = false
    b.rage = b.wind = 0
    const bounty = b.streak
    b.streak = 0
    this.sfx('fall', b, { wood: !!looksWood(b) })
    this.burst(b.x, b.y - 70, '#d8c3a0', 10, { kind: 'dust' })
    let verb = how?.dot ? how.dot : how ? (how.shot ? (how.head ? 'kafa' : how.shot.kind === 'ok' ? 'ok' : 'bıçak') : 'yakin') : 'dusme'
    if (!by || by === b) {
      this.feed.unshift({ who: null, whom: b, verb: 'dusme', t: 5 })
      this.feed.length = Math.min(5, this.feed.length)
      if (b.human) this.say('oldun', { by: null })
      return
    }
    if (inPit(this.arena, b.x, b.y)) verb = 'cukur'
    const team = this.teams[by.team],
      before = this.leader()
    team.score++
    by.kills++
    by.streak++
    by.best = Math.max(by.best, by.streak)
    by.multi = by.multiTime > 0 ? by.multi + 1 : 1
    by.multiTime = 4.5
    if (verb === 'kafa') by.heads++
    let pay = 20 + (verb === 'kafa' ? 10 : 0) + (verb === 'cukur' ? 10 : 0) + Math.min(5, bounty) * 6
    if (by.gear[2] === 15) pay *= 1.5
    if (by.gear[1] === 25) pay *= 1.3
    by.coins += Math.round(pay)
    for (const [h, t] of b.helpers || []) if (h !== by && h.team === by.team && this.time - t < 6) h.coins += 10
    b.helpers = null
    const heal = (by.gear[0] === 7 && !how?.shot ? 0.2 : 0) + (by.gear[1] === 21 ? 0.3 : 0) + 0.25 * by.lonely
    if (heal && !by.dead) {
      by.hp = Math.min(by.max, by.hp + Math.round(by.max * heal))
      this.burst(by.x, by.y - 70, '#8ff0b0', 9, { kind: 'mote' })
    }
    if (by.lines?.kill && this.rnd() < 0.5) this.label(by, by.lines.kill[Math.floor(this.rnd() * by.lines.kill.length)], '#ffe2a0', false, -60)
    this.feed.unshift({ who: by, whom: b, verb, t: 5 })
    this.feed.length = Math.min(5, this.feed.length)
    const revenge = by.revenge === b
    b.revenge = by
    if (revenge) by.revenge = null
    if (b.human) this.say('oldun', { by, verb })
    if (by.human) {
      this.slowmo = Math.max(this.slowmo, 0.12)
      this.say('oldurdun', { whom: b, verb, revenge, multi: by.multi, streak: by.streak, pay: Math.round(pay), bounty })
    } else if (by.streak === 4) this.say('seri', { who: by })
    if (by.multi >= 2 || by.streak >= 4) this.sfx('crowd', null, { vol: Math.min(1, 0.35 + by.multi * 0.18) })
    const now = this.leader()
    if (this.practice) return
    if (team.score >= this.target || this.sudden) return this.finish(team, b)
    if (team.score === this.target - 1) this.say('macsayisi', { team })
    else if (now && now !== before && this.time > 15) this.say('lider', { team: now })
  }
  finish(team, victim) {
    this.phase = 'end'
    this.winner = team
    this.endTime = 0
    this.slowmo = 1.5
    this.victim = victim
    this.say('bitti', { team })
    this.sfx('final')
    this.sfx('crowd', null, { vol: 1 })
  }
  tick(dt, input) {
    if (this.phase === 'intro') {
      const was = Math.ceil(this.count)
      this.count -= dt
      if (Math.ceil(this.count) !== was && this.count > 0) this.sfx('drum', null, { heavy: Math.ceil(this.count) === 1 })
      for (const a of this.fighters) this.pose(a, dt)
      if (this.count <= 0) {
        this.phase = 'play'
        this.say('basla')
        this.sfx('horn')
      }
      return
    }
    if (this.hitStop > 0) {
      this.hitStop -= dt
      return
    }
    if (this.phase === 'play') {
      this.time += dt
      this.runes(dt)
      this.machinery(dt)
      this.burning(dt)
      if (this.time >= this.limit && !this.sudden && !this.practice) {
        const lead = this.leader()
        if (lead) this.finish(lead)
        else {
          this.sudden = true
          this.say('altin')
        }
      }
    } else this.endTime += dt
    this.slowmo = Math.max(0, this.slowmo - dt)
    this.shake = Math.max(0, this.shake - dt * 55)
    for (const a of this.fighters) {
      if (a.dead > 0) {
        a.deadAge = (a.deadAge || 0) + dt
        a.dead -= dt
        a.vx = a.fling
        a.fling *= Math.exp(-3.4 * dt)
        const pit = inPit(this.arena, a.x, a.y)
        if (!pit) step(this.arena, a, a.fling, dt, { grip: 0 })
        if (a.dead <= 0) {
          a.dead = 0
          a.deadAge = 0
          if (this.phase === 'play') this.place(a)
          else a.dead = 0.01
        }
        continue
      }
      for (const k of timers) a[k] = Math.max(0, a[k] - dt)
      if (!a.chainTime) a.chain = 0
      if (!a.multiTime) a.multi = 0
      if (a.reload > 0) {
        a.reload -= dt
        if (a.reload <= 0) {
          a.ammo++
          if (a.ammo < a.st.ammo) a.reload = items[a.gear[4]].reload
        }
      }
      const swinging = a.swing > 0
      if (swinging) {
        a.swing = Math.max(0, a.swing - dt)
        const p = 1 - a.swing / a.span
        if (!a.whooshed && p > 0.34) {
          a.whooshed = true
          a.vx += a.lockDir * (a.powerStrike ? 330 : 140)
          this.sfx('swing', a, { w: like(a.gear[0]), heavy: a.powerStrike })
        }
        if (a.contact > 0) {
          a.contact -= dt
          if (a.contact <= 0) this.resolve(a)
        }
      }
      a.energy = clamp(a.energy + dt * a.st.regen * (a.wind > 0 ? 60 : a.block ? 3 : a.guarded > 0 || a.swing > 0 || a.draw > 0 ? 12 : 30), 0, a.st.stamina)
      const cmd = this.phase === 'end' ? {} : a.human && input ? input(a) : think(this, a, dt)
      this.control(a, cmd, dt)
      if (inPit(this.arena, a.x, a.y) || a.y > 1300) {
        const by = a.last && this.time - a.last.t < 5 ? a.last.a : null
        this.sfx(this.arena.theme === 1 ? 'lava' : 'fall', a)
        this.burst(a.x, 1140, ['#d8c3a0', '#ff7a2a', '#d7f3ff', '#d8c3a0', '#b98cff'][this.arena.theme], 26, { up: 2.4 })
        this.kill(a, by, 0, a.last)
      }
      this.pose(a, dt)
    }
    this.separate()
    this.fly(dt)
    this.effects(dt)
  }
  separate() {
    const f = this.fighters
    for (let i = 0; i < f.length; i++)
      for (let j = i + 1; j < f.length; j++) {
        const a = f[i],
          b = f[j]
        if (a.dead || b.dead || a.dash > 0 || b.dash > 0 || Math.abs(a.y - b.y) > 90) continue
        const d = b.x - a.x,
          gap = a.team === b.team ? 34 : 46
        if (Math.abs(d) < gap) {
          const push = (gap - Math.abs(d)) * 5 * (Math.sign(d) || 1)
          a.vx -= push
          b.vx += push
        }
      }
  }
  pose(a, dt) {
    const k = 1 - Math.exp(-dt * 14),
      run = clamp(Math.abs(a.vx) / a.st.speed, 0, 1.15)
    a.gait += ((a.grounded ? run : 0.25) - a.gait) * k
    a.air += ((a.grounded ? 0 : 1) - a.air) * k
    a.brace += ((a.block ? 1 : a.guardPop > 0 ? 0.6 : 0) - a.brace) * (1 - Math.exp(-dt * 26))
    a.lean += (clamp((a.vx * a.dir) / a.st.speed, -1, 1.2) - a.lean) * k
    a.step += (a.vx * a.dir * dt) / 40
  }
  runes(dt) {
    const r = this.rune
    if (r.kind) {
      const [x, y] = this.arena.rune
      for (const a of this.fighters)
        if (!a.dead && Math.abs(a.x - x) < 44 && a.y > y - 60 && a.y < y + 30) {
          const info = RUNES[r.kind]
          if (r.kind === 'ofke') a.rage = 10
          if (r.kind === 'can') a.hp = a.max
          if (r.kind === 'ruzgar') a.wind = 10
          this.say('run', { who: a, kind: r.kind })
          this.sfx('rune', a)
          this.burst(x, y - 60, info.color, 26, { kind: 'mote' })
          this.mark('ring', x, y, 130, 0.5, info.color)
          r.kind = null
          r.next = 22
          return
        }
    } else if ((r.next -= dt) <= 0) {
      const kinds = Object.keys(RUNES)
      r.kind = kinds[Math.floor(this.rnd() * kinds.length)]
      this.say('runcikti', { kind: r.kind })
      this.sfx('runeup')
    }
  }
  fly(dt) {
    for (const p of this.shots) {
      p.life -= dt
      p.px = p.x
      p.py = p.y
      if (p.item === 42) {
        // Bumerang: yavaşlar, sahibine döner.
        const back = p.life < 1.2
        if (back) {
          const dx = p.a.x - p.x,
            dy = p.a.y - 90 - p.y,
            d = Math.hypot(dx, dy) || 1
          p.vx += ((dx / d) * 1150 - p.vx) * Math.min(1, dt * 6)
          p.vy += ((dy / d) * 1150 - p.vy) * Math.min(1, dt * 6)
          if (!p.turned) {
            p.turned = true
            p.hit = []
          }
          if (d < 50 && !p.a.dead) {
            p.life = 0
            p.a.ammo = Math.min(p.a.st.ammo, p.a.ammo + 1)
            p.a.reload = 0
            continue
          }
        }
      } else p.vy += p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.spin = (p.spin || 0) + dt * 22 * Math.sign(p.vx)
      p.trail.push(p.x, p.y)
      if (p.trail.length > 18) p.trail.splice(0, 2)
      this.pierceTest(p)
      if (p.life <= 0) continue
      if (p.item === 44 && Math.random() < 0.5) this.sparks.push({ kind: 'mote', x: p.x, y: p.y, vx: 0, vy: -30, size: 1.4, l: 0.3, full: 0.3, r: 0, color: '#ff9a3c' })
      const wall = p.item !== 42 && blocked(this.arena, p.px, p.py, p.x, p.y)
      if (wall) {
        // Duvarın yüzeyini bul ki ok havada değil taşta dursun.
        let lo = 0,
          hi = 1
        for (let i = 0; i < 7; i++) {
          const m = (lo + hi) / 2
          if (blocked(this.arena, p.px, p.py, p.px + (p.x - p.px) * m, p.py + (p.y - p.py) * m)) hi = m
          else lo = m
        }
        const x = p.px + (p.x - p.px) * hi,
          y = p.py + (p.y - p.py) * hi
        if (p.item === 44) {
          this.ignite(p, x, y)
          continue
        }
        this.stuck.push({ x, y, r: Math.atan2(p.vy, p.vx), l: 6, item: p.item, bow: p.bow })
        if (this.stuck.length > 26) this.stuck.shift()
        this.burst(x, y, '#cbb490', 5, { kind: 'dust' })
        this.sfx(p.kind === 'ok' ? 'arrowground' : 'clink', p)
        p.life = 0
      }
      if (p.y > 1250 || p.x < -300 || p.x > 3300) p.life = 0
      const me = this.player
      if (me && !p.whizzed && p.team !== me.team && !me.dead && Math.abs(p.x - me.x) < 60 && Math.abs(p.y - me.y + 80) < 170) {
        p.whizzed = true
        this.sfx('whizz', p)
      }
    }
    this.shots = this.shots.filter((p) => p.life > 0)
  }
  ignite(p, x, y) {
    p.life = 0
    let floor = 1e4
    for (const [sx, sy, sw] of [...this.arena.solids, ...this.arena.ledges]) if (sy >= y - 14 && x > sx - 6 && x < sx + sw + 6) floor = Math.min(floor, sy)
    if (floor < y + 260) this.pools.push({ a: p.a, x, y: floor, r: 86, t: 4 })
    this.burst(x, y, '#ff8a2c', 18, { kind: 'mote' })
    this.burst(x, y, '#ffd05a', 10)
    this.mark('ring', x, y, 90, 0.3, '#ffb15c')
    this.sfx('lava', { x, y })
  }
  pierceTest(p) {
    const n = Math.max(1, Math.ceil(Math.hypot(p.x - p.px, p.y - p.py) / 14))
    for (let i = 1; i <= n; i++) {
      const x = p.px + ((p.x - p.px) * i) / n,
        y = p.py + ((p.y - p.py) * i) / n
      for (const b of this.fighters) {
        if (b.team === p.team || b.dead || b.inv > 0 || b.dash > 0 || p.hit.includes(b)) continue
        const s = b.size / 0.79,
          h = (b.y - y) / s
        if (h < 0 || h > 158) continue
        const head = h > 122
        if (Math.abs(x - b.x - (head ? 4 * b.dir : 0)) > (head ? 19 : 24) * s) continue
        p.hit.push(b)
        // Yukarıdan atılan ok daha sert iner.
        const high = 1 + clamp((b.y - p.y0) / 1000, 0, 0.3)
        const axe = p.item === 41
        const at = { ...p, x, y }
        const done = this.hit(p.a, b, p.damage * high * (p.turned ? 0.8 : 1), {
          heavy: axe, kind: p.item ? items[p.item].kind : 'delici', shot: at, head: head && p.kind === 'ok' && p.power > 0.5,
          feel: axe ? { stop: 0.07, kb: 260, stagger: 0.3, stun: 0.5, breaks: 1, shake: 6 } : { stop: 0.035, kb: 150, stagger: 0.14, stun: 0.25, breaks: 0.8, shake: 4 },
        })
        if (done && p.dot) this.afflict(p.a, b, p.dot)
        if (p.item === 44) return this.ignite(p, x, b.y - 4)
        if (done && p.kind === 'ok' && !b.dead) (b.arrows ??= []).push({ h: h - 4, r: Math.atan2(p.vy, Math.abs(p.vx)), side: Math.sign(p.vx) * b.dir, l: 4 })
        if (done && p.pierce-- > 0) {
          if (p.kind === 'ok') p.damage *= 0.8
          continue
        }
        if (p.item !== 42) p.life = 0
        return
      }
    }
  }
  effects(dt) {
    this.sparks = this.sparks.filter((p) => {
      if (p.kind !== 'ring' && p.kind !== 'flash') {
        const soft = p.kind === 'dust' || p.kind === 'mote'
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.r += (p.spin || 0) * dt
        if (soft) p.vx *= Math.exp(-3 * dt)
        p.vy += (p.kind === 'mote' ? -120 : p.kind === 'dust' ? 50 : 900) * dt
      }
      return (p.l -= dt) > 0
    })
    this.labels = this.labels.filter((p) => ((p.y -= 52 * dt), (p.l -= dt) > 0))
    this.stuck = this.stuck.filter((p) => (p.l -= dt) > 0)
    this.feed = this.feed.filter((p) => (p.t -= dt) > 0)
    for (const a of this.fighters) if (a.arrows) a.arrows = a.dead && a.dead < 0.4 ? null : a.arrows.filter((p) => (p.l -= dt) > 0)
  }
}
// Bir basışın kaç saniye akılda kalacağı.
const KEEP = { dash: 0.35, swap: 0.6, toss: 0.6, armor: 0.6, jump: 0.3 }
const timers = ['cd', 'gearCd', 'swapCd', 'throwing', 'slow', 'drop', 'parry', 'inv', 'dash', 'dashCd', 'hurt', 'landing', 'stun', 'edge', 'riposte', 'buffer', 'shoved', 'grace', 'jumpBuf', 'chainTime', 'multiTime', 'staggerTime', 'rage', 'wind', 'marker', 'loosed', 'wound', 'shieldDown', 'guarded', 'guardPop', 'lion']
const looksWood = (a) => items[a.gear[1]].cls === 'hafif' || a.gear[1] === 12
export { boost }
