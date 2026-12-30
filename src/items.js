// Bütün ekipman ve sayıları burada. Bir şey güçlü ya da zayıf geliyorsa önce bu dosyayı değiştir.
// slot: 0 silah, 1 zırh, 2 miğfer, 3 yay, 4 fırlatmalık. tier: dükkânda açılma kademesi.
//
// Hasar türü zırh türüne karşı çalışır:
//   kesici  hafif zırha +%15
//   ezici   korumanın dörtte üçünü yok sayar, ağır zırha ayrıca +%15
//   delici  korumanın üçte birini yok sayar
export const slots = ['Silah', 'Zırh', 'Miğfer', 'Yay', 'Fırlat', 'Kalkan']
export const kinds = { kesici: 'Kesici', ezici: 'Ezici', delici: 'Delici' }
export const classes = { hafif: 'Hafif', orta: 'Orta', agir: 'Ağır' }
export const items = {
  // stop: temas donması, kb: savurma, stagger/stun: sersemletme, heavy: ağır vuruş süresi, whiff: ıskalama bedeli
  0: { slot: 0, tier: 1, price: 0, name: 'Kılıç', kind: 'kesici', damage: 25, rate: 0.36, reach: 112,
    feel: { stop: 0.05, kb: 260, stagger: 0.17, stun: 0.34, heavy: 0.7, whiff: 0.08, breaks: 1, shake: 5 },
    perk: 'Üçüncü vuruş uzun bir saplamadır, %40 fazla vurur.' },
  5: { slot: 0, tier: 1, price: 150, name: 'Hançer', kind: 'delici', damage: 18, rate: 0.23, reach: 90,
    feel: { stop: 0.025, kb: 110, stagger: 0.12, stun: 0.24, heavy: 0.48, whiff: 0.03, breaks: 0.6, shake: 3 },
    perk: 'Arkadan iki kat vurur. Elindeyken %6 hızlı koşarsın.' },
  1: { slot: 0, tier: 1, price: 220, name: 'Balta', kind: 'ezici', damage: 33, rate: 0.49, reach: 108,
    feel: { stop: 0.08, kb: 330, stagger: 0.24, stun: 0.55, heavy: 0.84, whiff: 0.2, breaks: 1.5, shake: 8 },
    perk: 'Ağır vuruşu uzun sersemletir, kalkanı çabuk kırar.' },
  3: { slot: 0, tier: 2, price: 380, name: 'Mızrak', kind: 'delici', damage: 26, rate: 0.4, reach: 158,
    feel: { stop: 0.045, kb: 400, stagger: 0.17, stun: 0.3, heavy: 0.74, whiff: 0.13, breaks: 0.9, shake: 4 },
    perk: 'En uzun menzil, iter. Dibine girene %30 az vurur.' },
  4: { slot: 0, tier: 2, price: 420, name: 'Eğri kılıç', kind: 'kesici', damage: 19, rate: 0.29, reach: 110,
    feel: { stop: 0.035, kb: 170, stagger: 0.15, stun: 0.28, heavy: 0.6, whiff: 0.06, breaks: 0.8, shake: 4 },
    perk: 'İsabet ettikçe hızlanır, ıskalayınca ritim bozulur.' },
  2: { slot: 0, tier: 3, price: 760, name: 'Savaş çekici', kind: 'ezici', damage: 48, rate: 0.6, reach: 106,
    feel: { stop: 0.105, kb: 460, stagger: 0.3, stun: 0.5, heavy: 0.96, whiff: 0.27, breaks: 2.2, shake: 12 },
    perk: 'Ağır vuruş yeri sarsar, çevredeki herkesi savurur.' },
  6: { slot: 0, tier: 3, price: 820, name: 'Büyük kılıç', kind: 'kesici', damage: 45, rate: 0.57, reach: 142,
    feel: { stop: 0.08, kb: 380, stagger: 0.25, stun: 0.45, heavy: 0.92, whiff: 0.24, breaks: 1.5, shake: 10 },
    perk: 'Ağır vuruşa başladıysan darbe yesen de durmazsın.' },
  7: { slot: 0, tier: 4, price: 1500, name: 'Tırpan', kind: 'kesici', damage: 34, rate: 0.47, reach: 140,
    feel: { stop: 0.065, kb: -240, stagger: 0.24, stun: 0.42, heavy: 0.84, whiff: 0.18, breaks: 1.1, shake: 7 },
    perk: 'Rakibi kendine çeker. Öldürünce %20 can.' },

  // like: hareketi, sesi ve menzil davranışı hangi silaha benziyor. dot: zamanla işleyen hasar.
  62: { slot: 0, tier: 2, price: 460, name: 'Gürz', kind: 'ezici', like: 1, damage: 30, rate: 0.43, reach: 100,
    feel: { stop: 0.075, kb: 300, stagger: 0.24, stun: 0.5, heavy: 0.8, whiff: 0.17, breaks: 1.7, shake: 7 },
    perk: 'Sersemlemiş rakibe %35 fazla vurur.' },
  63: { slot: 0, tier: 2, price: 520, name: 'Zehir hançeri', kind: 'delici', like: 5, damage: 14, rate: 0.23, reach: 90, dot: ['zehir', 5, 4],
    feel: { stop: 0.025, kb: 100, stagger: 0.12, stun: 0.24, heavy: 0.48, whiff: 0.03, breaks: 0.6, shake: 3 },
    perk: 'Her isabet 4 saniye zehirler.' },
  61: { slot: 0, tier: 3, price: 880, name: 'Teber', kind: 'kesici', like: 6, damage: 42, rate: 0.59, reach: 164,
    feel: { stop: 0.075, kb: 340, stagger: 0.24, stun: 0.42, heavy: 0.94, whiff: 0.24, breaks: 1.4, shake: 8 },
    perk: 'Kalkana takılsa bile hasarın %35’i geçer.' },
  64: { slot: 0, tier: 4, price: 0, trophy: 6, name: 'Kül kılıcı', kind: 'kesici', like: 0, damage: 25, rate: 0.36, reach: 114, dot: ['yan', 7, 3],
    feel: { stop: 0.05, kb: 260, stagger: 0.17, stun: 0.34, heavy: 0.7, whiff: 0.08, breaks: 1, shake: 5 },
    perk: 'Ağır vuruş rakibi 3 saniye yakar. Üçüncü vuruş saplamadır.' },
  60: { slot: 0, tier: 4, price: 0, trophy: 2, name: 'Çift ağızlı balta', kind: 'ezici', like: 1, damage: 44, rate: 0.63, reach: 114,
    feel: { stop: 0.1, kb: 420, stagger: 0.3, stun: 0.55, heavy: 0.98, whiff: 0.28, breaks: 2, shake: 11 },
    perk: 'Ağır vuruş önündeki ve arkandaki herkesi biçer.' },
  65: { slot: 0, tier: 3, price: 0, trophy: 1, name: 'Gölge kılıcı', kind: 'kesici', like: 4, damage: 19, rate: 0.3, reach: 110,
    feel: { stop: 0.035, kb: 170, stagger: 0.15, stun: 0.28, heavy: 0.6, whiff: 0.06, breaks: 0.8, shake: 4 },
    perk: 'Kaçıştan hemen sonraki vuruş %80 güçlü.' },
  66: { slot: 0, tier: 4, price: 0, trophy: 3, name: 'Buz mızrağı', kind: 'delici', like: 3, damage: 27, rate: 0.4, reach: 158,
    feel: { stop: 0.045, kb: 300, stagger: 0.17, stun: 0.32, heavy: 0.74, whiff: 0.13, breaks: 0.9, shake: 4 },
    perk: 'Her isabet yavaşlatır. Dibine girene az vurur.' },

  // hp: ek can, guard: koruma oranı, weight: savrulma direnci, air: çift zıplama
  8: { slot: 1, tier: 1, price: 0, name: 'Deri zırh', cls: 'hafif', hp: 24, guard: 0.08, speed: 330, weight: 1, air: 1,
    perk: 'Çift zıplama. Kaçış ucuz.' },
  9: { slot: 1, tier: 1, price: 0, name: 'Çelik zırh', cls: 'agir', hp: 38, guard: 0.27, speed: 266, weight: 1.45, air: 0,
    perk: 'Sağlam ve dengeli ağır zırh.' },
  12: { slot: 1, tier: 2, price: 430, name: 'Ayaz postu', cls: 'orta', hp: 36, guard: 0.18, speed: 302, weight: 1.2, air: 0,
    perk: 'Yakın vuruşların rakibi yavaşlatır.' },
  10: { slot: 1, tier: 3, price: 780, name: 'Kara Muhafız zırhı', cls: 'agir', hp: 44, guard: 0.29, speed: 262, weight: 1.5, air: 0,
    perk: 'Tam anında bloktan sonra vuruşun %70 güçlü.' },
  22: { slot: 1, tier: 3, price: 850, name: 'Kanatlı zırh', cls: 'orta', hp: 32, guard: 0.15, speed: 318, weight: 1.05, air: 1,
    perk: 'Çift zıplama. Havadan vuruşun %25 güçlü.' },
  20: { slot: 1, tier: 3, price: 900, name: 'Ronin kuşamı', cls: 'hafif', hp: 20, guard: 0.05, speed: 352, weight: 0.9, air: 1,
    perk: 'Çift zıplama. Kaçıştan sonraki vuruş %60 güçlü.' },
  11: { slot: 1, tier: 4, price: 1300, name: 'Örs zırhı', cls: 'agir', hp: 36, guard: 0.25, speed: 224, weight: 2.4, air: 0,
    perk: 'Sersemlemezsin, zor savrulursun. Çok yavaş.' },
  21: { slot: 1, tier: 4, price: 1600, name: 'Taç Yiyen zırhı', cls: 'orta', hp: 42, guard: 0.23, speed: 288, weight: 1.3, air: 0,
    perk: 'Her öldürme %30 can yeniler.' },
  25: { slot: 1, tier: 2, price: 480, name: 'Haydut yeleği', cls: 'hafif', hp: 24, guard: 0.08, speed: 334, weight: 1, air: 1,
    perk: 'Çift zıplama, +1 fırlatmalık, öldürme başına %30 fazla altın.' },
  26: { slot: 1, tier: 3, price: 940, name: 'Kristal zırh', cls: 'orta', hp: 28, guard: 0.16, speed: 296, weight: 1.2, air: 0,
    perk: '3 saniye darbe yemezsen canın yenilenmeye başlar.' },
  24: { slot: 1, tier: 4, price: 0, trophy: 7, name: 'Diken zırhı', cls: 'agir', hp: 36, guard: 0.25, speed: 262, weight: 1.5, air: 0,
    perk: 'Yediğin yakın darbenin %25’i vurana döner.' },

  // head: kafa vuruşundan korunma
  13: { slot: 2, tier: 1, price: 0, name: 'Miğfer', hp: 8, stamina: 10, head: 0.2, perk: 'Kafaya gelen oku biraz yumuşatır.' },
  16: { slot: 2, tier: 1, price: 140, name: 'Başlık', hp: 0, stamina: 35, head: 0, perk: 'Çok enerji, sıfır koruma.' },
  14: { slot: 2, tier: 2, price: 320, name: 'Boynuzlu miğfer', hp: 12, stamina: 5, head: 0.25, perk: 'Ağır vuruşların %15 güçlü.' },
  15: { slot: 2, tier: 3, price: 650, name: 'Kral tacı', hp: 6, stamina: 20, head: 0.05, perk: 'Öldürme başına %50 fazla altın.' },
  30: { slot: 2, tier: 4, price: 1100, name: 'Kül miğferi', hp: 16, stamina: 12, head: 0.45, perk: 'En iyi kafa koruması.' },
  32: { slot: 2, tier: 2, price: 360, name: 'Gölge başlığı', hp: 4, stamina: 20, head: 0.05, perk: 'Kaçış %35 daha az enerji harcar.' },
  33: { slot: 2, tier: 3, price: 700, name: 'Ayaz boynuzu', hp: 14, stamina: 10, head: 0.25, perk: 'Zehir, yanma ve yavaşlama yarı sürede geçer.' },
  31: { slot: 2, tier: 3, price: 0, trophy: 0, name: 'Muhafız miğferi', hp: 12, stamina: 14, head: 0.35, perk: 'Tam blok için %60 daha fazla zamanın olur.' },

  // draw: tam gerilme süresi, velocity: tam gerilmiş okun hızı
  17: { slot: 3, tier: 1, price: 0, name: 'Kısa yay', kind: 'delici', damage: 27, draw: 0.5, velocity: 1380, perk: 'Çabuk gerilir.' },
  18: { slot: 3, tier: 2, price: 400, name: 'Uzun yay', kind: 'delici', damage: 42, draw: 0.76, velocity: 1620, perk: 'Kafadan vurursan çoğunu tek atar.' },
  19: { slot: 3, tier: 3, price: 760, name: 'Ak yay', kind: 'delici', damage: 33, draw: 0.58, velocity: 1980, flat: true, perk: 'Ok neredeyse dümdüz gider.' },
  23: { slot: 3, tier: 4, price: 1400, name: 'Kızıl yay', kind: 'delici', damage: 57, draw: 0.9, velocity: 1700, pierce: 1, perk: 'Ok rakibi delip arkadakine geçer.' },
  70: { slot: 3, tier: 3, price: 820, name: 'Zehirli yay', kind: 'delici', damage: 25, draw: 0.6, velocity: 1500, dot: ['zehir', 6, 4], perk: 'Ok 4 saniye zehirler.' },
  71: { slot: 3, tier: 4, price: 0, trophy: 5, name: 'Üçleme yayı', kind: 'delici', damage: 17, draw: 0.66, velocity: 1450, arrows: 3, perk: 'Tek atışta üç ok yelpaze gibi açılır.' },

  40: { slot: 4, tier: 1, price: 0, name: 'Kunai', kind: 'delici', damage: 17, ammo: 3, reload: 2.2, velocity: 1150, perk: 'Üç tane, hızlı ve düz.' },
  41: { slot: 4, tier: 2, price: 320, name: 'Fırlatma baltası', kind: 'ezici', damage: 36, ammo: 1, reload: 3.6, velocity: 880, perk: 'Kavisli gider, sersemletir.' },
  42: { slot: 4, tier: 3, price: 680, name: 'Bumerang', kind: 'kesici', damage: 22, ammo: 1, reload: 1.1, velocity: 980, perk: 'Gidip döner, iki kez vurabilir.' },
  43: { slot: 4, tier: 2, price: 360, name: 'Zehirli kunai', kind: 'delici', damage: 8, ammo: 2, reload: 2.6, velocity: 1150, dot: ['zehir', 6, 4], perk: 'Az vurur ama 4 saniye zehirler.' },
  44: { slot: 4, tier: 3, price: 740, name: 'Ateş küpü', kind: 'kesici', damage: 14, ammo: 1, reload: 7, velocity: 780, perk: 'Düştüğü yerde 4 saniye yanan bir alan bırakır.' },

  // low-high: kendiliğinden örttüğü yükseklik (kafa 122 üstü, bacak 50 altı). cost: blok başına enerji çarpanı.
  50: { slot: 5, tier: 1, price: 0, name: 'Tahta kalkan', low: 52, high: 121, cost: 1, pace: 1, wood: true, perk: 'Göğsü örter. İşini görür.' },
  56: { slot: 5, tier: 1, price: 160, name: 'Küçük kalkan', low: 64, high: 114, cost: 0.9, pace: 1.05, perk: 'Az örter ama %5 hızlısın, tam blok penceresi geniştir.' },
  51: { slot: 5, tier: 2, price: 400, name: 'Grifon kalkanı', low: 48, high: 122, cost: 0.8, pace: 1, perk: 'Bloklar daha az enerji yer.' },
  52: { slot: 5, tier: 3, price: 720, name: 'Aslan kalkanı', low: 52, high: 121, cost: 0.95, pace: 1, perk: 'Bloktan sonraki 1,5 saniye %25 sert vurursun.' },
  55: { slot: 5, tier: 3, price: 800, name: 'Kule kalkanı', low: 12, high: 124, cost: 0.85, pace: 0.9, perk: 'Bacakları da örter. %10 yavaşlatır.' },
  53: { slot: 5, tier: 4, price: 1250, name: 'Kanatlı kalkan', low: 48, high: 124, cost: 0.9, pace: 1.02, perk: 'Enerjin %35 daha hızlı dolar.' },
  54: { slot: 5, tier: 4, price: 0, trophy: 4, name: 'Ejder kalkanı', low: 50, high: 123, cost: 0.95, pace: 1, perk: 'Bloklanan yakın darbe vuranı yakar.' },
}
export const catalog = Object.keys(items).map(Number)
export const starters = [0, 8, 9, 13, 17, 40, 50]
export const DEFAULT = [0, 8, 13, 17, 40, 50]
// Hareketi benzeyen silah: çizim eğrisi, ses ve özel vuruş davranışı bundan okunur.
export const like = (w) => items[w].like ?? w
export const bySlot = (slot, trophies = true) => catalog.filter((i) => items[i].slot === slot && (trophies || items[i].trophy == null)).sort((a, b) => items[a].tier - items[b].tier || items[a].price - items[b].price)
export const MAXUP = 3
export const upCost = (id, level) => Math.round((90 + items[id].price * 0.28) * (level + 1) / 10) * 10
// Geliştirme her seviyede ana istatistiği %7 artırır.
export const boost = (up = 0) => 1 + 0.07 * up

