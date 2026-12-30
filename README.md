# Örs

Yandan görünüşlü 2D Orta Çağ arena dövüşü. TypeScript, Phaser 3, Vite. Bütün çizimler ve sesler kodla üretilir; dışarıdan görsel ya da ses dosyası kullanılmaz.

**Şu an: Faz 1, çekirdek dövüş.** "Örs" geçici isimdir.

## Çalıştırma

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # dövüş kuralları testleri
npm run build    # dist/ klasörüne statik site
```

Node 20.19 ya da üstü gerekir. Çizimleri yan yana görmek için `npm run dev` açıkken `/galeri.html?m=armor` adresine git (`m`: armor, swing, combo, move, bow, misc).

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
| Esc, P | Duraklat |

Fareyi yukarı tutarak vurursan kılıç kafaya gider.

## Neyi nereden değiştiririm

| Dosya | İçinde ne var |
| --- | --- |
| `src/data/items.json` | Zırh, silah, yay ve fırlatma silahı sayıları |
| `src/data/balance.json` | Fizik, hasar çarpanları, blok, sersemleme, kamera |
| `src/data/motions.json` | Kılıç, balta ve mızrak hareketlerinin anahtar pozları |
| `src/data/arenas.json` | Arena genişliği, platformlar, doğuş yerleri |
| `src/data/sparring.json` | Antrenman rakiplerinin huyu |
| `src/locales/` | Türkçe ve İngilizce metinler |
| `src/render/art/` | Bütün çizimler |
| `public/assets/README.md` | Kendi PNG çizimini takma |

## Mimari

- `core/World.ts` maçın tamamını saniyede 120 sabit adımla yürütür ve Phaser'ı bilmez; testler onu ekransız çalıştırır.
- `entities/Pose.ts` iskeleti kurar. Çizim de vuruş bölgeleri de aynı iskeleti okur: eğilince kafa bölgesi gerçekten aşağı iner.
- Klavye, dokunmatik ve antrenman rakibi aynı `Command` nesnesini doldurur. Faz 2'nin yapay zekâsı da buraya bağlanacak.
- Motor olan biteni `EventBus` ile duyurur; efekt, ses ve göstergeler yalnız onu dinler.
