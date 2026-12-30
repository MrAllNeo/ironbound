import { icon, crest } from './icons.js'
import * as sound from './sound.js'
import { images, rig, itemArt, warrior, portrait } from './art.js'
import { items, twoHanded, catalog, starters, bySlot, slots, kinds, classes, fighterStats, upCost, MAXUP, clamp, boost } from './items.js'
import { arenas } from './arenas.js'
import { Match, COLORS, TEAMS, RUNES } from './game.js'
import { cup, openTier, roster, prize, rivalLine, trophyOf, practice, mateSkill } from './cup.js'
import { champions, mates, orders } from './story.js'
import { solve, target as autoTarget } from './assist.js'
import { size, width, paint, prepare, toWorld, announce, clearBanners } from './render.js'
import { plan } from './scene.js'
const APP = navigator.userAgent.includes('KulArenasiApp')
const $ = (id) => document.getElementById(id)
const ui = $('ui'),
  root = $('root'),
  KEY = 'kul-arenasi.v1'
const S = {
  coins: 0, won: 0, face: 0, gear: [0, 8, 13, 17, 40, 50], spare: 9, owned: starters.slice(), up: {}, music: 0.45, fx: 0.8, shake: true, level: 1,
  free: { arena: 0, format: [1, 1, 1], target: 10, tier: 2 }, records: {}, stats: { kills: 0, heads: 0, wins: 0, games: 0 }, taught: 0,
  party: ['mira', 'toran'], friends: ['mira', 'toran'], bond: {}, kits: {}, rival: [], pad: 1.85, padAlpha: 0.6,
}
try {
  Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}'))
} catch {}
// 1.1 ve öncesinden gelen kayıtlar: kalkan yuvası ve geçilmiş şampiyonların ganimeti eklenir.
if (S.gear.length < 6) S.gear.push(50)
if (!S.owned.includes(50)) S.owned.push(50)
for (let a = 0; a < Math.floor(S.won / 4); a++) if (!S.owned.includes(trophyOf(a))) S.owned.push(trophyOf(a))
const LAST = cup.length - 1
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(S))
  } catch {}
}
let scene = 'title',
  match,
  game,
  tab = 0,
  chosen = S.gear[0],
  act = Math.floor(Math.min(LAST, S.won) / 4),
  selected = Math.min(LAST, S.won),
  unit = null, // cephanelikte giydirilen: boşsa sen, doluysa yoldaş
  scale = 1,
  rot = false,
  back = 'title',
  mobile = matchMedia('(pointer: coarse)').matches,
  toastTimer,
  after = null