// Atlastaki parçalar
export const looks = {
  24: { torso: 't5', limbs: 6, tint: '#c98a5c' },
  25: { torso: 't3', limbs: 0, tint: '#c9a184', wood: true },
  26: { torso: 't1', limbs: 6, tint: '#8fc4ea' },
  8: { torso: 't0', limbs: 0, shield: 'g5', wood: true },
  9: { torso: 't1', limbs: 6, shield: 'g6' },
  10: { torso: 't1', limbs: 6, shield: 'g6', tint: '#5d5a68' },
  11: { torso: 't2', limbs: 6, shield: 'g7' },
  12: { torso: 't3', limbs: 0, shield: 'g5', wood: true },
  20: { torso: 't0', limbs: 0, shield: 'g5', tint: '#bf7f80', wood: true },
  21: { torso: 't5', limbs: 6, shield: 'g9' },
  22: { torso: 't4', limbs: 6, shield: 'g8' },
}
export const helmets = { 13: 'g0', 14: 'g1', 15: 'g2', 16: 'g3', 30: 'g4', 31: 'g0', 32: 'g3', 33: 'g1' }
export const helmetTint = { 31: '#77707f', 32: '#9a7ad0', 33: '#94c6ec' }
// Kalkan görseli ve ekrandaki boyu
export const shields = { 50: ['g5', 62], 51: ['g6', 76], 52: ['g7', 76], 53: ['g8', 78], 54: ['g9', 78], 55: ['g10', 118], 56: ['g11', 46] }
export const bows = { 17: ['b0', 61], 18: ['b0', 76], 19: ['b1', 68], 23: ['b2', 74], 70: ['b4', 74], 71: ['b5', 70] }

