import {
  maps,
  tracks,
  points,
  talents,
  allies,
  roles,
  slot,
  lore,
  load,
  save,
  mission,
  modes,
  objective,
  chapter,
  statsText,
  category,
  type,
  catalog,
  itemNames,
  itemName,
  cost,
  heroStats,
  reward,
  clamp,
} from './data'
import { faces, squadGear } from './moves'
import { items, trophies, whereFrom, bossArmor, bossWeapon } from './items'
import { warrior, portrait, itemArt, images } from './art'
import { icon, crest } from './icons'
import { paint, menu, clear, aimWorld } from './render'
import { Battle } from './battle'
import * as sound from './sound'
const $ = (id) => document.getElementById(id),
  root = $('root'),
  ui = $('ui'),
  s = load()
let scene = '',
  selected = Math.min(29, s.cleared),
  modalReturn,
  back = 'title',
  selectedItem = 0,
  friend = 0,
  battle,
  actor,
  actors = [],
  last = 0,
  timer = 0,
  mobile = navigator.maxTouchPoints > 0,
  rot = false,
  scale = 1,
  aim,
  screenMap = 0,
  albumIndex = 0,
  tab = 0,
  prevMusic = 0.52,
  frameTime = 0,
  menuTime = 0
const bindings = {
  KeyW: 'jump',
  ArrowUp: 'jump',
  KeyS: 'down',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyJ: 'attack',
  KeyK: 'block',
  KeyE: 'heavy',
  KeyQ: 'swap',

  Space: 'dash',
  KeyT: 'order',
  KeyB: 'armor',
  KeyG: 'throw',
}
const keys = new Map(),
  taps = new Set()
const input = {
  held: (k) => [...keys.values()].includes(k) || taps.has(k),
  pressed: (k) => taps.has(k),
  clear: () => taps.clear(),
  get aim() {
    return aim && battle ? aimWorld(battle, aim) : aim
  },
  get move() {
    return Number(this.held('right')) - Number(this.held('left'))
  },
}
function resetInput() {
  keys.clear()
  taps.clear()
  aim = null
}
let embeddedHost = false
window.addEventListener('message', (e) => {
  if (e.source === parent && e.data?.slopsStage === 'host') embeddedHost = true
})
if (parent !== window) parent.postMessage({ slopsStage: 'ready' }, '*')
function resize() {
  rot = innerWidth < innerHeight * 0.91
  scale = rot
    ? Math.min(innerWidth / 720, innerHeight / 1280)
    : Math.min(innerWidth / 1280, innerHeight / 720)
  const inFight =
    scene === 'combat' ||
    scene === 'pause' ||
    scene === 'rest' ||
    ((scene === 'settings' || scene === 'help') && modalReturn === 'pause' && battle)
  const W = inFight ? clamp(Math.round((rot ? innerHeight : innerWidth) / scale), 1280, 1980) : 1280
  const canvas = $('scene')
  if (canvas.width !== W) {
    canvas.width = W
    canvas.style.width = W + 'px'
    canvas.style.left = (1280 - W) / 2 + 'px'
    if (battle) battle.cam = null
  }
  root.style.overflow = inFight ? 'visible' : 'hidden'
  ui.style.width = scene === 'combat' ? W + 'px' : '1280px'
  ui.style.left = scene === 'combat' ? (1280 - W) / 2 + 'px' : '0px'
  root.style.transform =
    'translate(-50%,-50%) rotate(' + (rot ? '90deg' : '0deg') + ') scale(' + scale + ')'
}
window.addEventListener('resize', resize)
resize()
const btn = (id, txt, ic = '', cl = 'secondary', dis = false) =>
  `<button data-go="${id}" class="${cl}" ${dis ? 'disabled' : ''}>${icon(ic)}${txt}</button>`
const sq = (id, ic, label, dis = false) =>
  `<button aria-label="${label}" title="${label}" class="square" data-go="${id}" ${dis ? 'disabled' : ''}>${icon(ic)}</button>`
const bar = (title) =>
  `<header class="top">${sq('back', 'back', 'Geri')}<h2>${title}</h2><div class="resources">${icon('coin')}${s.coins} ${icon('gem')}${s.ore}</div>${sq('settings', 'settings', 'Ayarlar')}</header>`
function toast(msg) {
  const note = $('note')
  note.textContent = msg
  note.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => note.classList.remove('show'), 2100)
}
const commit = () => {
  if (!save(s)) toast('Bu tarayıcı kaydı saklayamıyor.')
}
function bg(pic = 0, shade = 'linear-gradient(90deg,#050c15dd,#0b1423d4)') {
  $('art').style.backgroundImage = shade + ',url(' + ASSETS.images[pic] + ')'
}
function view(key, html) {
  scene = key
  root.className = ''
  resize()
  ui.innerHTML = html
  actor = null
  actors = []
  resetInput()
  menuTime = 0
}

let unit = -1
const currentSet = () => (unit < 0 ? s.gear : squadGear(s, unit))
const hall =
  'linear-gradient(90deg,#080a12ed,#0e0c12a6 28%,transparent 47%,transparent 62%,#080711df 83%,#080710f2),linear-gradient(0deg,#070610e3,transparent 24%)'
