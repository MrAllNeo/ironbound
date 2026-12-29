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
// Real-time impacts with independently pitched steel resonances and a filtered transient.
export function fx(kind) {
  if (!ac || !opts.fx) return
  let t = ac.currentTime,
    rand = 0.94 + Math.random() * 0.12
  const hit = (hz, end, dur, vol, noise = false, delay = 0) => {
    const n = t + delay,
      g = ac.createGain(),
      osc = noise ? ac.createBufferSource() : ac.createOscillator()
    if (noise) {
      osc.buffer = buffer
      const f = ac.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 0.7
      osc.connect(f)
      f.connect(g)
      hz *= rand
      f.frequency.setValueAtTime(hz, n)
      f.frequency.exponentialRampToValueAtTime(end, n + dur)
    } else {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz * rand, n)
      osc.frequency.exponentialRampToValueAtTime(end * rand, n + dur)
      osc.connect(g)
    }
    g.gain.setValueAtTime(0.00001, n)
    g.gain.exponentialRampToValueAtTime(vol * opts.fx, n + 0.006)
    g.gain.exponentialRampToValueAtTime(0.00001, n + dur)
    g.connect(ac.destination)
    osc.start(n)
    osc.stop(n + dur + 0.01)
  }
  if (kind === 'clank' || kind === 'parry') {
    hit(5000, 2200, 0.2, 0.68, true)
    ;[738, 1431, 1937, 3117].forEach((f, i) =>
      hit(f, f * 0.97, kind === 'parry' ? 1.4 : 0.6, 0.13 / (i + 1))
    )
    return
  }
  if (kind === 'slash' || kind === 'dash')
    return hit(kind === 'slash' ? 3400 : 1300, 230, 0.3, 0.36, true)
  if (kind === 'arrow') {
    hit(2200, 330, 0.21, 0.33, true)
    hit(330, 94, 0.25, 0.21)
    return
  }
  if (kind === 'hurt' || kind === 'boom') {
    hit(149, 32, 0.45, 0.56)
    hit(2000, 130, 0.28, 0.71, true)
    hit(900, 450, 0.24, 0.09)
    return
  }
  if (kind === 'win') {
    ;[560, 1120, 1673].forEach((f, i) => hit(f, f, 0.76, 0.13, false, i * 0.08))
    return
  }
  hit(950, 740, 0.09, 0.065)
  hit(1200, 410, 0.085, 0.15, true)
}
