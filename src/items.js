// Every piece of equipment lives here: name, numbers, feel, looks and where it is earned.
// Ids are stable because saves store them. Slots: 0 weapon, 1 armor, 2 helmet, 3 bow.
//
// Weapon feel (tune these first when a hit feels wrong):
//   stop     freeze on contact, seconds        kb      knockback, negative pulls the target in
//   stagger  flinch on a normal hit, seconds   stun    flinch on a heavy hit, seconds
//   heavy    length of the heavy swing         whiff   extra recovery after a miss
//   breaks   shield damage multiplier          shake   camera kick
export const items = {
  0: {
    slot: 0, name: 'Kılıç', damage: 25, rate: 0.39, reach: 107,
    feel: { stop: 0.045, kb: 200, stagger: 0.17, stun: 0.28, heavy: 0.76, whiff: 0.1, breaks: 1, shake: 4 },
    perk: 'Her üçüncü vuruş uzun bir saplamadır ve %45 fazla vurur.',
  },
  1: {
    slot: 0, name: 'Balta', damage: 34, rate: 0.53, reach: 105, price: 130,
    feel: { stop: 0.08, kb: 270, stagger: 0.27, stun: 0.62, heavy: 0.9, whiff: 0.24, breaks: 1.3, shake: 7 },
    perk: 'Ağır darbe uzun sersemletir. Iskalarsan geç toparlanırsın.',
  },
  2: {
    slot: 0, name: 'Savaş çekici', damage: 40, rate: 0.66, reach: 101,
    feel: { stop: 0.105, kb: 360, stagger: 0.32, stun: 0.5, heavy: 1, whiff: 0.3, breaks: 2, shake: 10 },
    perk: 'Ağır darbe yeri sarsar ve iki yandaki rakipleri vurur. Kalkanı çabuk kırar.',
  },
  3: {
    slot: 0, name: 'Mızrak', damage: 23, rate: 0.43, reach: 147, price: 150,
    feel: { stop: 0.04, kb: 330, stagger: 0.16, stun: 0.25, heavy: 0.78, whiff: 0.14, breaks: 0.9, shake: 3 },
    perk: 'Rakibi uzağa iter. Dibine girene %25 az vurur.',
  },
  4: {
    slot: 0, name: 'Eğri kılıç', damage: 21, rate: 0.32, reach: 104,
    feel: { stop: 0.03, kb: 130, stagger: 0.14, stun: 0.24, heavy: 0.66, whiff: 0.08, breaks: 0.8, shake: 3 },
    perk: 'Üst üste isabet ettirdikçe hızlanır. Iskalayınca ritim bozulur.',
  },
  5: {
    slot: 0, name: 'Hançer', damage: 19, rate: 0.26, reach: 86, price: 110,
    feel: { stop: 0.02, kb: 80, stagger: 0.11, stun: 0.2, heavy: 0.52, whiff: 0.04, breaks: 0.6, shake: 2 },
    perk: 'Arkadan %80 fazla vurur. Ağır saldırısı çok hızlıdır.',
  },
  6: {
    slot: 0, name: 'Büyük kılıç', damage: 37, rate: 0.62, reach: 136,
    feel: { stop: 0.075, kb: 300, stagger: 0.26, stun: 0.42, heavy: 0.98, whiff: 0.27, breaks: 1.5, shake: 8 },
    perk: 'Ağır saldırıya başladıysan darbe yesen de sersemlemezsin.',
  },
  7: {
    slot: 0, name: 'Tırpan', damage: 29, rate: 0.52, reach: 134,
    feel: { stop: 0.06, kb: -190, stagger: 0.24, stun: 0.4, heavy: 0.88, whiff: 0.2, breaks: 1, shake: 6 },
    perk: 'Rakibi kendine çeker. Her öldürme canının %5’ini yeniler.',
  },

  8: { slot: 1, name: 'Deri zırh', hp: 32, speed: 292, perk: 'Çift zıplama. Kaçış 6 enerji daha az harcar.' },
  9: { slot: 1, name: 'Çelik zırh', hp: 55, speed: 261, perk: 'Yakın darbeler %15 daha az can götürür.' },
  10: {
    slot: 1, name: 'Kara Muhafız zırhı', hp: 58, speed: 257,
    perk: 'Darbeyi tam anında karşılarsan sonraki vuruşun %60 güçlenir.',
  },
  11: {
    slot: 1, name: 'Örs zırhı', hp: 78, speed: 238,
    perk: 'Ağır darbeler seni sersemletmez. Kaçış 6 enerji daha fazla harcar.',
  },
  12: { slot: 1, name: 'Ayaz postu', hp: 46, speed: 276, perk: 'Yakın vuruşların rakibi yavaşlatır.' },
  20: {
    slot: 1, name: 'Ronin kuşamı', hp: 28, speed: 304,
    perk: 'Çift zıplama. Kaçıştan hemen sonraki vuruşun %70 güçlenir.',
  },
  21: {
    slot: 1, name: 'Taç Yiyen zırhı', hp: 52, speed: 266,
    perk: 'Her öldürme canının %8’ini yeniler. Kalkanın %50 daha çabuk yorulur.',
  },
  22: { slot: 1, name: 'Kanatlı zırh', hp: 42, speed: 284, perk: 'Çift zıplama. Havadayken %35 fazla vurursun.' },

  13: { slot: 2, name: 'Miğfer', hp: 15, stamina: 15, perk: 'Miğfer gizliyken de koruma sağlar.' },
  14: { slot: 2, name: 'Boynuzlu miğfer', hp: 22, stamina: 5, perk: 'Ağır saldırıların %12 daha güçlüdür.' },
  15: { slot: 2, name: 'Kral tacı', hp: 9, stamina: 20, perk: 'Savaşlardan %20 fazla altın kazanırsın.' },
  16: { slot: 2, name: 'Başlık', hp: 8, stamina: 25, price: 120, perk: 'En çok enerjiyi bu verir.' },
  30: { slot: 2, name: 'Kül miğferi', hp: 18, stamina: 12, perk: 'Kritik vuruşların daha ağır yaralar.' },

  17: { slot: 3, name: 'Kısa yay', damage: 18, rate: 0.52, perk: 'Çabuk gerilir.' },
  18: { slot: 3, name: 'Uzun yay', damage: 28, rate: 0.75, price: 190, perk: 'Yavaş gerilir, sert vurur.' },
  19: { slot: 3, name: 'Ak yay', damage: 23, rate: 0.6, perk: 'Okları neredeyse dümdüz gider.' },
  23: { slot: 3, name: 'Kızıl yay', damage: 32, rate: 0.92, perk: 'Oku rakibi delip arkadakine de saplanır.' },
}
export const arrowFeel = { stop: 0.03, kb: 120, stagger: 0.14, stun: 0.25, breaks: 0.8, shake: 3 }
export const feel = (id) => items[id]?.feel || items[0].feel
export const light = new Set([8, 20, 22]) // double jump
export const plated = new Set([9, 10, 11]) // softer melee damage