const btn = (id, txt, ic = '', cl = '', dis = false) => `<button data-go="${id}" class="${cl}" ${dis ? 'disabled' : ''}>${icon(ic)}<span>${txt}</span></button>`
const sq = (id, ic, label) => `<button class="square" data-go="${id}" aria-label="${label}" title="${label}">${icon(ic)}</button>`
const top = (title, sub = '') => `<header class="top">${sq('back', 'back', 'Geri')}<div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><div class="purse">${icon('coin')}<b>${S.coins}</b></div>${sq('settings', 'settings', 'Ayarlar')}</header>`
const esc = (s) => String(s)
function toast(msg) {
  $('note').textContent = msg
  $('note').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('note').classList.remove('show'), 2200)
}
function resize() {
  rot = innerWidth < innerHeight * 0.9
  const iw = rot ? innerHeight : innerWidth,
    ih = rot ? innerWidth : innerHeight
  scale = Math.min(iw / 1280, ih / 720)
  const W = clamp(Math.round(iw / scale), 1280, 1760)
  root.style.width = W + 'px'
  root.style.transform = `translate(-50%,-50%) rotate(${rot ? 90 : 0}deg) scale(${scale})`
  size(W, clamp(scale * Math.min(devicePixelRatio || 1, 2), 0.9, mobile ? 1.35 : 1.6))
}
addEventListener('resize', resize)
function show(name, html) {
  scene = name
  root.dataset.scene = name
  ui.innerHTML = html
  thumbs()
}
function thumbs() {
  for (const el of ui.querySelectorAll('canvas[data-item]')) itemArt(el.getContext('2d'), +el.dataset.item, el.width / 2, el.height / 2, el.width / 96)
  for (const el of ui.querySelectorAll('canvas[data-face]')) face(el)
  for (const el of ui.querySelectorAll('canvas[data-arena]')) arenaCard(el)
  for (const el of ui.querySelectorAll('canvas[data-hero]')) hero(el)
}
const ready = (im, f) => (im.complete && im.naturalWidth ? f() : im.addEventListener('load', f, { once: true }))
function face(el) {
  ready(rig, () => portrait(el.getContext('2d'), +el.dataset.face, el.width / 2, el.height / 2, el.width / 2 - 2))
}
function arenaCard(el) {
  const a = arenas[+el.dataset.arena],
    c = el.getContext('2d'),
    im = images[a.theme + 1]
  ready(im, () => {
    const h = (el.width * 887) / 1576
    c.drawImage(im, 0, (el.height - h) / 2, el.width, h)
    if (el.dataset.plan) {
      c.fillStyle = 'rgba(8,8,16,.34)'
      c.fillRect(0, 0, el.width, el.height)
      plan(c, a, 8, 8, el.width - 16, el.height - 16, 'rgba(28,24,34,.88)', 'rgba(255,240,214,.92)')
      const [x, y] = a.rune
      c.fillStyle = '#ffb24a'
      c.beginPath()
      c.arc(8 + (x / 3000) * (el.width - 16), 2 + (y / 1190) * (el.height - 16), 5, 0, 7)
      c.fill()
    }
  })
}
const still = (gear, faceId, more) => ({ x: 0, y: 0, dir: 1, gear, face: faceId, helmet: true, size: 1, swing: 0, span: 1, gait: 0, air: 0, step: 0, lean: 0, brace: 0, stun: 0, cd: 0, cloth: COLORS[0], ...more })
function hero(el) {
  const c = el.getContext('2d')
  const draw = (t) => {
    if (!el.isConnected) return
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, el.width, el.height)
    const outfit = gearOf(unit).slice(),
      it = scene === 'gear' ? items[chosen] : null
    if (it) outfit[it.slot] = chosen
    const bow = it?.slot === 3
    warrior(c, still(outfit, unit ? friend(unit).face : S.face, { x: el.width * 0.44, y: el.height - 26, pose: true, bow, aim: -0.08 }), t / 1000, el.height / 236)
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}
// ---------- Menüler
function title() {
  sound.play(0)
  const next = cup[Math.min(LAST, S.won)]
  show('title', `<section class="hero"><canvas data-hero width="620" height="640"></canvas></section>
  <section class="home">${crest}<h1>KÜL ARENASI</h1><p class="lead">Hedefe ilk ulaşan ayakta kalır.</p>
  ${btn('cup', S.won > LAST ? 'Turnuva' : S.won ? 'Turnuva · Maç ' + (S.won + 1) : 'Turnuvaya Başla', 'crossed', 'main')}
  <p class="next">${S.won > LAST ? 'Şampiyonsun. Maçları tekrar oynayabilirsin.' : `Sıradaki: ${next.name}, ${next.format.join('v')}`}</p>
  ${btn('free', 'Serbest Maç', 'flame')}${btn('gear', 'Cephanelik', 'helm')}${btn('team', 'Yoldaşlar', 'team')}<div class="pair">${btn('train', 'Alıştırma', 'bow')}${btn('help', 'Yardım', 'book')}</div></section>
  <div class="corner"><div class="purse">${icon('coin')}<b>${S.coins}</b></div>${sq('settings', 'settings', 'Ayarlar')}${APP ? '' : sq('full', 'full', 'Tam ekran')}</div>
  <div class="faces">${[0, 1, 2, 3, 4, 5].map((f) => `<button data-go="face${f}" class="${f === S.face ? 'on' : ''}" aria-label="Yüz ${f + 1}"><canvas data-face="${f}" width="92" height="92"></canvas></button>`).join('')}</div>`)
}
const dots = (format) => `<span class="teams">${format.map((n, i) => `<i style="--c:${COLORS[i]}">${'<b></b>'.repeat(n)}</i>`).join('<em>v</em>')}</span>`
function cupView() {
  const g = cup[selected],
    a = arenas[g.arena],
    locked = selected > S.won
  show('cup', top('Turnuva', `${S.won} / ${cup.length} maç kazanıldı`) + `<nav class="acts">${cup.filter((x) => x.n % 4 === 0).map((x) => `<button data-go="act${x.act}" class="${x.act === act ? 'on' : ''}" ${x.n > S.won ? 'disabled' : ''}>${x.n > S.won ? icon('lock') : ''}${arenas[x.arena].name}</button>`).join('')}</nav>
  <div class="ladder">${cup.slice(act * 4, act * 4 + 4).map((x) => `<button data-go="pick${x.n}" class="rung ${x.n === selected ? 'on' : ''} ${x.champion ? 'boss' : ''}" ${x.n > S.won ? 'disabled' : ''}><span class="no">${x.n < S.won ? icon('check') : x.n > S.won ? icon('lock') : x.n + 1}</span><span class="what"><b>${x.name}</b>${dots(x.format)}</span><span class="goal">${x.target}<small>hedef</small></span></button>`).join('')}</div>
  <aside class="brief"><canvas data-arena="${g.arena}" data-plan="1" width="560" height="236"></canvas><h3>${g.name}</h3><p>${g.champion ? g.champion.bio : g.rival ? 'Karan da bu maçta. ' + a.about : a.about}</p>
  <ul><li>${dots(g.format)}<span>${g.format.join(' v ')}</span></li><li>${icon('crossed')}<span>${g.target} öldürmeye ilk ulaşan kazanır</span></li>${g.format[0] < Math.max(...g.format) ? `<li>${icon('shield')}<span>Tek kaldığın için daha dayanıklısın</span></li>` : ''}<li>${icon('coin')}<span>Galibiyet: ${prize(g, selected === S.won)} altın</span></li>${g.champion && !S.owned.includes(trophyOf(g.act)) ? `<li>${icon('gem')}<span>Yenersen eşyası senin: ${items[trophyOf(g.act)].name}</span></li>` : ''}</ul>
  <div class="row">${btn('gear', 'Cephanelik', 'helm')}${btn('fight', 'Savaş', 'crossed', 'main', locked)}</div></aside>`)
}
const presets = [[1, 1], [1, 1, 1], [1, 1, 1, 1], [2, 2], [1, 2, 2], [2, 2, 2], [1, 2, 2, 1], [3, 3]]
function freeView() {
  const f = S.free,
    total = f.format.reduce((a, b) => a + b, 0),
    same = (p) => p.join() === f.format.join()
  show('free', top('Serbest Maç', 'Takımları kendin kur') + `<div class="cards">${arenas.map((a, i) => `<button data-go="arena${i}" class="${i === f.arena ? 'on' : ''}"><canvas data-arena="${i}" data-plan="1" width="400" height="170"></canvas><b>${a.name}</b></button>`).join('')}</div>
  <div class="build"><section><h3>Format</h3><div class="chips">${presets.map((p, i) => `<button data-go="preset${i}" class="${same(p) ? 'on' : ''}">${p.join('v')}</button>`).join('')}</div>
  <div class="counts">${[0, 1, 2, 3].map((i) => `<div style="--c:${COLORS[i]}"><span>${i ? TEAMS[i] : 'Sen'}</span><button data-go="less${i}" ${(f.format[i] || 0) <= (i < 2 ? 1 : 0) || (i >= 2 && f.format.length > i + 1 && f.format[i] === 1) ? 'disabled' : ''} aria-label="Azalt">−</button><b>${f.format[i] || 0}</b><button data-go="more${i}" ${(f.format[i] || 0) >= 3 || total >= 6 || i > f.format.length ? 'disabled' : ''} aria-label="Artır">+</button></div>`).join('')}</div></section>
  <section><h3>Hedef öldürme</h3><div class="chips">${[5, 10, 15, 20, 30].map((n) => `<button data-go="target${n}" class="${n === f.target ? 'on' : ''}">${n}</button>`).join('')}</div>
  <h3>Rakip kalitesi</h3><div class="chips">${['Çaylak', 'Savaşçı', 'Usta', 'Efsane'].map((n, i) => `<button data-go="tier${i + 1}" class="${i + 1 === f.tier ? 'on' : ''}">${n}</button>`).join('')}</div></section></div>
  <div class="foot">${btn('gear', 'Cephanelik', 'helm')}${btn('fight', `${f.format.join('v')} Başlat`, 'crossed', 'main')}</div>`)
}
const friend = (id) => mates.find((m) => m.id === id)
const gearOf = (id) => (id ? S.kits[id] || friend(id).gear : S.gear)
// Yoldaşın kendi getirdiği parçalar yalnız onundur.
const usable = (i) => S.owned.includes(i) || (unit && friend(unit).gear.includes(i))
function bars(id) {
  const it = items[id],
    now = gearOf(unit).slice(),
    next = now.slice()
  next[it.slot] = id
  const a = fighterStats(now, S.up),
    b = fighterStats(next, S.up),
    curr = items[now[it.slot]]
  const k = boost(S.up[id]),
    kc = boost(S.up[now[it.slot]])
  const row = (name, v, old, max, fmt = (x) => Math.round(x), less = false) => {
    const d = v - old,
      good = less ? d < 0 : d > 0
    return `<div class="stat"><span>${name}</span><div class="track"><i style="width:${clamp((v / max) * 100, 2, 100)}%"></i><u style="left:${clamp((old / max) * 100, 0, 100)}%"></u></div><b>${fmt(v)}</b><em class="${Math.abs(d) < 0.001 ? '' : good ? 'up' : 'down'}">${Math.abs(d) < 0.001 ? '' : d > 0 ? '▲' : '▼'}</em></div>`
  }
  const sec = (x) => x.toFixed(2) + ' sn'
  if (it.slot === 0) return row('Hasar', it.damage * k, curr.damage * kc, 55) + row('Saniyede vuruş', 1 / (it.rate + 0.16), 1 / (curr.rate + 0.16), 2.8, (x) => x.toFixed(1)) + row('Menzil', it.reach, curr.reach, 170) + row('Savurma', Math.abs(it.feel.kb), Math.abs(curr.feel.kb), 480) + row('Kalkan kırma', it.feel.breaks, curr.feel.breaks, 2.4, (x) => x.toFixed(1))
  if (it.slot === 1) return row('Can', b.hp, a.hp, 200) + row('Koruma', b.guard * 100, a.guard * 100, 45, (x) => '%' + Math.round(x)) + row('Hız', it.speed, curr.speed, 370) + row('Savrulmazlık', it.weight, curr.weight, 2.5, (x) => x.toFixed(1))
  if (it.slot === 2) return row('Can', it.hp * k, curr.hp * kc, 24) + row('Enerji', b.stamina, a.stamina, 150) + row('Kafa koruması', it.head * 100, curr.head * 100, 50, (x) => '%' + Math.round(x))
  if (it.slot === 3) return row('Tam hasar', it.damage * k, curr.damage * kc, 65) + row('Gerilme süresi', it.draw, curr.draw, 1, sec, true) + row('Ok hızı', it.velocity, curr.velocity, 2100)
  if (it.slot === 5) return row('Örttüğü alan', it.high - it.low, curr.high - curr.low, 115, (x) => (x > 100 ? 'göğüs, bacak' : x > 60 ? 'göğüs' : 'dar')) + row('Blok maliyeti', it.cost / k, curr.cost / kc, 1.1, (x) => '%' + Math.round(x * 100), true) + row('Hıza etkisi', it.pace, curr.pace, 1.1, (x) => '%' + Math.round((x - 1) * 100))
  return row('Hasar', it.damage * k, curr.damage * kc, 45) + row('Adet', it.ammo, curr.ammo, 3) + row('Yenilenme', it.reload, curr.reload, 4, sec, true)
}
function gearView() {
  const it = items[chosen],
    set = gearOf(unit),
    own = usable(chosen),
    on = set.includes(chosen),
    spare = !unit && S.spare === chosen,
    open = openTier(S.won),
    relic = it.trophy != null,
    shut = relic || it.tier > open,
    lv = S.up[chosen] || 0
  const hint = relic && !own ? `<p class="tip">Yalnız ${champions[it.trophy].name} yenilince alınır.</p>` : ''
  const chip = it.slot === 1 ? classes[it.cls] + ' zırh' : it.kind ? kinds[it.kind] : ''
  show('gear', top('Cephanelik') + `<nav class="units">${[null, ...S.party].map((id) => `<button data-go="unit:${id || ''}" class="${unit === id ? 'on' : ''}"><canvas data-face="${id ? friend(id).face : S.face}" width="60" height="60"></canvas>${id ? friend(id).name : 'Sen'}</button>`).join('')}</nav><nav class="tabs">${slots.map((n, i) => `<button data-go="tab${i}" class="${i === tab ? 'on' : ''}">${n}</button>`).join('')}</nav>
  <div class="shelf">${bySlot(tab).map((i) => {
    const o = usable(i),
      lock = (items[i].trophy != null || items[i].tier > open) && !o
    return `<button data-go="item${i}" class="${i === chosen ? 'on' : ''} ${o ? 'own' : ''} ${lock ? 'lock' : ''}"><canvas data-item="${i}" width="150" height="150"></canvas><b>${items[i].name}</b><small>${set.includes(i) ? 'Kuşanıldı' : !unit && S.spare === i ? 'Yedek zırh' : o ? 'Sende' : items[i].trophy != null ? champions[items[i].trophy].name : lock ? `${(items[i].tier - 1) * 4} galibiyet` : items[i].price + ' altın'}</small></button>`
  }).join('')}</div>
  <section class="hero"><canvas data-hero width="460" height="560"></canvas></section>
  <aside class="detail"><h3>${it.name}${lv ? ` <span class="plus">+${lv}</span>` : ''}</h3>${chip ? `<span class="chip">${chip}</span>` : ''}<p>${it.perk}</p>${bars(chosen)}
  <p class="tip">${it.slot === 0 ? (twoHanded.has(chosen) ? 'İki elli: kalkan sırtında, önün açık. ' : '') + { kesici: 'Hafif zırha karşı güçlü.', ezici: 'Ağır zırha karşı güçlü, korumayı deler.', delici: 'Korumanın bir kısmını deler.' }[it.kind] : it.slot === 1 ? { hafif: 'Kesici silahlar bu zırhı daha çok yaralar.', orta: 'Hiçbir silah türüne karşı zayıf değil.', agir: 'Ezici silahlar bu zırhı deler.' }[it.cls] : it.slot === 5 ? 'Kafa her kalkanda açık kalır, elle kaldırınca örtülür.' : 'Beyaz çizgi şu an kuşanılanı gösterir.'}</p>${hint}
  <div class="row">${own ? (it.slot === 1 && !unit && !on && !spare ? btn('spare', 'Yedek yap', 'swap') : lv < MAXUP && S.owned.includes(chosen) ? btn('upgrade', `Güçlendir · ${upCost(chosen, lv)}`, 'hammer') : '') + btn('equip', on ? 'Kuşanıldı' : 'Kuşan', 'shield', 'main', on) : btn('buy', relic ? 'Ganimet' : shut ? `${(it.tier - 1) * 4} galibiyet gerek` : `Satın al · ${it.price}`, shut ? 'lock' : 'coin', 'main', shut || S.coins < it.price)}</div></aside>`)
}
function teamView() {
  show('team', top('Yoldaşlar', 'Takım maçlarında yanında en çok iki kişi dövüşür') + `<div class="mates">${mates.map((m) => {
    const have = S.friends.includes(m.id),
      at = S.party.indexOf(m.id),
      wins = S.bond[m.id] || 0
    return `<article class="${at >= 0 ? 'on' : ''}"><canvas data-mate="${m.id}" width="380" height="430"></canvas><h3>${m.name}</h3><span class="chip">${m.role}${at >= 0 ? ` · ${at + 1}. sıra` : ''}</span><p>${m.bio}</p>
    <div class="stat"><span>Ustalık</span><div class="track"><i style="width:${mateSkill(wins) * 100}%"></i></div><b>${wins} galibiyet</b></div>
    ${have ? btn('join:' + m.id, at >= 0 ? 'Takımdan çıkar' : 'Takıma al', at >= 0 ? 'back' : 'team', at >= 0 ? '' : 'main') + btn('dress:' + m.id, 'Giydir', 'helm', '', at < 0) : btn('hire:' + m.id, `Tut · ${m.want}`, 'coin', 'main', S.coins < m.want)}</article>`
  }).join('')}</div>`)
  for (const el of ui.querySelectorAll('canvas[data-mate]')) {
    const m = friend(el.dataset.mate)
    const draw = () => warrior(el.getContext('2d'), still(gearOf(m.id), m.face, { x: 170, y: 412, pose: true, bow: m.taste > 0.7, aim: -0.06 }), 1, 1.86)
    ready(rig, () => ready(images[7], draw))
  }
}
function helpView() {
  const k = mobile
    ? [['Ayarlar', 'Düğme boyutunu ve görünürlüğünü oradan değiştir'], ['Sol çubuk', 'Koş. Aşağı çekersen alt kata inersin'], ['Kırmızı düğme', 'Vur. Basılı tutarsan ağır vuruş'], ['Yayda kırmızı düğme', 'Bas ve sürükle: ger, nişan al. Bırakınca ok gider'], ['Kalkan', 'Baktığın yönde kendi korur. Basarsan kaldırır, tam zamanında basarsan rakip sersemler'], ['Çift ok', 'Kaçış. Bu sırada vurulmazsın'], ['Takas, Fırlat, Zırh', 'Silah ve yay arası geç, bıçak at, zırh değiştir']]
    : [['A D', 'Koş'], ['W veya Boşluk', 'Zıpla. Hafif zırhla havada bir kez daha'], ['S', 'Alt kata in'], ['Sol tık', 'Vur. Basılı tutarsan ağır vuruş'], ['Sol tık (yay)', 'Basılı tut ger, bırak at. Fareyle nişan al'], ['Kalkan', 'Baktığın yönde kendi korur. Sağ tıkla kaldır, tam zamanında rakip sersemler'], ['Shift', 'Kaçış. Bu sırada vurulmazsın'], ['Q', 'Yakın silah ve yay arası geç'], ['E', 'Bıçak at'], ['B', 'Yedek zırhı giy']]
  show('help', top('Nasıl Oynanır') + `<div class="help"><dl>${k.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><section><h3>Kazanmak için</h3><ul>
  <li><b>Yükseği al.</b> Yukarıdan atılan ok %30’a kadar sert iner. Düşerken vurursan dalış vuruşu olur.</li>
  <li><b>Kafaya nişan al.</b> İyi gerilmiş ok çoğu rakibi tek atar. Otomatik kalkan kafayı örtmez, elle kaldırılan örter.</li>
  <li><b>Ortadaki rünü kap.</b> Arenanın tepesinde Öfke, Can ya da Rüzgâr çıkar.</li>
  <li><b>Kalkanı oku.</b> Yakın silah eldeyken göğsünü otomatik korur; kafa, bacak ve arka açıktır. Vururken ve yay elindeyken korumaz.</li>
  <li><b>Uçurumu kullan.</b> Savurduğun rakip düşerse öldürme senin olur.</li>
  <li><b>Silahı zırha göre seç.</b> Ezici silah ağır zırhı, kesici silah hafif zırhı daha çok yaralar.</li></ul></section></div>`)
}
function settingsView() {
  show('settings', `${mobile ? touchPad(true) : ''}<div class="veil ${mobile ? 'thin' : ''}"></div><div class="modal"><h2>Ayarlar</h2>
  <label>Müzik<input type="range" min="0" max="100" value="${S.music * 100}" data-set="music"></label>
  <label>Efektler<input type="range" min="0" max="100" value="${S.fx * 100}" data-set="fx"></label>
  ${mobile ? `<label>Düğme boyutu<input type="range" min="90" max="220" value="${S.pad * 100}" data-set="pad"></label><label>Düğme görünürlüğü<input type="range" min="20" max="100" value="${S.padAlpha * 100}" data-set="padAlpha"></label>` : ''}
  <div class="chips"><span>Zorluk</span>${['Kolay', 'Normal', 'Zor'].map((n, i) => `<button data-go="level${i}" class="${S.level === i ? 'on' : ''}">${n}</button>`).join('')}</div>
  <div class="chips"><span>Ekran sarsıntısı</span><button data-go="shake" class="${S.shake ? 'on' : ''}">${S.shake ? 'Açık' : 'Kapalı'}</button></div>
  ${btn('closeset', 'Tamam', 'check', 'main')}</div>`)
  layPad()
}
function pauseView() {
  sound.levels(true)
  show('pause', `<div class="veil"></div><div class="modal"><h2>Duraklatıldı</h2>${btn('resume', 'Devam', 'play', 'main')}${btn('settings', 'Ayarlar', 'settings')}${btn('leave', 'Maçtan çık', 'back')}</div>`)
}
function resultView() {
  const m = match,
    p = m.player,
    r = after,
    rows = [...m.fighters].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
  const best = rows[0]
  show('result', `<div class="veil"></div><div class="result ${r.win ? 'win' : 'lose'}"><h1>${r.win ? 'ZAFER' : 'YENİLGİ'}</h1><p>${r.win ? (r.champ ? `“${r.champ.lose}” — ${r.champ.name}` : 'Hedefe ilk sen ulaştın.') : r.champ ? `“${r.champ.win}” — ${r.champ.name}` : `${m.winner.size > 1 ? m.winner.name + ' takım' : m.fighters.find((a) => a.team === m.winner.id).name} önce ulaştı.`}</p>
  <div class="final">${[...m.teams].sort((a, b) => b.score - a.score).map((q) => `<span style="--c:${q.color}"><b>${q.score}</b>${q.id === p.team ? 'Sen' : q.name}</span>`).join('')}</div>
  <table><tr><th></th><th>Öldürme</th><th>Ölüm</th><th>Kafa</th><th>Hasar</th><th>En uzun seri</th></tr>${rows.map((a) => `<tr class="${a === p ? 'me' : ''}"><td><i style="background:${a.color}"></i>${esc(a.name)}${a === best ? ' <em>Maçın adamı</em>' : ''}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.heads}</td><td>${Math.round(a.damage)}</td><td>${a.best}</td></tr>`).join('')}</table>
  <div class="earn">${icon('coin')}<span>Öldürmeler ${p.coins}</span><span>${r.win ? 'Galibiyet' : 'Katılım'} ${r.bonus}</span><b>+${r.total} altın</b></div>
  ${r.relic ? `<p class="unlock relic"><canvas data-item="${r.relic}" width="90" height="90"></canvas> Ganimet: ${items[r.relic].name}</p>` : ''}${r.unlocked ? `<p class="unlock">${icon('gem')} Dükkânda yeni kademe açıldı</p>` : ''}
  <div class="row">${btn('leave', game.free ? 'Serbest maç' : 'Turnuva', 'back')}${btn('gear', 'Cephanelik', 'helm')}${btn('fight', r.win && !game.free ? 'Tekrar oyna' : 'Rövanş', 'crossed', r.win && !game.free ? '' : 'main')}${r.win && !game.free && S.won <= LAST ? btn('nextgame', 'Sıradaki maç', 'next', 'main') : ''}</div></div>`)
}
// ---------- Maç
const tweak = () => [-0.16, 0, 0.18][S.level]
const party = () => S.party.map((id) => ({ ...friend(id), gear: gearOf(id), wins: S.bond[id] || 0 }))
function start(train) {
  const me = { name: 'Sen', human: true, face: S.face, gear: S.gear, up: S.up, spare: S.spare, skill: 1 }
  if (train === true) {
    game = practice
    match = new Match({ ...practice, roster: practice.roster(me) })
    match.phase = 'play'
    const spots = [1240, 1450, 1640, 1780]
    match.fighters.forEach((a, i) => Object.assign(a, { home: [spots[i], 1080], x: spots[i], y: 1080, dir: i ? -1 : 1 }))
  } else {
    if (back === 'free') {
      const f = S.free
      game = { free: true, arena: f.arena, format: f.format.slice(), target: f.target, tier: f.tier, skill: [0.22, 0.45, 0.68, 0.9][f.tier - 1], name: 'Serbest Maç' }
    } else game = cup[selected]
    const talk = game.champion ? game.champion.intro : game.rival ? rivalLine(S.rival) : ''
    match = new Match({ ...game, intro: talk ? 6.6 : 3.6, roster: roster(me, game, tweak(), Math.random, party()) })
    if (talk) match.speaker = { a: match.fighters.find((a) => a.champion || a.name === 'Karan'), text: talk }
  }
  match.player.bow = false
  clearBanners()
  resetInput()
  after = null
  info.fell = ''
  sound.levels()
  const a = arenas[game.arena]
  sound.play(a.music ?? a.theme)
  combatView()
  prepare(match)
  last = performance.now()
  acc = 0
}
const combatView = () => {
  show('combat', mobile ? touchPad() : `<div class="corner">${sq('pause', 'pause', 'Duraklat')}</div>`)
  layPad()
}
const hasMates = () => match && match.fighters.some((a) => a.mate)
// Düğmeler saldırının çevresine iki yay halinde dizilir. Boy değişince aralık da değişir, asla üst üste binmez.
function layPad() {
  const box = ui.querySelector('.keys')
  if (!box) return
  const k = S.pad,
    big = 58 * k,
    mid = 41 * k,
    small = 33 * k,
    gap = 5 + 2 * k,
    cx = 14 + big,
    cy = 14 + big
  const near = big + mid + gap
  const far = near + mid + small + gap
  const put = (key, r, angle, rad) => {
    const el = box.querySelector('.k-' + key)
    if (!el) return
    const a = (angle * Math.PI) / 180
    el.style.cssText = `width:${r * 2}px;height:${r * 2}px;right:${Math.max(6, cx - Math.cos(a) * rad - r)}px;bottom:${Math.max(6, cy + Math.sin(a) * rad - r)}px`
  }
  put('attack', big, 0, 0)
  const step = (2 * Math.asin((mid * 2 + gap) / 2 / near) * 180) / Math.PI
  const first = Math.min(188, 180 + (Math.asin(Math.min(1, (cy - mid - 6) / near)) * 180) / Math.PI)
  put('jump', mid, first, near)
  put('dash', mid, first - step, near)
  put('block', mid, first - step * 2, near)
  const wide = (2 * Math.asin((small * 2 + gap) / 2 / far) * 180) / Math.PI
  const start = 180 + (Math.asin(Math.min(1, (cy - small - 6) / far)) * 180) / Math.PI
  ;['swap', 'toss', 'armor', 'order'].forEach((key, i) => put(key, small, start - wide * (i + 0.02), far))
  box.style.opacity = S.padAlpha
  const st = $('stick'),
    R = 66 * k
  st.style.cssText = `width:${R * 2}px;height:${R * 2}px;left:${stickHome().x - R}px;top:${stickHome().y - R}px;opacity:${S.padAlpha}`
  st.firstChild.style.cssText = `width:${R}px;height:${R}px;left:${R / 2 - 2}px;top:${R / 2 - 2}px`
}
const stickHome = () => ({ x: 24 + 66 * S.pad, y: 720 - 22 - 66 * S.pad })
const pad = (k, ic, label) => `<button data-key="${k}" class="k-${k}" aria-label="${label}">${icon(ic)}</button>`
const touchPad = (preview) => `${preview ? '' : `<div class="corner">${sq('pause', 'pause', 'Duraklat')}</div>`}<div id="stick"><i></i></div><div class="keys">${pad('attack', 'sword', 'Vur')}${pad('jump', 'jump', 'Zıpla')}${pad('dash', 'dash', 'Kaçış')}${pad('block', 'shield', 'Blok')}${pad('swap', 'swap', 'Silah değiştir')}${pad('toss', 'flame', 'Fırlat')}${pad('armor', 'helm', 'Zırh değiştir')}${preview || hasMates() ? pad('order', 'flag', 'Takıma emir ver') : ''}</div>`
function finish() {
  const m = match,
    win = m.winner.id === m.player.team,
    first = !game.free && win && selected === S.won
  const bonus = win ? Math.round(prize(game, first) * (game.free ? 0.6 : 1)) : 25,
    tier = openTier(S.won)
  const total = bonus + m.player.coins
  S.coins += total
  let relic = null
  if (first) {
    S.won++
    if (game.champion && !S.owned.includes(trophyOf(game.act))) S.owned.push((relic = trophyOf(game.act)))
  }
  if (game.rival) S.rival = [...S.rival, win].slice(-12)
  if (win && game.format[0] > 1) for (const id of S.party.slice(0, game.format[0] - 1)) S.bond[id] = (S.bond[id] || 0) + 1
  S.stats.games++
  S.stats.kills += m.player.kills
  S.stats.heads += m.player.heads
  if (win) S.stats.wins++
  S.taught = Math.max(S.taught, 1)
  save()
  after = { win, bonus, total, unlocked: openTier(S.won) > tier, champ: game.champion, relic }
  sound.levels(true)
  if (win) sound.fx('win')
  if (relic) sound.fx('loot')
  resultView()
}
const multi = ['', '', 'İKİLİ!', 'ÜÇLÜ!', 'DÖRTLÜ!', 'KATLİAM!']
const how = { yakin: 'seni biçti', kafa: 'seni kafadan vurdu', ok: 'seni okla vurdu', bıçak: 'seni fırlatarak vurdu', zehir: 'seni zehirledi', yan: 'seni yaktı', cukur: 'seni boşluğa attı' }
const info = { fell: '', hint: '' }
function drain() {
  const m = match,
    p = m.player
  for (const e of m.events.splice(0)) {
    if (e.type === 'basla') announce('SAVAŞ!', '', '#ffe3a6', 0.9, 84)
    if (e.type === 'oldurdun') {
      sound.fx('kill')
      const t = e.multi >= 2 ? multi[Math.min(5, e.multi)] : e.verb === 'kafa' ? 'KAFADAN!' : e.verb === 'cukur' ? 'BOŞLUĞA!' : e.revenge ? 'İNTİKAM' : e.bounty >= 3 ? 'SERİYİ KESTİN' : ''
      if (t) announce(t, `+${e.pay} altın${e.streak >= 3 ? `　${e.streak} öldürme serisi` : ''}`, e.multi >= 2 ? '#ffb347' : '#ffe08a', 1.1, e.multi >= 2 ? 72 : 52)
      else if (e.streak >= 3) announce(`${e.streak} SERİ`, `+${e.pay} altın`, '#ffb347', 1, 52)
    }
    if (e.type === 'oldun') info.fell = e.by ? `${e.by.name} ${how[e.verb] || how.yakin}` : 'Boşluğa düştün'
    if (e.type === 'macsayisi') announce('MAÇ SAYISI', e.team.id === p.team ? 'Bir öldürme kaldı' : `${label(m, e.team)} bir öldürme uzakta`, e.team.color, 1.6)
    if (e.type === 'lider') announce(e.team.id === p.team ? 'ÖNE GEÇTİN' : `${label(m, e.team)} önde`, '', e.team.color, 1, 40)
    if (e.type === 'seri') announce(`${e.who.name} durdurulamıyor`, 'Başına ödül kondu', e.who.color, 1.3, 40)
    if (e.type === 'runcikti') announce(RUNES[e.kind].name, 'Arenanın tepesinde', RUNES[e.kind].color, 1.4, 42)
    if (e.type === 'run' && e.who === p) announce(RUNES[e.kind].name, RUNES[e.kind].text, RUNES[e.kind].color, 1.2, 46)
    if (e.type === 'altin') announce('ALTIN ÖLDÜRME', 'Sıradaki öldürme kazanır', '#ffd564', 2)
    if (e.type === 'bitti') announce(e.team.id === p.team ? 'ZAFER' : 'YENİLGİ', '', e.team.id === p.team ? '#ffe08a' : '#ff8f80', 2.6, 96)
  }
  for (const q of m.sounds.splice(0)) {
    const dx = q.x == null ? 0 : q.x - p.x,
      dy = q.y == null ? 0 : q.y - p.y,
      d = Math.hypot(dx, dy)
    const near = clamp(1.12 - d / 1250, 0, 1) * (q.vol ?? 1)
    if (near > 0.05) sound.fx(q.kind, { ...q, pan: clamp(dx / 800, -0.8, 0.8), vol: near })
  }
}
const label = (m, q) => (q.id === m.player.team ? 'Sen' : q.size > 1 ? q.name + ' takım' : m.fighters.find((a) => a.team === q.id).name)
const lessons = mobile
  ? ['Sol çubukla koş, yukarı okla zıpla', 'Kırmızı düğme vurur. Basılı tut: ağır vuruş', 'Takas düğmesiyle yaya geç. Bas, sürükle, bırak', 'Kalkan baktığın yönde kendi korur. Arkanı dönme', 'Tepedeki rün maçı çevirir']
  : ['A D koş, W zıpla, S alt kata in', 'Sol tık vur. Basılı tut: ağır vuruş', 'Q ile yaya geç. Sol tıkı basılı tut, fareyle nişan al, bırak', 'Kalkan baktığın yönde kendi korur. Shift kaçış', 'Tepedeki rün maçı çevirir']
