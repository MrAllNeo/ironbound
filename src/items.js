// Bütün ekipman ve sayıları burada. Bir şey güçlü ya da zayıf geliyorsa önce bu dosyayı değiştir.
// slot: 0 silah, 1 zırh, 2 miğfer, 3 yay, 4 fırlatmalık. tier: dükkânda açılma kademesi.
//
// Hasar türü zırh türüne karşı çalışır:
//   kesici  hafif zırha +%15
//   ezici   korumanın dörtte üçünü yok sayar, ağır zırha ayrıca +%15
//   delici  korumanın üçte birini yok sayar
export const slots = ['Silah', 'Zırh', 'Miğfer', 'Yay', 'Fırlat']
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
  2: { slot: 0, tier: 3, price: 760, name: 'Savaş çekici', kind: 'ezici', damage: 46, rate: 0.6, reach: 106,
    feel: { stop: 0.105, kb: 460, stagger: 0.3, stun: 0.5, heavy: 0.96, whiff: 0.27, breaks: 2.2, shake: 12 },
    perk: 'Ağır vuruş yeri sarsar, çevredeki herkesi savurur.' },
  6: { slot: 0, tier: 3, price: 820, name: 'Büyük kılıç', kind: 'kesici', damage: 43, rate: 0.57, reach: 142,
    feel: { stop: 0.08, kb: 380, stagger: 0.25, stun: 0.45, heavy: 0.92, whiff: 0.24, breaks: 1.5, shake: 10 },
    perk: 'Ağır vuruşa başladıysan darbe yesen de durmazsın.' },
  7: { slot: 0, tier: 4, price: 1500, name: 'Tırpan', kind: 'kesici', damage: 34, rate: 0.47, reach: 140,
    feel: { stop: 0.065, kb: -240, stagger: 0.24, stun: 0.42, heavy: 0.84, whiff: 0.18, breaks: 1.1, shake: 7 },
    perk: 'Rakibi kendine çeker. Öldürünce %20 can.' },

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

  // head: kafa vuruşundan korunma
  13: { slot: 2, tier: 1, price: 0, name: 'Miğfer', hp: 8, stamina: 10, head: 0.2, perk: 'Kafaya gelen oku biraz yumuşatır.' },
  16: { slot: 2, tier: 1, price: 140, name: 'Başlık', hp: 0, stamina: 35, head: 0, perk: 'Çok enerji, sıfır koruma.' },
  14: { slot: 2, tier: 2, price: 320, name: 'Boynuzlu miğfer', hp: 12, stamina: 5, head: 0.25, perk: 'Ağır vuruşların %15 güçlü.' },
  15: { slot: 2, tier: 3, price: 650, name: 'Kral tacı', hp: 6, stamina: 20, head: 0.05, perk: 'Öldürme başına %50 fazla altın.' },
  30: { slot: 2, tier: 4, price: 1100, name: 'Kül miğferi', hp: 16, stamina: 12, head: 0.45, perk: 'En iyi kafa koruması.' },

  // draw: tam gerilme süresi, velocity: tam gerilmiş okun hızı
  17: { slot: 3, tier: 1, price: 0, name: 'Kısa yay', kind: 'delici', damage: 27, draw: 0.5, velocity: 1380, perk: 'Çabuk gerilir.' },
  18: { slot: 3, tier: 2, price: 400, name: 'Uzun yay', kind: 'delici', damage: 38, draw: 0.78, velocity: 1620, perk: 'Kafadan vurursan çoğunu tek atar.' },
  19: { slot: 3, tier: 3, price: 760, name: 'Ak yay', kind: 'delici', damage: 33, draw: 0.58, velocity: 1980, flat: true, perk: 'Ok neredeyse dümdüz gider.' },
  23: { slot: 3, tier: 4, price: 1400, name: 'Kızıl yay', kind: 'delici', damage: 52, draw: 0.9, velocity: 1700, pierce: 1, perk: 'Ok rakibi delip arkadakine geçer.' },

  40: { slot: 4, tier: 1, price: 0, name: 'Kunai', kind: 'delici', damage: 17, ammo: 3, reload: 2.2, velocity: 1150, perk: 'Üç tane, hızlı ve düz.' },
  41: { slot: 4, tier: 2, price: 320, name: 'Fırlatma baltası', kind: 'ezici', damage: 36, ammo: 1, reload: 3.6, velocity: 880, perk: 'Kavisli gider, sersemletir.' },
  42: { slot: 4, tier: 3, price: 680, name: 'Bumerang', kind: 'kesici', damage: 22, ammo: 1, reload: 1.1, velocity: 980, perk: 'Gidip döner, iki kez vurabilir.' },
}
export const catalog = Object.keys(items).map(Number)
export const starters = [0, 8, 9, 13, 17, 40]
export const bySlot = (slot) => catalog.filter((i) => items[i].slot === slot).sort((a, b) => items[a].tier - items[b].tier || items[a].price - items[b].price)
export const MAXUP = 3
export const upCost = (id, level) => Math.round((90 + items[id].price * 0.28) * (level + 1) / 10) * 10
// Geliştirme her seviyede ana istatistiği %7 artırır.
export const boost = (up = 0) => 1 + 0.07 * up

// Atlastaki parçalar
export const looks = {
  8: { torso: 't0', limbs: 0, shield: 'g5', wood: true },
  9: { torso: 't1', limbs: 6, shield: 'g6' },
  10: { torso: 't1', limbs: 6, shield: 'g6', tint: '#5d5a68' },
  11: { torso: 't2', limbs: 6, shield: 'g7' },
  12: { torso: 't3', limbs: 0, shield: 'g5', wood: true },
  20: { torso: 't0', limbs: 0, shield: 'g5', tint: '#bf7f80', wood: true },
  21: { torso: 't5', limbs: 6, shield: 'g9' },
  22: { torso: 't4', limbs: 6, shield: 'g8' },
}
export const helmets = { 13: 'g0', 14: 'g1', 15: 'g2', 16: 'g3', 30: 'g4' }
export const bows = { 17: ['b0', 61], 18: ['b0', 76], 19: ['b1', 68], 23: ['b2', 74] }

// İki elli silahta kalkan sırta geçer: önün açık, arkan korunur.
export const twoHanded = new Set([2, 6, 7])
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
// gear: [silah, zırh, miğfer, yay, fırlatmalık]
export function fighterStats(gear, up = {}) {
  const [w, a, h, b, t] = gear.map((id) => items[id])
  const k = gear.map((id) => boost(up[id]))
  return {
    hp: Math.round(100 + (a.hp + 12 * (k[1] - 1) / 0.07 * 0.6) + h.hp * k[2]),
    guard: Math.min(0.5, a.guard + 0.02 * ((k[1] - 1) / 0.07)),
    head: h.head,
    speed: a.speed * (gear[0] === 5 ? 1.06 : 1),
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
  }
}
