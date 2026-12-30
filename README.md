# Örs

Yandan görünüşlü 2D Orta Çağ arena dövüşü. TypeScript, Phaser 3, Vite. Çizim, ses ve müziğin tamamı kodla üretilir; dışarıdan görsel ya da ses dosyası yoktur. "Örs" geçici isimdir.

- 20 bölüm, 3 boss düellosu, 10 arena, geçilebilir çizgi roman hikâyesi
- 52 ekipman: 16 zırh, 16 yakın silah, 10 yay, 10 fırlatma silahı; ayrıca 3 güçlendirme
- 3 yoldaş: her birine ayrı ekipman alınır
- 3 serbest mod: Şövalye, Okçu, Kralı koru
- Türkçe ve İngilizce; klavye, fare, dokunmatik; çevrimdışı çalışır

## Çalıştırma

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # kurallar, yapay zekâ, kayıt, bütün bölümler
npm run build    # dist/ klasörüne statik site
```

Node 20.19 ya da üstü gerekir. Çizimleri görmek için `npm run dev` açıkken: `/galeri.html?m=armor` (`weapon`, `bow`, `face`) ya da `/galeri.html?m=arena&id=night&x=1150`.

## Android APK

```sh
sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk-headless
npm run build
sh android/apk.sh      # ors.apk
```

Kabuk `android/src` içindeki tek Java dosyasıdır: yatay, tam ekran, internet izni yok, geri tuşu ve yedek dosyası desteği var. Capacitor yerine bu kullanıldı: Gradle ve Google SDK indirmeden, Debian/Pardus paketleriyle birkaç saniyede derlenir.

İmza anahtarı `android/anahtar.jks` dosyasıdır. Kaybolursa yeni sürüm eskisinin üstüne kurulamaz. Herkese açık depoya koyma; `.gitignore` dışarıda tutuyor.

## Tuşlar

| Tuş | İş |
| --- | --- |
| A D / ok tuşları | Yürü |
| W | Zıpla |
| S | Eğil. Platformda S + W aşağı indirir |
| Sol tık | Saldır. Yayda basılı tut, bırakınca ok çıkar |
| Boşluk | Silah ve yay arasında geç |
| E / orta tık | Fırlat (yalnız yakın silah elindeyken) |
| R, T / tekerlek | Fırlatma silahını değiştir |
| B | Zırh değiştir (yanına aldıkların arasında) |
| 1 2 3 | Güçlendirmeler |
| Esc, P | Duraklat |

## Neyi nereden değiştiririm

| Dosya | İçinde ne var |
| --- | --- |
| `src/data/items.json` | Ekipmanın sayıları, fiyatı, açıldığı bölüm ve çizim tarifi (`look`, `art`) |
| `src/data/balance.json` | Fizik, hasar, blok, yapay zekâ, zorluk, ekonomi, kamera |
| `src/data/campaign.json` | Bölümler: arena, hedef, rakipler, beceri (0-1), ödül |
| `src/data/modes.json` | Yoldaşlar, serbest modlar, hikâye kareleri |
| `src/data/arenas.json` | Arena boyu, platformlar, mekân, ışık, eşyalar |
| `src/data/motions.json` | Silah hareketlerinin anahtar pozları |
| `src/data/faces.json` | Yüzler |
| `src/locales/` | Bütün metinler ve hikâye |
| `src/render/art/` | Çizimler |
| `public/assets/README.md` | Kendi PNG çizimini takma |

Platform ya da bölüm değiştirdikten sonra `npm test` çalıştır: botların her platforma çıkabildiğini ve her bölümün oynandığını kontrol eder.

## Mimari

- `core/World.ts` maçı saniyede 120 sabit adımla yürütür ve Phaser'ı bilmez; testler onu ekransız çalıştırır.
- `entities/Pose.ts` iskeleti kurar. Çizim de vuruş bölgeleri de aynı iskeleti okur.
- Klavye, dokunmatik ve `ai/BotAI.ts` aynı `Command` nesnesini doldurur. Dost ve düşman aynı yapay zekâyı kullanır.
- `game/match.ts` istekten (bölüm, mod, alıştırma) maç kurar.
- `storage/save.ts` kaydı localStorage, onun bir önceki hali ve IndexedDB olmak üzere üç yerde tutar.
