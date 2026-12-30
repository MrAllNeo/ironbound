# Kendi çizimini takmak

1. PNG dosyanı bu klasöre koy (saydam arka planlı, en az 3 kat büyük çiz).
2. `manifest.json` içine parçanın adını yaz:

```json
{ "parts": {
  "armor/plate/torso": { "file": "plaka-govde.png" },
  "weapon/sword": { "file": "kilicim.png" },
  "arena/smithy/wall": { "file": "sur.png" }
} }
```

Parça adları (`armor/<zırh>/<parça>`, `weapon/<silah>`, `arena/<arena>/<katman>`) ve kutu ölçüleri `src/render/art/` içindeki dosyalarda yazar: `box: [sol, üst, genişlik, yükseklik]`.
PNG'nin en-boy oranı o kutuyla aynı olmalı; (0,0) noktası eklem yeridir. Listede olmayan parçalar oyunun kendi çizimiyle kalır.
