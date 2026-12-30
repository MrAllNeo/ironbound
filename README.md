# Kül Arenası

Yandan görünüşlü arena dövüşü. Hedef öldürme sayısına ilk ulaşan takım kazanır.

- 5 arena, her biri 3 x 2 ekran büyüklüğünde
- 1v1, 1v1v1, 1v2v2, 1v2v2v1, 3v3 ve kendi kurduğun formatlar (en çok 6 savaşçı, 4 takım)
- 20 maçlık turnuva, 5 şampiyon, serbest maç
- 28 ekipman, hepsinin kendi istatistiği ve özelliği var

Oynamak için `index.html` dosyasını tarayıcıda aç. İnternet gerekmez.

## Nereyi değiştirirsem ne olur

| Dosya | İçinde ne var |
| --- | --- |
| `src/items.js` | Bütün silah, zırh ve yay sayıları, vuruş hissi değerleri |
| `src/arenas.js` | Arena yerleşimleri |
| `src/cup.js` | Turnuva maçları, şampiyonlar, ödüller |
| `src/game.js` | Maç kuralları ve dövüş |
| `src/ai.js` | Rakiplerin kararları |

Arenayı değiştirdikten sonra `npm test` çalıştır: her platforma gidilip dönülebildiğini kontrol eder.

## Geliştirme

```sh
npm install
npm test
npm run build
```

## Android uygulaması

```sh
npm run build
sh android/apk.sh
```

`kul-arenasi.apk` çıkar. İmza anahtarı `android/anahtar.jks` dosyasıdır; kaybolursa yeni sürüm eskisinin üstüne kurulamaz. Herkese açık depoya koyma, `.gitignore` zaten dışarıda tutuyor.
