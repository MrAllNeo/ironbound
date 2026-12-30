let ac,
  source,
  buffer,
  opts,
  cur = -1,
  music,
  unlocked = false
export function setup(o) {
  opts = o
  music = new Audio()
  music.loop = true
  music.preload = 'none'
  levels()
}
export function levels(paused = false) {
  music.volume = opts.music * (paused ? 0.34 : 1)
}
export function play(i) {
  if (i !== cur) {
    cur = i
    music.src = ASSETS.music[i]
  }
  if (unlocked && music.paused && !document.hidden) music.play().catch(() => {})
}
export function unlock() {
  unlocked = true
  try {
    if (!ac) {
      ac = new AudioContext()
      buffer = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate)
      const channel = buffer.getChannelData(0)
      for (let i = 0; i < channel.length; i++) channel[i] = 2 * Math.random() - 1
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {})
  } catch {}
  if (cur >= 0) play(cur)
}
globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.hidden) music?.pause()
  else if (cur >= 0) play(cur)
})
// All effects are synthesized: filtered noise for air and friction, detuned
// partials for steel, short pitch drops for body and wood.
let bus, room
function mixer() {
  if (bus) return
  // Soft limiter: quiet sounds pass unchanged, pile-ups of hits round off instead of cracking.
  const drive = ac.createGain(),
    soft = ac.createWaveShaper(),
    curve = new Float32Array(1025)
  for (let i = 0; i < 1025; i++) curve[i] = Math.tanh(((i - 512) / 512) * 2.4) * 0.86
  soft.curve = curve
  drive.gain.value = 0.85
  drive.connect(soft)
  soft.connect(ac.destination)
  bus = drive
  // A small stone hall. Generated decay, no recording needed.
  const len = Math.floor(ac.sampleRate * 0.7),
    tail = ac.createBuffer(2, len, ac.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = tail.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2
  }
  room = ac.createConvolver()
  room.buffer = tail
  const wet = ac.createGain()
  wet.gain.value = 0.16
  room.connect(wet)
  wet.connect(bus)
}
const steel = [1, 1.94, 2.63, 4.22, 5.4]
// Per weapon: whoosh start/peak Hz, length, weight of the body thump, pitch of the ring.
const voice = {
  0: { air: [900, 3300], len: 0.2, body: 0.42, ring: 1180 },
  1: { air: [420, 1500], len: 0.27, body: 0.72, ring: 520 },
  2: { air: [240, 900], len: 0.33, body: 1, ring: 260 },
  3: { air: [1500, 4200], len: 0.15, body: 0.36, ring: 1500 },
  4: { air: [1300, 4700], len: 0.16, body: 0.3, ring: 1650 },
  5: { air: [2400, 6200], len: 0.1, body: 0.2, ring: 2300 },
  6: { air: [350, 1750], len: 0.34, body: 0.85, ring: 640 },
  7: { air: [500, 2600], len: 0.3, body: 0.55, ring: 820 },
}
const lastPlayed = {}
export function fx(kind, { pan = 0, vol = 1, w = 0, heavy = false, wood = false, len = 0.5 } = {}) {
  if (!ac || !opts.fx) return
  const now = ac.currentTime
  if (now - (lastPlayed[kind] ?? -1) < 0.028) return
  lastPlayed[kind] = now
  mixer()
  const out = ac.createGain()
  out.gain.value = vol * opts.fx
  if (ac.createStereoPanner) {
    const side = ac.createStereoPanner()
    side.pan.value = pan
    out.connect(side)
    side.connect(bus)
    side.connect(room)
  } else {
    out.connect(bus)
    out.connect(room)
  }
  const drift = 0.95 + Math.random() * 0.1
  const shape = (g, n, vol, attack, dur) => {
    g.gain.setValueAtTime(0.00001, n)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), n + attack)
    g.gain.exponentialRampToValueAtTime(0.00001, n + attack + dur)
  }
  const noise = (hz, vol, dur, { to = hz, q = 0.8, at = 0, attack = 0.003, type = 'bandpass' } = {}) => {
    const n = now + at,
      src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain()
    src.buffer = buffer
    src.loop = true
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(hz * drift, n)
    f.frequency.exponentialRampToValueAtTime(to * drift, n + attack + dur)
    shape(g, n, vol, attack, dur)
    src.connect(f)
    f.connect(g)
    g.connect(out)
    src.start(n, Math.random() * 0.4)
    src.stop(n + attack + dur + 0.02)
  }
  const tone = (hz, vol, dur, { to = hz, at = 0, attack = 0.003, type = 'sine' } = {}) => {
    const n = now + at,
      osc = ac.createOscillator(),
      g = ac.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(hz * drift, n)
    osc.frequency.exponentialRampToValueAtTime(to * drift, n + attack + dur)
    shape(g, n, vol, attack, dur)
    osc.connect(g)
    g.connect(out)
    osc.start(n)
    osc.stop(n + attack + dur + 0.02)
  }
  const ring = (hz, vol, dur, at = 0) =>
    steel.forEach((m, i) => tone(hz * m * (1 + (i % 2) * 0.006), vol / (i + 1), dur / (1 + i * 0.35), { at }))
  const plank = (vol, at = 0) => {
    tone(210, vol, 0.09, { to: 120, type: 'triangle', at })
    tone(430, vol * 0.4, 0.05, { to: 300, type: 'triangle', at })
    noise(900, vol * 0.7, 0.05, { q: 1.4, at })
  }
  const v = voice[w] || voice[0]
  const effects = {
    // Kafa vuruşu: çatırtı, tok darbe ve ardından tek temiz çınlama.
    headshot() {
      noise(4200, 0.9, 0.05, { to: 1200 })
      tone(150, 0.95, 0.2, { to: 44 })
      ring(1760, 0.15, 0.7, 0.02)
      tone(2637, 0.1, 0.4, { at: 0.03 })
    },
    whizz: () => noise(1700, 0.5, 0.1, { to: 4600, q: 3, attack: 0.05 }),
    pad() {
      noise(300, 0.8, 0.4, { to: 2600, q: 0.7, attack: 0.03 })
      tone(120, 0.4, 0.25, { to: 420 })
    },
    lava() {
      noise(900, 0.8, 0.7, { to: 200, type: 'lowpass' })
      for (let i = 0; i < 5; i++) tone(90 + Math.random() * 120, 0.24, 0.1, { to: 300, at: i * 0.07 })
    },
    spawn() {
      tone(330, 0.13, 0.3, { to: 660, attack: 0.05 })
      tone(495, 0.09, 0.3, { to: 990, attack: 0.05, at: 0.06 })
    },
    drum() {
      tone(heavy ? 98 : 78, 1, 0.3, { to: 36 })
      noise(240, 0.5, 0.12, { to: 90, type: 'lowpass' })
    },
    horn() {
      for (const [hz, v] of [[147, 0.26], [220, 0.2], [294, 0.16], [441, 0.07]]) tone(hz, v, 0.75, { type: 'sawtooth', attack: 0.07 })
      noise(500, 0.12, 0.6, { to: 900, attack: 0.1 })
      tone(70, 0.8, 0.4, { to: 34 })
    },
    // Tribün: çok sayıda sesin toplamı gibi duran, yavaş kabaran gürültü.
    crowd() {
      for (const [hz, v, at] of [[480, 1.3, 0], [760, 1.1, 0.06], [1150, 0.8, 0.12], [1700, 0.4, 0.18]]) noise(hz, v, 1.2, { to: hz * 0.82, q: 2.2, attack: 0.28, at })
    },
    rune() {
      ;[523, 659, 784, 1047, 1319].forEach((hz, i) => tone(hz, 0.13, 0.5, { at: i * 0.05 }))
      ring(1568, 0.05, 1, 0.2)
    },
    runeup() {
      tone(262, 0.16, 1, { to: 392, attack: 0.3 })
      tone(393, 0.12, 1, { to: 588, attack: 0.3, at: 0.1 })
    },
    final() {
      tone(110, 1, 1.2, { to: 26 })
      ring(330, 0.2, 1.8)
      ring(494, 0.13, 1.8, 0.08)
      noise(2000, 0.5, 0.7, { to: 120 })
    },
    kill() {
      tone(196, 0.3, 0.12, { type: 'triangle' })
      tone(294, 0.26, 0.3, { type: 'triangle', at: 0.07 })
    },
    beat() {
      tone(62, 0.5, 0.1, { to: 42 })
      tone(56, 0.38, 0.12, { to: 38, at: 0.17 })
    },
    // Blade through air. The filter opens towards contact, then closes.
    swing() {
      const [low, high] = v.air,
        len = v.len * (heavy ? 1.35 : 1)
      noise(low, 0.5, len * 0.5, { to: high, q: 1.5, attack: len * 0.5 })
      noise(high, 0.26, len * 0.5, { to: low, q: 1, at: len * 0.5, attack: 0.01 })
      if (w === 0 || w === 4 || w === 6) ring(v.ring * 1.6, 0.012, 0.22, len * 0.2)
      if (heavy) tone(120, 0.2, len, { to: 62, attack: len * 0.4 })
    },
    impact() {
      const k = heavy ? 1.3 : 1
      noise(5200, 0.5 * k, 0.03, { to: 1800, q: 0.6 })
      tone(150 - v.body * 55, 0.75 * v.body * k, 0.12 + v.body * 0.12, { to: 42 })
      noise(700 - v.body * 260, 0.6 * (0.5 + v.body), 0.1, { to: 160, q: 0.7 })
      if (wood) {
        noise(1700, 0.3, 0.07, { to: 500, q: 0.9 })
        tone(260, 0.16, 0.06, { to: 140, type: 'triangle' })
      } else ring(v.ring, 0.13 * k, heavy ? 0.42 : 0.24)
      if (w === 7) tone(690, 0.05, 0.4, { to: 330, attack: 0.03 })
    },
    block() {
      if (wood) {
        plank(0.6)
        if (heavy) plank(0.45, 0.045)
        ring(690, 0.03, 0.16)
      } else {
        noise(5600, 0.5, 0.04, { to: 2600 })
        ring(heavy ? 520 : 760, 0.17, heavy ? 0.7 : 0.45)
        tone(135, 0.35, 0.12, { to: 60 })
      }
    },
    parry() {
      noise(7000, 0.55, 0.035, { to: 3500 })
      ring(1046, 0.17, 1.2)
      ring(1568, 0.08, 1.4, 0.02)
      tone(110, 0.4, 0.16, { to: 50 })
    },
    break() {
      plank(0.7)
      if (wood) for (const at of [0.04, 0.09, 0.15]) plank(0.3, at)
      else {
        ring(410, 0.2, 0.6)
        ring(610, 0.1, 0.5, 0.07)
      }
      noise(1200, 0.5, 0.25, { to: 240 })
    },
    // Yay gıcırtısı gerilme süresi kadar sürer, sonuna doğru sıklaşır ve tizleşir.
    draw() {
      const n = Math.round(6 + len * 9)
      for (let i = 0; i < n; i++) {
        const k = i / n
        noise(430 + k * 900, 0.3 + k * 0.2, 0.03, { q: 6, at: len * Math.sqrt(k) })
      }
      tone(118, 0.13, len, { to: 226, type: 'sawtooth', attack: len * 0.6 })
    },
    nock() {
      tone(1320, 0.09, 0.05, { to: 1500, type: 'triangle' })
      noise(2600, 0.2, 0.02)
    },
    release() {
      tone(196, 0.42, 0.16, { to: 130, type: 'triangle' })
      tone(392, 0.16, 0.1, { to: 250, type: 'triangle' })
      noise(3600, 0.34, 0.16, { to: 900, q: 1.1 })
      noise(1500, 0.3, 0.02)
    },
    arrowhit() {
      noise(2600, 0.5, 0.035, { to: 900 })
      tone(180, 0.55, 0.09, { to: 70 })
      if (!wood) ring(1500, 0.06, 0.2)
      tone(320, 0.1, 0.14, { to: 290, type: 'triangle', at: 0.015 })
    },
    arrowground() {
      noise(900, 0.24, 0.05, { to: 300 })
      tone(240, 0.12, 0.12, { to: 210, type: 'triangle' })
    },
    // Three passes of a spinning dagger.
    throw() {
      for (let i = 0; i < 3; i++)
        noise(2600 + i * 500, 0.55 - i * 0.1, 0.035, { to: 5200, q: 2.2, at: i * 0.07, attack: 0.018 })
      ring(2500, 0.018, 0.18)
    },
    stab() {
      noise(6200, 0.42, 0.025, { to: 2500 })
      noise(520, 0.5, 0.06, { to: 190 })
      tone(170, 0.4, 0.08, { to: 65 })
      ring(2350, 0.045, 0.2)
    },
    clink() {
      ring(2100, 0.07, 0.22)
      noise(5000, 0.2, 0.02)
    },
    slam() {
      tone(86, 1, 0.5, { to: 27 })
      noise(300, 0.9, 0.34, { to: 70, type: 'lowpass' })
      for (let i = 0; i < 6; i++) noise(700 + Math.random() * 1400, 0.12, 0.03, { at: 0.08 + i * 0.05, q: 2 })
    },
    dash: () => noise(500, 0.34, 0.13, { to: 1500, q: 0.9, attack: 0.05 }),
    jump: () => noise(420, 0.22, 0.1, { to: 980, attack: 0.03 }),
    land() {
      tone(105, 0.3, 0.09, { to: 50 })
      noise(420, 0.24, 0.07, { to: 150 })
    },
    fall() {
      tone(92, 0.5, 0.18, { to: 38, at: 0.17 })
      noise(380, 0.4, 0.14, { to: 120, at: 0.17 })
      if (!wood) ring(460, 0.035, 0.25, 0.18)
    },
    equip() {
      noise(2400, 0.22, 0.06, { to: 4200, q: 1.6, attack: 0.03 })
      ring(930, 0.06, 0.28, 0.06)
    },
    boom() {
      tone(140, 0.7, 0.6, { to: 30 })
      noise(1400, 0.6, 0.4, { to: 110 })
    },
    banner() {
      noise(600, 0.24, 0.24, { to: 1500, attack: 0.08 })
      tone(392, 0.14, 0.5)
      tone(587, 0.12, 0.6, { at: 0.12 })
    },
    loot() {
      ;[392, 587, 784, 1175].forEach((hz, i) => tone(hz, 0.15, 0.7, { at: i * 0.1 }))
      ring(1400, 0.04, 0.9, 0.36)
    },
    win: () => [523, 784, 1046].forEach((hz, i) => tone(hz, 0.15, 0.8, { at: i * 0.09 })),
    ui() {
      tone(950, 0.05, 0.08, { to: 740 })
      noise(1200, 0.12, 0.07, { to: 410 })
    },
  }
  ;(effects[kind] || effects.ui)()
}
