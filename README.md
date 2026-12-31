# Örs

Yandan görünüşlü 2D Orta Çağ arena dövüşü. TypeScript, Phaser 3, Vite. Çizim, ses ve müziğin tamamı kodla üretilir; dışarıdan görsel ya da ses dosyası yoktur. "Örs" geçici isimdir.

- 20 bölüm, 3 boss düellosu, geçilebilir çizgi roman hikâyesi; bitince aynı yolun sert hali: Demir Kupa
- 10 çok katlı arena: yokuş, merdiven, altından geçilen taş kat, üst üste kalas ve iskele
- 42 ekipman: 16 zırh, 16 yakın silah, 10 yay. Üstünde bir zırh, bir silah, bir yay olur
- Tek ana karakter; istersen yanına bir yoldaş (Mira, Tolga ya da Sarp)
- Ocakta güçlendirme (+5'e kadar) ve 8 zırh boyası
- Serbest modlar: Şövalye, Okçu, Kralı koru ve dört takıma kadar serbest kapışma
- Türkçe ve İngilizce; klavye, fare, dokunmatik; çevrimdışı çalışır

## Çalıştırma

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # kurallar, yapay zekâ, kayıt, bütün bölümler
npm run build    # dist/ klasörüne statik site
```

Node 20.19 ya da üstü gerekir. Çizimleri görmek için `npm run dev` açıkken: `/galeri.html?m=armor` (`weapon`, `bow`, `face`) ya da `/galeri.html?m=arena&id=night`; silah hareketleri için `?m=swing&id=smash:hammer,jab:dagger`.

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
| S | Eğil. Kalasta S + W aşağı indirir (taş kattan inilmez) |
| Sol tık | Saldır. Yayda basılı tut, bırakınca ok çıkar |
| E, Boşluk, tekerlek | Silah ve yay arasında geç |
| Esc, P | Duraklat |

## Neyi nereden değiştiririm

| Dosya | İçinde ne var |
| --- | --- |
| `src/data/items.json` | Ekipmanın sayıları, fiyatı, açıldığı bölüm ve çizim tarifi (`look`, `art`) |
| `src/data/balance.json` | Fizik, hasar, blok, yapay zekâ, zorluk, ekonomi, kamera |
| `src/data/campaign.json` | Bölümler: arena, hedef, rakipler, yalnızken gelen rakip sayısı (`solo`), beceri (0-1), rakip gücü (`ease`), ödül |
| `src/data/modes.json` | Yoldaşlar, serbest modlar, hikâye kareleri |
| `tools/arenalar.py` | Arena planları. `python3 tools/arenalar.py` bunları `src/data/arenas.json` dosyasına yazar |
| `src/data/arenas.json` | Mekân ve ışık (`theme`) buradan, kat planı yukarıdaki dosyadan değişir |
| `src/data/motions.json` | Silah hareketlerinin anahtar pozları |
| `src/data/faces.json` | Yüzler |
| `src/locales/` | Bütün metinler ve hikâye |
| `src/render/art/` | Çizimler |
| `public/assets/README.md` | Kendi PNG çizimini takma |

Kat planı ya da bölüm değiştirdikten sonra `npm test` çalıştır: her kata çıkış ve iniş yolu olduğunu, botların oraya vardığını ve her bölümün oynandığını kontrol eder. Planlar küçük ölçüyle yazılır, `src/data/index.ts` içindeki `SCALE` (1,7) hepsini büyütür. Plan ölçüsüyle: katlar arası en çok 150, altından geçilen taş katta en az 130 boşluk.

## Mimari

- `core/World.ts` maçı saniyede 120 sabit adımla yürütür ve Phaser'ı bilmez; testler onu ekransız çalıştırır.
- `core/Terrain.ts` zemini, taş katları ve kalasları bilir; bir gövdeyi yürütür, düşürür, duvarda durdurur.
- `ai/Nav.ts` o fizikle bütün sıçrayışları deneyip yol haritası çıkarır; botlar yalnız gerçekten yapılabilen atlayışı dener.
- `entities/Pose.ts` iskeleti kurar. Çizim de vuruş bölgeleri de aynı iskeleti okur.
- Klavye, dokunmatik ve `ai/BotAI.ts` aynı `Command` nesnesini doldurur. Dost ve düşman aynı yapay zekâyı kullanır.
- `game/match.ts` istekten (bölüm, mod, alıştırma) maç kurar.
- `storage/save.ts` kaydı localStorage, onun bir önceki hali ve IndexedDB olmak üzere üç yerde tutar.