// Atlas sprites per armor. `tint` darkens a sprite without needing canvas filters.
export const looks = {
  8: { torso: 't0', limbs: 0, shield: 'g5', cloth: '#b52022', wood: true },
  9: { torso: 't1', limbs: 6, shield: 'g6', cloth: '#1957a6' },
  10: { torso: 't1', limbs: 6, shield: 'g6', cloth: '#23232d', tint: '#5d5a68' },
  11: { torso: 't2', limbs: 6, shield: 'g7', cloth: '#a3231f' },
  12: { torso: 't3', limbs: 0, shield: 'g5', cloth: '#2b6d72', wood: true },
  20: { torso: 't0', limbs: 0, shield: 'g5', cloth: '#6d1420', tint: '#bf7f80', wood: true },
  21: { torso: 't5', limbs: 6, shield: 'g9', cloth: '#6a1a55' },
  22: { torso: 't4', limbs: 6, shield: 'g8', cloth: '#d8d6c8' },
}
export const helmets = { 13: 'g0', 14: 'g1', 15: 'g2', 16: 'g3', 30: 'g4' }
export const bows = { 17: ['b0', 61], 18: ['b0', 76], 19: ['b1', 68], 23: ['b2', 74] }

// First clear of a mission hands over its trophy. Commanders give the armor they wore.
export const trophies = {
  2: 4, 5: 10,
  8: 14, 10: 2, 11: 11,
  15: 19, 16: 6, 17: 12,
  20: 15, 21: 23, 23: 20,
  26: 30, 28: 7, 29: 21,
}
export const towerTrophy = { floor: 5, item: 22 }
export const bossArmor = [10, 11, 12, 20, 21]
export const bossWeapon = [0, 2, 3, 4, 7]
const source = Object.fromEntries(Object.entries(trophies).map(([n, id]) => [id, +n]))
export const whereFrom = (id) =>
  id === towerTrophy.item
    ? 'Sonsuz Kule ' + towerTrophy.floor + '. kat ödülü'
    : id in source
      ? source[id] + 1 + '. görevin ganimeti'
      : ''