// ---------- Girdi
const bind = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'jump', ArrowUp: 'jump', Space: 'jump', KeyS: 'down', ArrowDown: 'down', ShiftLeft: 'dash', ShiftRight: 'dash', KeyL: 'dash', KeyQ: 'swap', KeyE: 'toss', KeyB: 'armor', KeyJ: 'attack', KeyK: 'block', KeyT: 'order' }
const held = new Map(),
  taps = new Set()
let stickAt = { x: 0, y: 0 }
let pointer = null,
  stickId = null,
  stickX = 0,
  stickY = 0,
  drag = null
function resetInput() {
  held.clear()
  taps.clear()
  stickId = drag = null
  stickX = stickY = 0
}
const down = (k) => [...held.values()].includes(k)
const press = (id, k) => {
  held.set(id, k)
  taps.add(k)
}
function command(a) {
  const c = {
    move: stickX || (down('right') ? 1 : 0) - (down('left') ? 1 : 0),
    jump: taps.has('jump'), jumpHeld: down('jump'), down: down('down') || stickY > 0.72,
    attack: down('attack') || taps.has('attack'), attackHit: taps.has('attack'), block: down('block'), blockHit: taps.has('block'), dash: taps.has('dash'), swap: taps.has('swap'), toss: taps.has('toss'), armor: taps.has('armor'),
  }
  if (pointer) Object.assign(c, { aimX: toWorld(pointer).x, aimY: toWorld(pointer).y })
  else if (drag?.on) {
    c.aimX = a.x + drag.x * 10
    c.aimY = a.y - (a.bow ? 122 : 86) + drag.y * 10
  } else {
    // Farede değilsen en yakın görünen rakibe döner; yayda düşüş hesabını da yapar.
    const f = autoTarget(match, a)
    // Uzaktaki rakip için sırtını dönüp koşabilmelisin.
    if (f && (!c.move || a.draw > 0 || Math.hypot(f.x - a.x, f.y - a.y) < 560)) {
      const guarded = match.shieldUp(f) && !twoHanded.has(f.gear[0]) && f.dir === -Math.sign(f.x - a.x)
      const r = a.bow ? solve(a, f, guarded) : null
      c.aimX = r == null ? f.x : a.x + Math.cos(r) * 300 * (Math.sign(f.x - a.x) || 1)
      c.aimY = r == null ? f.y - 70 : a.y - 122 + Math.sin(r) * 300
    }
  }
  if (taps.has('order') && hasMates()) {
    match.order = (match.order + 1) % orders.length
    announce(orders[match.order], '', '#bfe2ff', 0.8, 40)
    sound.fx('ui')
  }
  taps.clear()
  return c
}
function position(e) {
  const x = e.clientX - innerWidth / 2,
    y = e.clientY - innerHeight / 2
  return { x: width() / 2 + (rot ? y : x) / scale, y: 360 + (rot ? -x : y) / scale }
}
function stick(e) {
  const p = position(e),
    R = 40 * S.pad
  // Parmak uzağa kayarsa çubuk peşinden gelir; elin yerini aramak zorunda kalmazsın.
  const d = Math.hypot(p.x - stickAt.x, p.y - stickAt.y)
  if (d > R * 1.35) {
    stickAt.x = p.x - ((p.x - stickAt.x) / d) * R * 1.35
    stickAt.y = p.y - ((p.y - stickAt.y) / d) * R * 1.35
  }
  const dx = (p.x - stickAt.x) / R,
    dy = (p.y - stickAt.y) / R
  stickX = Math.abs(dx) < 0.22 ? 0 : clamp(dx * 1.25, -1, 1)
  stickY = clamp(dy, -1, 1)
  const el = $('stick')
  if (el) {
    el.style.left = stickAt.x - 66 * S.pad + 'px'
    el.style.top = stickAt.y - 66 * S.pad + 'px'
    el.firstChild.style.transform = `translate(${clamp(dx, -1, 1) * R}px,${stickY * R}px)`
  }
}
// Parmak iki düğmenin arasına ya da kenarına denk gelirse en yakın düğme sayılır.
function nearKey(e) {
  let best = null,
    least = 30 * scale
  for (const el of ui.querySelectorAll('.keys [data-key]')) {
    const r = el.getBoundingClientRect(),
      d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) - r.width / 2
    if (d < least) {
      least = d
      best = el
    }
  }
  return best
}
ui.addEventListener('pointerdown', (e) => {
  sound.unlock()
  if (scene !== 'combat' || e.target.closest('[data-go]')) return
  if (skip()) return
  e.preventDefault()
  const key = e.target.closest('[data-key]') || (e.pointerType !== 'mouse' && nearKey(e))
  if (e.pointerType !== 'mouse') pointer = null
  if (key) {
    key.classList.add('hit')
    press(e.pointerId, key.dataset.key)
    if (key.dataset.key === 'attack') drag = { id: e.pointerId, ...position(e), x0: position(e).x, y0: position(e).y, on: false }
    key.setPointerCapture(e.pointerId)
  } else if (e.pointerType === 'mouse') {
    pointer = position(e)
    press('m' + e.button, e.button === 2 ? 'block' : e.button === 1 ? 'toss' : 'attack')
  } else if (position(e).x < width() * 0.44) {
    stickId = e.pointerId
    // Yakına bastıysan olduğu yerde kalır, uzağa bastıysan oraya taşınır.
    const q = position(e),
      home = stickHome()
    stickAt = Math.hypot(q.x - home.x, q.y - home.y) < 60 * S.pad ? home : { x: Math.max(q.x, 50), y: Math.min(q.y, 680) }
    stick(e)
    ui.setPointerCapture(e.pointerId)
  }
})
addEventListener('pointermove', (e) => {
  if (scene !== 'combat') return
  if (e.pointerId === stickId) stick(e)
  else if (drag?.id === e.pointerId) {
    const p = position(e),
      dx = p.x - drag.x0,
      dy = p.y - drag.y0,
      d = Math.hypot(dx, dy)
    if (d > 30 * S.pad) Object.assign(drag, { x: (dx / d) * 30, y: (dy / d) * 30, on: true })
  } else if (e.pointerType === 'mouse') pointer = position(e)
})
function lift(e) {
  if (e.pointerType === 'mouse') held.delete('m' + e.button)
  held.delete(e.pointerId)
  e.target.closest?.('[data-key]')?.classList.remove('hit')
  if (e.pointerId === stickId) {
    stickId = null
    stickX = stickY = 0
    if ($('stick')) layPad()
  }
  // Ok, parmak kalktığı andaki yöne gitsin diye nişan bir kare daha yaşar.
  if (drag?.id === e.pointerId) {
    const old = drag
    setTimeout(() => drag === old && (drag = null), 40)
  }
}
addEventListener('pointerup', lift)
addEventListener('pointercancel', lift)
addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('wheel', () => scene === 'combat' && taps.add('swap'), { passive: true })
addEventListener('keydown', (e) => {
  sound.unlock()
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (e.repeat) return
    if (scene === 'combat') pauseView()
    else if (scene === 'pause') go('resume')
    else if (scene === 'settings') go('closeset')
    else if (scene !== 'title' && scene !== 'result') go('back')
    return
  }
  if (scene !== 'combat') return
  const k = bind[e.code]
  if (!k) return
  e.preventDefault()
  if (e.repeat || skip()) return
  if (e.code === 'KeyJ' || e.code === 'KeyK') pointer = null
  press(e.code, k)
})
addEventListener('keyup', (e) => held.delete(e.code))
addEventListener('blur', () => scene === 'combat' && pauseView())
document.addEventListener('visibilitychange', () => document.hidden && scene === 'combat' && pauseView())
ui.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]')
  if (b && !b.disabled) go(b.dataset.go)
})
ui.addEventListener('input', (e) => {
  const k = e.target.dataset.set
  if (!k) return
  S[k] = e.target.value / 100
  if (k.startsWith('pad')) layPad()
  sound.levels(!!match)
  save()
})
// Konuşmayı geç
function skip() {
  if (match?.phase !== 'intro' || !match.speaker || match.count < 3.5) return false
  match.count = 3.4
  return true
}
let from = 'title'
function go(id) {
  if (id !== 'pause') sound.fx('ui')
  const num = +id.replace(/\D/g, ''),
    word = id.replace(/\d+$/, '')
  if (id === 'cup' || id === 'free') {
    back = id
    if (id === 'cup') {
      selected = Math.min(LAST, S.won)
      act = Math.floor(selected / 4)
    }
    return id === 'cup' ? cupView() : freeView()
  }
  if (id === 'team') return teamView()
  if (id === 'train') return (back = 'title'), start(true)
  if (id.includes(':')) return squad(...id.split(':'))
  if (id === 'gear') {
    from = scene === 'result' ? back : scene
    unit = null
    chosen = S.gear[tab]
    match = null
    sound.levels()
    return gearView()
  }
  if (id === 'help') return (from = scene), helpView()
  if (id === 'back') {
    if (scene === 'gear' && from === 'team') return (unit = null), teamView()
    unit = null
    if (scene === 'gear' && (from === 'free' || from === 'cup')) return from === 'free' ? freeView() : cupView()
    return title()
  }
  if (id === 'settings') return (from = scene), settingsView()
  if (id === 'closeset') return { title, cup: cupView, free: freeView, gear: gearView, team: teamView, pause: pauseView, help: helpView }[from]?.() ?? title()
  if (id === 'full') return document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {})
  if (word === 'face') return (S.face = num), save(), title()
  if (word === 'act') return (act = num), (selected = clamp(S.won, act * 4, act * 4 + 3)), cupView()
  if (word === 'pick') return (selected = num), cupView()
  if (id === 'nextgame') {
    selected = Math.min(LAST, S.won)
    act = Math.floor(selected / 4)
    match = null
    return cupView()
  }
  if (id === 'fight') return start()
  if (id === 'pause') return pauseView()
  if (id === 'resume') {
    sound.levels()
    combatView()
    resetInput()
    last = performance.now()
    return
  }
  if (id === 'leave') {
    match = null
    sound.levels()
    return back === 'title' ? title() : back === 'free' ? freeView() : cupView()
  }
  const f = S.free
  if (word === 'arena') f.arena = num
  if (word === 'preset') f.format = presets[num].slice()
  if (word === 'more') f.format[num] = (f.format[num] || 0) + 1
  if (word === 'less') {
    f.format[num]--
    f.format = f.format.filter(Boolean)
  }
  if (word === 'target') f.target = num
  if (word === 'tier') f.tier = num
  if (['arena', 'preset', 'more', 'less', 'target', 'tier'].includes(word)) return save(), freeView()
  if (word === 'level') return (S.level = num), save(), keep(settingsView)
  if (id === 'shake') return (S.shake = !S.shake), save(), keep(settingsView)
  if (word === 'tab') return (tab = num), (chosen = gearOf(unit)[num]), gearView()
  if (word === 'item') return (chosen = num), gearView()
  const it = items[chosen]
  if (id === 'buy') {
    if (S.coins < it.price || it.tier > openTier(S.won) || it.trophy != null) return
    S.coins -= it.price
    S.owned.push(chosen)
    wear()
    sound.fx('loot')
    toast(it.name + ' senin')
  }
  if (id === 'equip') wear(), sound.fx('equip')
  if (id === 'spare') (S.spare = chosen), sound.fx('equip')
  if (id === 'upgrade') {
    const lv = S.up[chosen] || 0,
      price = upCost(chosen, lv)
    if (S.coins < price) return toast('Altının yetmiyor')
    S.coins -= price
    S.up[chosen] = lv + 1
    sound.fx('clink')
    sound.fx('equip')
  }
  if (['buy', 'equip', 'spare', 'upgrade'].includes(id)) save(), gearView()
}
const keep = (f) => {
  const k = from
  f()
  from = k
}
// Yoldaş işleri: takıma al, tut, giydir
function squad(what, id) {
  if (what === 'unit') {
    unit = id || null
    chosen = gearOf(unit)[tab]
    return gearView()
  }
  if (what === 'dress') {
    from = 'team'
    unit = id
    chosen = gearOf(id)[tab]
    return gearView()
  }
  if (what === 'hire' && !S.friends.includes(id)) {
    const m = friend(id)
    if (S.coins < m.want) return
    S.coins -= m.want
    S.friends.push(id)
    sound.fx('loot')
    toast(m.name + ' artık seninle')
  }
  if (what === 'join') {
    if (S.party.includes(id)) S.party = S.party.filter((q) => q !== id)
    else S.party = [...S.party, id].slice(-2)
  }
  save()
  teamView()
}
function wear() {
  const slot = items[chosen].slot
  if (unit) {
    const set = gearOf(unit).slice()
    set[slot] = chosen
    S.kits[unit] = set
    return
  }
  if (slot === 1) S.spare = S.spare === chosen || S.gear[1] !== chosen ? S.gear[1] : S.spare
  S.gear[slot] = chosen
}
// ---------- Döngü
let last = 0,
  acc = 0,
  beat = 0