// İki elli silahta kalkan sırta geçer: önün açık, arkan korunur.
export const twoHanded = new Set([2, 6, 7, 60, 61])
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
// gear: [silah, zırh, miğfer, yay, fırlatmalık]
export function fighterStats(gear, up = {}) {
  const [w, a, h, b, t, s = items[50]] = gear.map((id) => items[id])
  const k = [0, 1, 2, 3, 4, 5].map((i) => boost(up[gear[i]]))
  return {
    hp: Math.round(100 + (a.hp + 12 * (k[1] - 1) / 0.07 * 0.6) + h.hp * k[2]),
    guard: Math.min(0.5, a.guard + 0.02 * ((k[1] - 1) / 0.07)),
    head: h.head,
    speed: a.speed * (gear[0] === 5 ? 1.06 : 1) * s.pace,
    weight: a.weight,
    air: a.air,
    stamina: 100 + h.stamina * k[2],
    damage: w.damage * k[0],
    rate: w.rate,
    reach: w.reach,
    bow: b.damage * k[3],
    draw: b.draw,
    velocity: b.velocity,
    thrown: t.damage * k[4],
    ammo: t.ammo + (gear[1] === 25 ? 1 : 0),
    shield: s,
    blockCost: s.cost / k[5],
    regen: gear[5] === 53 ? 1.35 : 1,
    dash: gear[2] === 32 ? 0.65 : 1,
    parry: 0.17 * (gear[5] === 56 ? 1.55 : 1) * (gear[2] === 31 ? 1.6 : 1),
    cure: gear[2] === 33 ? 0.5 : 1,
  }
}
