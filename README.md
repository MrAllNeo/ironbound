# Ironbound · Kül Yemini

Yandan görünümlü, tek oyunculu bir arena oyunu. Beş bölgede 30 görevi tamamla, ekibini kur ve Sonsuz Kule'de kendi rekorunu geç.

## Oyna

[`index.html`](index.html) dosyasını GitHub üzerinden **Download raw file** seçeneğiyle indir ve modern bir tarayıcıda aç. Görseller, yazı tipleri ve müzik dosyanın içinde. İndirdikten sonra çevrimdışı oynayabilirsin. İlerlemen tarayıcının yerel depolamasına kaydedilir. Cihazlar arasında aktarılmaz.

Telefonda yatay ekranı ve dokunmatik tuşları kullan. Masaüstünde fareyle nişan alabilir veya klavyeyle en yakın rakibe saldırabilirsin.

| Tuş | Hareket |
| --- | --- |
| A / D | Sola ve sağa git |
| W / S | Zıpla (hafif zırhla havada bir kez daha) veya platformdan in |
| J / K | Saldır veya kalkan kaldır |
| E | Ağır saldırı |
| Q | Yay ve yakın dövüş silahı arasında geçiş yap |
| G | Hançer fırlat |
| B | Yedek zırhı kuşan |
| Boşluk | Kaçış |
| T | Takıma emir ver |
| P / Esc | Duraklat |
| F | Tam ekran |

## Silahlar, zırhlar ve ganimet

25 parça ekipman var. Beşi baştan senin, beşi dükkânda, 14'ü görev ganimeti, biri de Sonsuz Kule ödülü. Bölge komutanını yenince giydiği zırh senin olur.

- Her silahın donma süresi, savurması, sersemletmesi ve ağır saldırısı farklıdır.
- İsabetli vuruşun rakibin hazırladığı saldırıyı keser. Hemen ardından gelen saldırıyı kesemezsin: ünlem kırmızıysa kaç veya kalkan kaldır.
- Iskalamak zaman kaybettirir. Ağır silahlarda bedeli daha büyüktür.

Bütün eşyalar ve vuruş hissi sayıları [`src/items.js`](src/items.js) içinde. Bir vuruş kötü hissettiriyorsa önce oradaki `feel` değerlerini değiştir.

## Geliştirme

Node.js 22 veya üzeri ve npm ile proje dizininde çalıştır.

```sh
npm ci
npm test
npm run build
```

Kaynak kod ve oyun varlıkları `src/` dizininde. Derleme kökteki `index.html` dosyasını yeniden oluşturur. Testler seferi, kuleyi, çatışmaları ve eski kayıtların dönüşümünü kapsar.

## Yazı tipleri

Cinzel ve Plus Jakarta Sans, SIL Open Font License kapsamında kullanılır. Lisans metinlerine [Cinzel](src/assets/Cinzel-OFL.txt) ve [Plus Jakarta Sans](src/assets/Jakarta-OFL.txt) bağlantılarından ulaşabilirsin.