const STEP = 1 / 90
function frame(t) {
  const dt = clamp((t - last) / 1000, 0, 0.06)
  last = t
  if (scene === 'combat' && match) {
    const m = match
    // Yerdeyken ya da geri sayımda basılanlar birikip doğunca hep birden patlamasın.
    if (m.phase === 'intro' || m.player.dead) taps.clear()
    acc += dt * (m.slowmo > 0 ? (m.phase === 'end' ? 0.22 : 0.4) : 1)
    let first = true
    while (acc >= STEP) {
      m.tick(STEP, (a) => command(a))
      acc -= STEP
      first = false
    }
    if (!S.taught && m.phase === 'play' && !m.practice) {
      const i = Math.floor(m.time / 7)
      info.hint = lessons[i] || ''
    } else info.hint = ''
    const p = m.player
    if (!p.dead && p.hp < p.max * 0.3 && m.phase === 'play' && (beat -= dt) < 0) {
      beat = 0.8
      sound.fx('beat')
    }
    drain()
    if (mobile) {
      const el = ui.querySelector('.k-toss')
      if (el && el.dataset.n !== String(p.ammo)) el.dataset.n = p.ammo
      // Şu an iş görmeyecek düğme sönük durur; saldırı düğmesi elindekini gösterir.
      const off = (k, v) => ui.querySelector('.k-' + k)?.classList.toggle('off', !!v)
      off('toss', p.ammo <= 0)
      off('armor', p.spare == null || p.gearCd > 0)
      off('dash', p.energy < m.dashCost(p))
      off('block', p.shieldDown > 0)
      const hit = ui.querySelector('.k-attack'),
        what = p.bow ? 'bow' : 'sword'
      if (hit && hit.dataset.what !== what) {
        hit.dataset.what = what
        hit.innerHTML = icon(what)
      }
    }
    paint(m, t / 1000, dt, { mobile, pad: S.pad, pointer: mobile ? null : pointer, aim: pointer && !mobile ? toWorld(pointer) : null, shake: S.shake, fell: info.fell, hint: info.hint, order: hasMates() ? orders[m.order] : '' })
    if (m.phase === 'end' && m.endTime > 2.1) finish()
  }
  requestAnimationFrame(frame)
}
sound.setup(S)
resize()
title()
requestAnimationFrame(frame)
globalThis.__game = { S, get match() { return match }, go, paint, prepare, get scene() { return scene }, hold(v) { scene = v } }

// Android geri tuşu: ana ekranda 'cik' döner, uygulama kapanır.
globalThis.__geri = () => {
  if (scene === 'title') return 'cik'
  if (scene === 'combat') pauseView()
  else if (scene === 'pause') go('resume')
  else if (scene === 'settings') go('closeset')
  else if (scene === 'result') go('leave')
  else go('back')
  return 'kal'
}
globalThis.__sus = () => {
  if (scene === 'combat') pauseView()
}
