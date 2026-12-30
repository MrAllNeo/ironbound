// OYUNUN RUHU BU DOSYADA. Replikleri ve hikâyeleri dilediğin gibi değiştir, koda dokunman gerekmez.
// intro: maçtan önce söyler. win: seni yenince. lose: yenilince. kill: maçta seni ya da başkasını indirince (kısa olsun).
// style: dövüş huyu. heavy/dash/jump/guard/low ne kadar yüksekse o kadar sık yapar.
export const champions = [
  {
    name: 'Kara Muhafız', face: 3, taste: 0.2, gear: [0, 10, 31, 17, 40, 51], style: { guard: 1.7 },
    bio: 'Yirmi yıldır bu avlunun kapısını tutar. Kimin için tuttuğunu çoktan unuttu.',
    intro: 'Bu kapıdan geçen olmadı. Sen de geçmeyeceksin, sadece deneyeceksin.',
    win: 'Kapı hâlâ kapalı.', lose: 'Yirmi yıl... Demek açılıyormuş.', kill: ['Geri dön.', 'Kapı kapalı.'],
  },
  {
    name: 'Sessiz Ronin', face: 2, taste: 0.25, gear: [65, 20, 32, 18, 43, 56], style: { dash: 2.6, jump: 1.6 },
    bio: 'Efendisini koruyamadığı günden beri konuşmaz. Kılıcı onun yerine konuşur.',
    intro: '...', win: '...', lose: 'Teşekkür ederim. Artık durabilirim.', kill: ['...'],
  },
  {
    name: 'Örs Efendisi', face: 1, taste: 0.02, gear: [60, 11, 14, 17, 41, 50], style: { heavy: 2.4 },
    bio: 'Giydiğin zırhı belki de o dövdü. Nereden kırılacağını da en iyi o bilir.',
    intro: 'O zırhı ben dövdüm evlat. Şimdi sağlam mı diye bir bakalım.',
    win: 'Demir kötü değildi. İçindeki yumuşaktı.', lose: 'Güzel. Senin için yenisini döverim.', kill: ['Tavında!', 'Eğildin.'],
  },
  {
    name: 'Ayaz Komutanı', face: 5, taste: 0.85, gear: [66, 12, 33, 19, 40, 53], style: { guard: 1.2 },
    bio: 'Ordusu kışa yenildi. O tek başına kaldı ve kışın tarafına geçti.',
    intro: 'Üşüyorsun. Birazdan geçecek, her şey gibi.',
    win: 'Kar üstünü örter.', lose: 'Ne tuhaf. İçim ısındı.', kill: ['Soğudun.', 'Kar yağıyor.'],
  },
  {
    name: 'Taç Yiyen', face: 4, taste: 0.45, gear: [7, 21, 30, 23, 42, 54], style: { heavy: 1.5, dash: 1.4 },
    bio: 'Beş kral devirdi, beşinin de tacını eritip zırhına kattı. Tahta hiç oturmadı.',
    intro: 'Tacı istemiyorum. Onu isteyeni istiyorum.',
    win: 'Sen de ötekiler gibi parladın ve söndün.', lose: 'Al o zaman. Ağır olduğunu sonra anlarsın.', kill: ['Bir taç daha.', 'Söndün.'],
  },
  {
    name: 'Rüzgâr Kızı Selen', face: 2, taste: 0.75, gear: [4, 22, 16, 71, 42, 56], style: { jump: 2.6, dash: 1.8 },
    bio: 'Değirmenin kanatlarında büyüdü. Yere inmeyi zayıflık sayar.',
    intro: 'Aşağısı kalabalık. Yetişebilirsen yukarıda konuşuruz.',
    win: 'Yere ait olan yerde kalır.', lose: 'Rüzgâr yön değiştirdi, o kadar.', kill: ['Uçtun!', 'Çok yavaş.'],
  },
  {
    name: 'Külden Doğan', face: 0, taste: 0.3, gear: [64, 26, 30, 70, 44, 52], style: { heavy: 1.6 },
    bio: 'Köprü yanarken üstündeydi. İkisi de yıkıldı, ikisi de hâlâ ayakta.',
    intro: 'Ben bir kere yandım. Sıra bende değil.',
    win: 'Kül olmak acıtmaz. Yanmak acıtır.', lose: 'Sonunda... serin.', kill: ['Yan.', 'Kül.'],
  },
  {
    name: 'Zindancı', face: 1, taste: 0.35, gear: [61, 24, 31, 23, 41, 55], style: { guard: 1.4, heavy: 1.7 },
    bio: 'Anahtarların hepsi onda. Kendisinin de içeride olduğunu kimse söylemedi.',
    intro: 'Herkes çıkmak ister. Ben kapıları kapatmayı severim.',
    win: 'Hücren hazır.', lose: 'Anahtarları al. Ben biraz daha oturacağım.', kill: ['Kilitlendin.', 'İçeri.'],
  },
]
// Turnuva boyunca karşına çıkan, seninle birlikte güçlenen rakip. İlk karşılaşma ve son maçlara göre konuşur.
export const rival = {
  name: 'Karan', style: { dash: 1.3 },
  first: 'Seni tanımıyorum. Maçtan sonra da tanımam gerekmeyecek.',
  afterLoss: ['Geçen sefer şanslıydın. Bu sefer izliyorum.', 'O yenilgiyi her gece yeniden oynadım. Bitti artık.', 'Kabul, iyisin. Ama ben de boş durmadım.'],
  afterWin: ['Yine mi sen? Ders alman güzel.', 'Geçen sefer yarım kalmıştı, bitirelim.', 'Vazgeçmemene saygım var. Sonucu değiştirmez ama.'],
  last: 'Buraya kadar beraber geldik. Biri buradan sonra yalnız devam edecek.',
  kill: ['Hatırlasana beni.', 'Bir daha dene.', 'Öğren.'],
}
// Yoldaşlar. want: dükkân fiyatı. taste: 1 okçu, 0 yakın dövüşçü.
export const mates = [
  { id: 'mira', name: 'Mira', face: 2, taste: 0.95, want: 0, role: 'Okçu', gear: [5, 8, 16, 17, 40, 50], style: { jump: 1.3 }, bio: 'Avcı kızı. Konuşmayı sevmez, ıskalamayı hiç sevmez.', kill: ['Bir.', 'Iskalamam.'] },
  { id: 'toran', name: 'Toran', face: 3, taste: 0.08, want: 0, role: 'Kalkan', gear: [0, 9, 13, 17, 40, 50], style: { guard: 1.8 }, bio: 'Eski liman hamalı. Yük taşımaya alışkın, seni de taşır.', kill: ['Arkamda kal.', 'Hallettim.'] },
  { id: 'yrsa', name: 'Yrsa', face: 4, taste: 0.12, want: 350, role: 'Akıncı', gear: [1, 9, 14, 17, 41, 50], style: { heavy: 1.9, dash: 1.4 }, bio: 'Üç kardeşi vardı, üçünü de güreşte yendi. Sıra başkalarında.', kill: ['Devrildi!', 'Sıradaki!'] },
  { id: 'harun', name: 'Harun', face: 5, taste: 0.5, want: 600, role: 'Usta', gear: [3, 12, 14, 18, 40, 51], style: { guard: 1.3 }, bio: 'Altmış maç gördü, ellisini kazandı. Onunu anlatmaz.', kill: ['Acele etme.', 'Sabır.'] },
  { id: 'vuk', name: 'Vuk', face: 1, taste: 0.2, want: 900, role: 'Gölge', gear: [63, 25, 32, 17, 43, 56], style: { dash: 2.4, jump: 1.4 }, bio: 'Bir zamanlar bu arenada bahis soyuyordu. Şimdi maç kazanıyor, daha kârlı.', kill: ['Arkana bakmadın.', 'Cebim doldu.'] },
]
export const orders = ['Serbest', 'Yanımda kal', 'Saldır', 'Tepeyi tut']