function model(set, face, helmet, bow = false, x = 619) {
  actor = {
    x,
    y: 573,
    dir: 1,
    z: bow ? 2.05 : [3, 7].includes(set[0]) ? 1.98 : set[0] === 6 ? 2.08 : 2.22,
    pose: true,
    gear: set,
    face,
    helmet,
    bow,
  }
}
function paintIcons() {
  const draw = () =>
    ui.querySelectorAll('canvas[data-face],canvas[data-item]').forEach((el) => {
      const ctx = el.getContext('2d')
      if (el.dataset.face != null) portrait(ctx, +el.dataset.face, 60, 60, 60)
      else itemArt(ctx, +el.dataset.item)
    })
  if (images[6].naturalWidth) draw()
  else images[6].addEventListener('load', draw, { once: true })
}
function title() {
  after = null
  battle = null
  back = 'title'
  screenMap = 0
  unit = -1
  sound.levels()
  sound.play(0)
  bg(0, hall)
  const stat = heroStats(s)
  view(
    'title',
    `<div class="title">${crest}<h1>IRONBOUND</h1><div class="sub"><i></i>KÜL YEMİNİ<i></i></div></div>
 <div class="menu">${btn('campaign', s.cleared ? 'DEVAM ET' : 'SEFERE BAŞLA', 'crossed', 'action')}${btn('gear', 'Cephanelik', 'helm', 'plain')}${btn('team', 'Birliğim', 'team', 'plain')}${btn('tower', 'Sonsuz Kule', 'tower', 'plain')}</div>
 <div class="tools">${btn('album', 'Müzikler', 'note', 'musicbtn')}${sq('mute', s.music ? 'sound' : 'muted', 'Müziği aç / kapat')}${sq('settings', 'settings', 'Ayarlar')}${sq('full', 'full', 'Tam ekran')}</div>
 <section class="loadout"><small>KUŞANILANLAR</small>
 ${s.gear.map((id, i) => btn('slot' + i, `<canvas data-item="${id}" width="120" height="120"></canvas><span><small>${slot[i]}</small>${itemNames[type(id)]}${s.up[id] ? ' +' + s.up[id] : ''}</span>${icon('next')}`, '', 'slot')).join('')}
 <div class="power">${icon('shield')} ${stat.hp} Can ${icon('sword')} ${stat.atk} Hasar</div></section>
 <div class="portraits">${Array.from({ length: 6 }, (_, i) => `<button data-go="face${i}" aria-label="Savaşçı ${i + 1}" class="${s.face === i ? 'chosen' : ''}"><canvas data-face="${i}" width="120" height="120"></canvas></button>`).join('')}</div>
 <div class="foot">${icon('shield')} SLOPS STUDIO　·　3.3</div><button class="foot right" data-go="help">${icon('book')} NASIL OYNANIR?</button>`
  )
  model(s.gear, s.face, s.helmet)
  paintIcons()
}
function album() {
  screenMap = albumIndex
  sound.play(albumIndex)
  bg(
    albumIndex + 1,
    'linear-gradient(90deg,#050a15f5,#07102169 54%,#04071300),linear-gradient(0deg,#050814bf,transparent 40%)'
  )
  view(
    'album',
    `<header class="top">${sq('title', 'back', 'Geri')}<h2>Sefer Müzikleri</h2></header>
 <div class="playlist">${tracks.map((track, i) => btn('song' + i, '<small>0' + (i + 1) + '</small><div>' + track + '<span>' + maps[i] + '</span></div>', i === albumIndex ? 'note' : 'play', 'mission ' + (i === albumIndex ? 'sel' : ''))).join('')}</div>
 <div class="nav">${sq('prevSong', 'back', 'Önceki parça')}${btn('silence', s.music ? 'Sesi Kapat' : 'Sesi Aç', s.music ? 'sound' : 'muted')}${sq('nextSong', 'next', 'Sonraki parça')}</div>`
  )
}

let after = null
function miniatures(t) {
  const paint = () =>
    ui.querySelectorAll('[data-level]').forEach((el) => {
      const i = +el.dataset.level,
        map = (t + [0, 1, 0, 2, 0, 0][i]) % 5,
        c = el.getContext('2d'),
        bg = images[map + 1]
      if (!bg.naturalWidth || !images[6].naturalWidth) return
      c.drawImage(bg, -100 - i * 58, -78, 920, 518)
      const g = c.createLinearGradient(0, 50, 0, 300)
      g.addColorStop(0, '#12152400')
      g.addColorStop(1, '#050710bd')
      c.fillStyle = g
      c.fillRect(0, 0, 520, 310)
      const soldier = (x, y, z, face, w, armor, dir = 1, bow = false, boss = false) =>
        warrior(
          c,
          {
            x,
            y,
            dir,
            gear: [w, armor, 13, 18],
            face,
            pose: !bow,
            bow,
            boss,
          },
          1,
          z
        )
      if (i === 0) {
        soldier(101, 415, 1.81, s.face, 0, 8)
        soldier(412, 393, 1.73, 1, 0, 9, -1)
      }
      if (i === 1) {
        soldier(290, 293, 1.09, 2, 5, 8, 1, true)
        soldier(126, 341, 1.5, 3, 1, 9)
      }
      if (i === 2) {
        soldier(244, 418, 1.93, 5, 3, 9)
        soldier(79, 314, 1.2, 1, 0, 9, -1)
      }
      if (i === 3) soldier(160, 409, 1.86, 4, 0, 8, 1, true)
      if (i === 4) {
        soldier(120, 326, 1.32, 3, 1, 9)
        soldier(378, 320, 1.31, 4, 3, 8, -1)
        soldier(252, 385, 1.66, s.face, 0, 9)
      }
      if (i === 5) soldier(274, 443, 1.87, 5, bossWeapon[t], bossArmor[t], -1, false, true)
    })
  paint()
  images.slice(1, 7).forEach((im) => {
    if (!im.naturalWidth) im.addEventListener('load', paint, { once: true })
  })
}
function trophyLine(n) {
  const id = trophies[n]
  if (id == null) return ''
  const mine = s.owned.includes(id)
  return `<p class="trophy">${icon(mine ? 'check' : 'gem')} Ganimet: ${itemName(id)}${mine ? ' · Senin' : ''}</p>`
}
function campaign() {
  battle = null
  after = null
  back = 'title'
  const t = chapter(selected),
    k = selected % 6
  screenMap = (t + (k === 1 ? 1 : k === 3 ? 2 : 0)) % 5
  sound.play(screenMap)
  sound.levels()
  bg(
    screenMap + 1,
    'linear-gradient(90deg,#090c15ec,#0a0c14a3 37%,#070b12ac),linear-gradient(0deg,#06070be6,transparent 70%)'
  )
  let rows = ''
  const record = s.expert ? s.elite : s.records
  for (let i = 0; i < 6; i++) {
    const n = t * 6 + i,
      locked = n > s.cleared
    rows += btn(
      'n' + n,
      `<canvas data-level="${i}" width="520" height="310"></canvas><span>${String(n + 1).padStart(2, '0')}</span><b>${mission(n)}</b><em>${locked ? icon('lock') : record[n] ? '★'.repeat(record[n]) : icon('next')}</em>`,
      '',
      'vista ' + (n === selected ? 'picked' : ''),
      locked
    )
  }
  view(
    'campaign',
    bar('Sefer') +
      `<div class="brief"><div class="row">${sq('prev', 'back', 'Önceki bölge', !t)}<small>BÖLGE 0${t + 1} / 05</small>${sq('next', 'next', 'Sonraki bölge', t === 4 || s.cleared < (t + 1) * 6)}</div>
 <h2>${maps[t]}</h2><p>${lore[t]}</p><hr><small>${modes[k]}　·　${[5, 5, 4, 5, 6, 4][k]} SANCAK</small><p>${objective[k]}</p>${trophyLine(selected)}<strong>♫　${tracks[screenMap]}</strong></div>
 <div class="vistas">${rows}</div>
 <div class="nav">${btn('gear', 'Cephanelik', 'helm')}${btn('team', 'Birliğim', 'team')}${btn('talent', 'Ustalık' + (points(s) > 0 ? ' +' + points(s) : ''), 'sword')}<div class="push"></div>${btn('expert', s.expert ? 'Usta · ×1,6' : 'Normal', 'shield')}${btn('fight', 'Savaşa Gir', 'crossed', 'action')}</div>`
  )
  miniatures(t)
}
let angle = 0
function sculpture() {
  bg(0, hall)
  view(
    'study',
    bar('Sancak Muhafızı') +
      `<div class="study"><small>ZIRH ÇALIŞMASI</small><h2>Güneş Birliği</h2><p>Kızıl yün pelerin, dövme çelik levhalar ve pirinç kakmalı yuvarlak kalkan.</p></div>
 <canvas id="turn" width="440" height="596"></canvas>
 <div class="studycontrols">${sq('spinL', 'back', 'Sola çevir')}<small>${angle * 45}°</small>${sq('spinR', 'next', 'Sağa çevir')}</div><div class="nav">${btn('gearReturn', 'Cephanelik', 'helm', 'action')}</div>`
  )
  const el = $('turn'),
    im = images[7]
  const draw = () =>
    el
      .getContext('2d')
      .drawImage(im, (angle % 4) * 440, Math.floor(angle / 4) * 596, 440, 596, 0, 0, 440, 596)
  if (im.naturalWidth) draw()
  else im.addEventListener('load', draw, { once: true })
}
function gear() {
  const id = selectedItem,
    set = currentSet(),
    owned = s.owned.includes(id),
    on = set[tab] === id,
    u = s.up[id] || 0
  const outfit = set.slice()
  outfit[tab] = id
  const list = catalog.filter((i) => category(i) === tab)
  const stats = heroStats({ ...s, gear: outfit }),
    base = heroStats({ ...s, gear: set })
  const buttons = list
    .map((i) => {
      const status = set.includes(i)
        ? 'Kuşanıldı'
        : s.spare === i && unit < 0
          ? 'Yedek'
          : s.owned.includes(i)
            ? 'Envanterde'
            : cost(i)
              ? cost(i) + ' altın'
              : whereFrom(i).replace(' ödülü', '').replace('in ganimeti', '')
      const sealed = !s.owned.includes(i) && !cost(i)
      return `<button class="item ${i === id ? 'sel' : ''} ${sealed ? 'sealed' : ''}" aria-pressed="${i === id}" data-go="item${i}"><canvas data-item="${i}" width="120" height="120"></canvas><span>${itemNames[i]}${s.up[i] ? ' +' + s.up[i] : ''}</span><b>${status}</b></button>`
    })
    .join('')
  const summary = [
    ['hp', 'Can'],
    ['atk', 'Hasar'],
    ['bow', 'Yay'],
    ['speed', 'Hız'],
    ['stamina', 'Enerji'],
  ]
    .map(
      ([k, n]) =>
        `<div>${n}<strong>${stats[k]} ${stats[k] === base[k] ? '' : stats[k] > base[k] ? '↑' : '↓'}</strong></div>`
    )
    .join('')
  const extra = items[id].perk
  const locked = !owned && !cost(id)
  bg(0, hall)
  view(
    'gear',
    bar(unit < 0 ? 'Cephanelik' : allies[unit] + ' · Teçhizat') +
      `${resultBar()}<button class="inspect" data-go="study">${icon('helm')} Zırhı 3B incele</button><div class="gear"><div class="strip">${slot.map((v, i) => btn('tab' + i, v, '', 'tab ' + (tab === i ? 'sel' : ''), (unit === 0 && i === 0) || (unit > 0 && i === 3))).join('')}</div><div class="grid">${buttons}</div>
</div>
 <div class="preview"><small>${owned ? 'Envanter' : on ? 'Birlik' : locked ? 'Ganimet' : 'Dükkân'}　/　${slot[tab]}　+${u}</small>
 <h3>${itemName(id)}</h3><p>${statsText(id, s)}</p><p class="perktext">${extra}</p>
 ${unit < 0 ? `<div class="stats">${summary}</div>` : `<p>${roles[unit]} · Sv ${s.training[unit] + 1}</p>`}
 ${tab === 1 && unit < 0 && owned && !on ? btn('reserve', s.spare === id ? 'Yedek zırhın' : 'Yedeğe ayır', 'swap', 'secondary', s.spare === id) : ''}
 ${tab === 2 && unit < 0 ? btn('helmet', s.helmet ? 'Miğferi gizle' : 'Miğferi göster', 'helm') : ''}</div>
 <div class="nav"><small class="push">EKİPMAN　${s.owned.length} / ${catalog.length}</small>${owned ? btn('upgrade', u === 5 ? 'Son Kademe' : 'Geliştir · ' + (u + 1) + ' cevher', 'hammer', 'secondary', u === 5) : ''}${btn('equip', on ? 'Kuşanıldı' : owned ? 'Kuşan' : locked ? whereFrom(id) : 'Satın Al · ' + cost(id), owned ? 'shield' : locked ? 'lock' : 'coin', 'action' + (locked ? ' long' : ''), on || locked)}</div>`
  )
  model(
    outfit,
    unit < 0 ? s.face : faces[unit],
    unit < 0 ? s.helmet || (tab === 2 && !on) : tab === 2 || (!!s.kits[unit] && type(outfit[2]) !== 13),
    tab === 3,
    [3, 7].includes(outfit[0]) ? 594 : 623
  )
  paintIcons()
}
function team() {
  bg(0, hall)
  const lvl = s.training[friend],
    active = s.squad.includes(friend),
    need = friend * 3,
    set = squadGear(s, friend)
  view(
    'team',
    bar('Birliğim') +
      `<div class="team">${allies.map((name, i) => btn('pick' + i, `<canvas data-face="${faces[i]}" width="120" height="120"></canvas><div>${name}<small>${roles[i]} · SV ${1 + s.training[i]}</small></div><span>${s.squad.includes(i) ? 'Birlikte' : s.cleared < i * 3 ? icon('lock') : ''}</span>`, '', 'mission ' + (i === friend ? 'sel' : ''))).join('')}</div>
 <section class="ally"><small>${roles[friend]}　/　SV ${lvl + 1}</small><h2>${allies[friend]}</h2><p>${['Uzaktan ok yağdırır.', 'Ön safta 50 ek canıyla birliğini savunur.', 'Mızrağıyla rakibi uzakta tutar.', 'Ağır baltasıyla ön safta savaşır.'][friend]}</p>
 ${s.cleared < need ? '<p>' + need + '. görevi tamamla.</p>' : btn('recruit', active ? 'Yedeğe Al' : 'Birliğe Kat', 'team', 'action', active && s.squad.length === 1) + btn('outfit', 'Ekipman seç', 'helm') + btn('train', lvl === 8 ? 'Usta' : 'Eğit · ' + (75 + lvl * 45), 'coin', 'secondary', lvl === 8)}</section>
 <div class="nav"><p class="push">İlk yoldaşın birlik savaşına, ikisi de kuşatmaya ve kuleye gelir.</p>${btn('back', 'Tamam', 'check')}</div>`
  )
  model(set, faces[friend], !!s.kits[friend] && type(set[2]) !== 13, !friend, 618)
  paintIcons()
}
function dialog(key, tag, heading, body) {
  view(
    key,
    `<div class="veil"><div class="modal"><small>${tag}</small><h2>${heading}</h2>${body}</div></div>`
  )
}
function talent() {
  back = 'campaign'
  bg(0, 'linear-gradient(#080e18e3,#060b15df)')
  view(
    'talent',
    bar('Ustalık') +
      `<div class="trees">${talents
        .map(
          ([label, ic, perks], i) => `<section>
 <h3>${icon(ic)} ${label}</h3>
 ${perks.map((v, j) => btn('learn' + i, '<div><small>KADEME ' + (j + 1) + '</small><div>' + v + '</div></div>', s.tree[i] > j ? 'check' : s.tree[i] === j ? 'next' : 'lock', 'mission ' + (s.tree[i] > j ? 'sel' : ''), s.tree[i] !== j || !points(s))).join('')}</section>`
        )
        .join('')}</div>
 <div class="nav"><p class="push"><strong>${points(s)} puan</strong>　Her 3 yeni görevde bir puan kazan. En fazla 6 puan.</p>${btn('respec', 'Puanları Geri Al', 'swap')}${btn('back', 'Sefer', 'flag', 'action')}</div>`
  )
}
function tower() {
  bg(5, 'linear-gradient(#0a112478,#080c1882)')
  dialog(
    'tower',
    'REKOR　/　' + s.best + ' KAT',
    'Sonsuz Kule',
    `<p>Her katta iki canın var. Her katın sonunda altın ve cevher kazanırsın.</p><div class="row">${btn('title', 'Geri', 'back')}${btn('endless', 'Kuleye Gir', 'tower', 'action')}</div>`
  )
}
function info(tutorial = false) {
  const entries = mobile
    ? [
        ['Sol çubuk', 'Hareket ve aşağı inme'],
        ['Ok ↑', 'Zıpla'],
        ['Kılıç', 'Saldır'],
        ['Çift kılıç', 'Ağır saldırı'],
        ['Kalkan', 'Basılı tut ve savun'],
        ['Çift ok', 'Kaçış'],
        ['⇄', 'Silah değiştir'],

        ['Zırh', 'Yedeği kuşan'],
        ['Hançer', 'Hançer fırlat'],
        ['Bayrak', 'Takım emri'],
      ]
    : [
        ['A D', 'Hareket'],
        ['W / S', 'Zıpla / aşağı in'],
        ['Sol tık / J', 'Saldırı'],
        ['Sağ tık / K', 'Blok'],
        ['E', 'Ağır saldırı'],
        ['Boşluk', 'Kaçış'],
        ['Q', 'Silah değiştir'],

        ['T', 'Takım emri'],
        ['B', 'Yedek zırh'],
        ['G', 'Hançer fırlat'],
      ]
  dialog(
    tutorial ? 'tutorial' : 'help',
    'SAVAŞ REHBERİ',
    'Kalkan ve Çelik',
    `<div class="help">${entries.map(([k, t]) => '<div><kbd>' + k + '</kbd>' + t + '</div>').join('')}</div><p>${mobile ? 'En yakın düşmana otomatik nişan alırsın.' : 'Fareyle nişan al veya J ile en yakın düşmana saldır.'} Her mevziyi temizle ve sancağa yürü. Üst yola zıplayarak çık, aşağı basarak in.</p><div class="row">${btn(tutorial ? 'begin' : 'dismiss', tutorial ? 'Hazırım' : 'Anladım', 'check', 'action')}</div>`
  )
}
function settings() {
  dialog(
    'settings',
    'IRONBOUND',
    'Ayarlar',
    `<div class="stacked">${[
      ['music', 'Müzik'],
      ['fx', 'Efektler'],
    ]
      .map(
        ([k, t]) =>
          `<div class="setting">${t}<input aria-label="${t}" data-setting="${k}" type="range" value="${Math.round(s[k] * 100)}"><b>${Math.round(s[k] * 100)}%</b></div>`
      )
      .join(
        ''
      )}${btn('shake', 'Kamera sarsıntısı　' + (s.shake ? 'Açık' : 'Kapalı'))}${btn('controls', 'Dokunmatik tuşlar　' + (mobile ? 'Açık' : 'Kapalı'))}${btn('dismiss', 'Tamam', 'check', 'action')}</div>`
  )
}
function pause() {
  resetInput()
  sound.levels(true)
  dialog(
    'pause',
    '♫　' + tracks[battle.map],
    'Duraklatıldı',
    `<div class="stacked">${btn('resume', 'Devam Et', 'play', 'action')}${btn('full', 'Tam ekran', 'full')}${btn('help', 'Nasıl Oynanır?', 'book')}${btn('settings', 'Ayarlar', 'settings')}${btn('quit', 'Savaştan Çık', 'back')}</div>`
  )
}
function camp() {
  dialog(
    'rest',
    'KAT ' + battle.floor + ' TAMAMLANDI',
    'Dinlenme noktası',
    `<p>Kat ödülün　+${after.coins} altın · +${after.ore} cevher</p>${after.loot != null ? `<p class="trophy">${icon('gem')} Yeni ganimet: ${itemName(after.loot)}</p>` : ''}<div class="row">${btn('leaveTower', 'Cephaneliğe dön', 'back')}${btn('climb', 'Sonraki kat', 'tower', 'action')}</div>`
  )
}
function openGear(id) {
  selectedItem = id
  tab = category(id)
  gear()
}
function finish() {
  const b = battle
  const resting = b.pending === 'rest'
  const won = resting || b.pending === 'win'
  // Every tower floor is paid once. Leaving camp only opens the inventory.
  after = reward(s, b.n, {
    won,
    hp: b.player.hp / b.player.max,
    deaths: b.deaths,
    floor: b.floor,
    kills: b.kills - b.floorKills,
    time: b.time - b.floorStart,
  })
  back = after.end ? 'title' : 'campaign'
  unit = -1
  if (!after.end) selected = won ? Math.min(29, b.n + 1) : b.n
  if (!resting) battle = null
  sound.levels()
  commit()
  if (resting) {
    if (after.loot != null) sound.fx('loot')
    return camp()
  }
  if (after.loot != null) {
    sound.fx('loot')
    toast('Yeni ganimet　·　' + itemName(after.loot))
  }
  openGear(after.loot ?? s.gear[0])
}
function resultBar() {
  if (!after) return ''
  const r = after
  return `<div class="spoils"><strong>${r.end ? 'Kat ' + r.floor : r.won ? 'Zafer  ' + '★'.repeat(r.stars) : 'Yenilgi'}</strong><span>${r.kills} rakip　·　${r.time} sn　·　+${r.coins} altın　·　+${r.ore} cevher</span></div>
 <div class="nextmission">${btn('advance', r.end ? 'Ana menü' : r.won && r.n < 29 ? 'Sonraki bölüm' : r.won ? 'Sefere dön' : 'Tekrar dene', r.won ? 'next' : 'swap')}</div>`
}
function launch(n) {
  battle = new Battle(s, n)
  if (s.tutorial) {
    bg(battle.map + 1, 'linear-gradient(#080e16bb,#0a1017af)')
    info(true)
  } else resume()
}
function resume() {
  s.tutorial = false
  commit()
  sound.levels()
  sound.play(battle.map)
  const touch = (id, ic, x, y, cl = '') =>
    `<button class="${cl}" data-input="${id}" style="right:${x}px;bottom:${y}px">${icon(ic)}<b></b></button>`
  view(
    'combat',
    `<button class="square" id="expand" aria-label="Tam ekran" data-go="full">${icon('full')}</button><button class="square" id="pause" aria-label="Duraklat" data-go="pause">${icon('pause')}</button>` +
      (mobile
        ? `<div class="touch"><div class="stick" id="stick"><i></i></div>
 ${touch('attack', 'sword', 41, 35, 'mainhit')}${touch('jump', 'jump', 47, 178)}${touch('block', 'shield', 188, 29)}${touch('heavy', 'crossed', 166, 150)}${touch('dash', 'dash', 284, 124)}${battle.mode === 3 ? '' : touch('swap', 'swap', 902, 22) + touch('throw', 'sword', 321, 22)}${[1, 4, 6].includes(battle.mode) ? touch('order', 'flag', 675, 74) : ''}${touch('armor', 'helm', 793, 25)}
 </div>`
        : '')
  )
  frameTime = performance.now()
}
function touchCounts() {
  const put = (id, value) => {
    let el = ui.querySelector('[data-input="' + id + '"] b')
    if (el && el.textContent !== value) el.textContent = value
  }
  put('armor', battle.player.gearCd ? 'Bekle' : 'Zırh')
  put('throw', battle.player.throwCd ? Math.ceil(battle.player.throwCd) + ' sn' : 'Hançer')
  put('swap', battle.player.bow ? 'Silah' : 'Yay')
  put('order', ['Serbest', 'Koru', 'Hedef'][battle.command])
}
const views = {
  study: sculpture,
  title,
  campaign,
  gear,
  team,
  tower,
  pause,
  result: campaign,
  album,
  talent,
}
function action(id) {
  sound.unlock()
  sound.fx('ui')
  if (id === 'full') {
    if (document.fullscreenElement) {
      document.exitFullscreen()
      return
    }
    if (parent !== window) {
      parent.postMessage({ slopsStage: 'toggle' }, '*')
      if (!embeddedHost && document.fullscreenEnabled)
        document.documentElement
          .requestFullscreen()
          .catch(() => toast('Tam ekran için uygulamanın güncel sürümünü kullan.'))
    } else if (document.fullscreenEnabled)
      document.documentElement.requestFullscreen().catch(() => toast('Tarayıcın tam ekranı açamadı.'))
    else toast('Tam ekran için tarayıcı menüsünü kullan.')
    return
  }
  if (id === 'study' || id === 'spinL' || id === 'spinR') {
    angle = (angle + (id === 'spinL' ? 7 : id === 'spinR' ? 1 : 0)) % 8
    return sculpture()
  }
  if (id === 'gearReturn' || (id === 'back' && scene === 'study')) return gear()
  if (id === 'climb') {
    after = null
    battle.advance()
    return resume()
  }
  if (id === 'leaveTower') {
    battle = null
    return openGear(s.gear[0])
  }
  if (id === 'advance' && after) {
    const r = after
    after = null
    if (r.end) return title()
    if (!r.won) return launch(r.n)
    return campaign()
  }
  if (id === 'mute') {
    if (s.music) prevMusic = s.music
    s.music = s.music ? 0 : prevMusic
    commit()
    title()
    return
  }
  if (id === 'back') {
    if (scene === 'gear' && unit >= 0) {
      unit = -1
      return team()
    }
    return views[back]()
  }
  if (id === 'dismiss') return views[modalReturn]()
  if (id === 'pause') return pause()
  if (id === 'resume' || id === 'begin') return resume()
  if (id === 'quit') return battle.n === 30 ? title() : campaign()
  if (id === 'help' || id === 'settings') {
    modalReturn = scene
    return id === 'help' ? info() : settings()
  }
  if (id === 'shake' || id === 'controls') {
    if (id === 'shake') s.shake = !s.shake
    else mobile = !mobile
    commit()
    settings()
    return
  }
  if (id === 'title') return title()
  if (id === 'album') {
    albumIndex = 0
    return album()
  }
  if (id === 'silence') {
    if (s.music) prevMusic = s.music
    s.music = s.music ? 0 : prevMusic
    commit()
    return album()
  }
  if (id.startsWith('song') || id.endsWith('Song')) {
    albumIndex = id.startsWith('song')
      ? Number(id.slice(4))
      : (albumIndex + (id === 'prevSong' ? 4 : 1)) % 5
    return album()
  }
  if (id === 'tower') return tower()
  if (id === 'expert') {
    s.expert = !s.expert
    commit()
    campaign()
    toast(s.expert ? 'Usta • Güçlü rakipler ve %60 fazla altın' : 'Normal zorluk')
    return
  }
  if (id === 'endless') return launch(30)
  if (id === 'fight') return launch(selected)
  if (id === 'retry') return launch(battle.n)
  const i = Number(id.match(/[0-9]+/)?.[0] || 0)
  if (id === 'campaign') {
    if (scene === 'title') selected = Math.min(29, s.cleared)
    return campaign()
  }
  if (id === 'next' || id === 'prev') {
    selected = 6 * (chapter(selected) + (id === 'next' ? 1 : -1))
    return campaign()
  }
  if (/^n\d/.test(id)) {
    selected = i
    return campaign()
  }
  if (id === 'talent') return talent()
  if (id === 'respec') {
    s.tree = [0, 0, 0]
    commit()
    return talent()
  }
  if (id.startsWith('learn')) {
    if (points(s) > 0 && s.tree[i] < 3) {
      s.tree[i]++
      sound.fx('equip')
      commit()
    }
    return talent()
  }
  if (id.startsWith('face')) {
    s.face = i
    s.helmet = false
    commit()
    return title()
  }
  if (id === 'helmet') {
    s.helmet = !s.helmet
    selectedItem = s.gear[2]
    commit()
    return gear()
  }
  if (id === 'reserve') {
    s.spare = selectedItem
    commit()
    return gear()
  }
  if (id === 'outfit' || id.startsWith('slot')) {
    unit = id === 'outfit' ? friend : -1
    tab = unit === 0 ? 3 : i
    selectedItem = currentSet()[tab]
    return gear()
  }
  if (id === 'gear' || id === 'team') {
    unit = -1
    back = scene
    tab = 0
    selectedItem = s.gear[0]
    return views[id]()
  }
  if (id.startsWith('pick')) {
    friend = i
    return team()
  }
  if (id === 'recruit') {
    if (s.squad.includes(friend)) {
      if (s.squad.length > 1) s.squad = s.squad.filter((i) => i !== friend)
    } else if (s.squad.length >= 2) return toast('Önce bir yoldaşını yedeğe al.')
    else s.squad.push(friend)
    commit()
    return team()
  }
  if (id === 'train') {
    const price = 75 + s.training[friend] * 45
    if (s.coins < price) return toast('Yeterli altının yok.')
    s.training[friend]++
    s.coins -= price
    commit()
    team()
    toast('+16 Can　+3 Hasar')
    return
  }
  if (id.startsWith('tab')) {
    tab = i
    selectedItem = currentSet()[i]
    return gear()
  }
  if (id.startsWith('item')) {
    if (!catalog.includes(i) || category(i) !== tab) return
    selectedItem = i
    return gear()
  }
  if (id === 'equip') {
    if (!s.owned.includes(selectedItem)) {
      if (!cost(selectedItem)) return toast(whereFrom(selectedItem))
      const price = cost(selectedItem)
      if (s.coins < price) return toast('Yeterli altının yok.')
      s.coins -= price
      s.owned.push(selectedItem)
    }
    if (unit < 0) {
      if (tab === 1 && s.spare === selectedItem) s.spare = s.gear[1]
      if (tab === 2) s.helmet = true
      s.gear[tab] = selectedItem
    } else {
      const set = currentSet().slice()
      set[tab] = selectedItem
      s.kits[unit] = set
    }
    sound.fx('equip')
    commit()
    gear()
    toast('Kuşanıldı　·　' + itemName(selectedItem))
    return
  }
  if (id === 'upgrade') {
    let v = (s.up[selectedItem] || 0) + 1
    if (v > 5 || !s.owned.includes(selectedItem)) return
    if (s.ore < v) return toast('Görevlerden daha fazla cevher kazan.')
    s.up[selectedItem] = v
    s.ore -= v
    commit()
    gear()
    sound.fx('equip')
    return
  }
}
ui.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]')
  if (b && !b.disabled) action(b.dataset.go)
})
ui.addEventListener('input', (e) => {
  const k = e.target.dataset.setting
  if (k) {
    s[k] = +e.target.value / 100
    e.target.nextElementSibling.textContent = e.target.value + '%'
    sound.levels(modalReturn === 'pause')
    commit()
  }
})
function position(e) {
  const x = e.clientX - innerWidth / 2,
    y = e.clientY - innerHeight / 2
  return { x: $('scene').width / 2 + (rot ? y : x) / scale, y: 360 + (rot ? -x : y) / scale }
}
let stickId = -1
function stick(e) {
  const { x, y } = position(e),
    dx = clamp(x - 152, -65, 65),
    dy = clamp(y - 597, -65, 65)
  if ($('stick')) $('stick').firstChild.style.transform = `translate(${dx}px,${dy}px)`
  keys.set(stickId, dx < -14 ? 'left' : dx > 14 ? 'right' : 'idle')
  if (dy > 51) keys.set('drop', 'down')
  else keys.delete('drop')
}
const press = (id, key) => {
  keys.set(id, key)
  taps.add(key)
}
ui.addEventListener('pointerdown', (e) => {
  if (scene !== 'combat' || e.target.closest('[data-go]')) return
  e.preventDefault()
  let b = e.target.closest('[data-input]')
  if (e.target.id === 'stick') {
    stickId = e.pointerId
    stick(e)
  } else if (b) {
    b.classList.add('pressed')
    press(e.pointerId, b.dataset.input)
  } else if (e.pointerType === 'mouse') {
    aim = position(e)
    press(e.pointerId, e.button === 2 ? 'block' : 'attack')
  } else return
  e.target.setPointerCapture(e.pointerId)
})
ui.addEventListener('pointermove', (e) => {
  if (scene !== 'combat') return
  if (e.pointerId === stickId) stick(e)
  else if (e.pointerType === 'mouse') aim = position(e)
})
function release(e) {
  keys.delete(e.pointerId)
  e.target.classList?.remove('pressed')
  if (stickId === e.pointerId) {
    stickId = -1
    keys.delete('drop')
    if ($('stick')) $('stick').firstChild.style.transform = ''
  }
}
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) ui.addEventListener(ev, release)
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyF' && !e.repeat && scene === 'combat') {
    action('full')
    return
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault()
    if (e.repeat) return
    if (scene === 'combat') pause()
    else if (scene === 'pause') resume()
    else if (scene === 'settings' || scene === 'help') views[modalReturn]()
    else if (scene === 'study') gear()
    else if (['campaign', 'gear', 'team', 'tower', 'album', 'talent'].includes(scene)) action('back')
    return
  }
  if (scene !== 'combat') {
    if (e.code === 'Enter' && !e.repeat && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault()
      ui.querySelector('.action')?.click()
    }
    return
  }
  const key = bindings[e.code]
  if (key) {
    e.preventDefault()
    if (!e.repeat) {
      if (e.code === 'KeyJ') aim = null
      press(e.code, key)
    }
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  if (scene === 'combat') pause()
  resetInput()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && scene === 'combat') pause()
})
let acc = 0
function frame(now) {
  let dt = clamp((now - frameTime) / 1000, 0, 0.06)
  frameTime = now
  if (scene === 'combat') {
    // The last blow of a wave lands in slow motion.
    acc += dt * (battle.slowmo > 0 ? 0.32 : 1)
    while (acc >= 1 / 90 && !battle.pending) {
      battle.tick(1 / 90, input)
      acc -= 1 / 90
    }
    paint(battle, now * 0.001, mobile, aim)
    if (mobile) touchCounts()
    if (battle.pending) {
      acc = 0
      finish()
    }
  } else if (!['pause', 'result', 'rest'].includes(scene) && now - menuTime > 40) {
    menuTime = now
    menu(now * 0.001, actor, actors, screenMap)
  }
  requestAnimationFrame(frame)
}
sound.setup(s)
title()
requestAnimationFrame(frame)
