"""Yeni ekipman çizimlerini rig.webp içindeki boyalı parçalardan üretir: forge.webp + forge.json"""
from PIL import Image, ImageFilter, ImageChops, ImageDraw
import json, numpy as np, colorsys, os
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/../src')
rig = Image.open('assets/rig.webp').convert('RGBA'); A = json.load(open('atlas.json'))
def get(k):
    x, y, w, h = A[k]; return rig.crop((x, y, x + w, y + h))
def size(im, w, h): return im.resize((round(w), round(h)), Image.LANCZOS)
def canvas(w, h=400): return Image.new('RGBA', (w, h), (0, 0, 0, 0))
def tone(im, mul=(1, 1, 1), sat=1, gamma=1, add=(0, 0, 0)):
    a = np.asarray(im).astype(float); rgb = a[..., :3] / 255
    g = rgb.mean(-1, keepdims=True); rgb = np.clip(g + (rgb - g) * sat, 0, 1) ** gamma
    rgb = np.clip(rgb * np.array(mul) + np.array(add) / 255, 0, 1)
    return Image.fromarray(np.dstack([rgb * 255, a[..., 3]]).astype('uint8'), 'RGBA')
def hue(im, deg, sat=1, val=1):
    a = np.asarray(im.convert('RGB').convert('HSV')).astype(int).copy()
    a[..., 0] = (a[..., 0] + int(deg / 360 * 256)) % 256; a[..., 1] = np.clip(a[..., 1] * sat, 0, 255); a[..., 2] = np.clip(a[..., 2] * val, 0, 255)
    o = Image.fromarray(a.astype('uint8'), 'HSV').convert('RGBA'); o.putalpha(im.getchannel('A')); return o
def part(im, box): return im.crop(box)
def rows(im, y0, y1, f):  # yalnız belirli yükseklikteki kısmı değiştir, geçişi yumuşat
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rectangle((0, y0, im.width, y1), fill=255); m = m.filter(ImageFilter.GaussianBlur(5))
    return Image.composite(f(im), im, m)
out = {}
# çift ağızlı balta: baş aynalanır, sap ortada
ax = get('w1'); head = part(ax, (28, 0, 120, 172)); c = canvas(204); cx = 102
c.alpha_composite(head.transpose(Image.FLIP_LEFT_RIGHT), (cx - 6 - head.width + 12, 0)); c.alpha_composite(head, (cx - 6 + 6 - 12 + 6, 0)); c.alpha_composite(part(ax, (0, 0, 40, 400)), (cx - 22, 0))
out['w60'] = tone(c, (1.02, .97, .93), 1.1)
# teber: mızrak sapı + balta ağzı + ters yanda kanca
sp = get('w3'); c = canvas(126); cx = 40
h2 = size(head, head.width * .82, head.height * .82); c.alpha_composite(h2, (cx + 1, 74)); k = size(head, 34, 74).transpose(Image.FLIP_LEFT_RIGHT); c.alpha_composite(k, (cx - 33, 104)); c.alpha_composite(sp, (cx - 22, 0))
out['w61'] = tone(c, (.98, 1, 1.05), .9)
# gürz: çekiç başı küçülür, demirleşir, kısa sap
hm = get('w2'); c = canvas(112); hd = size(part(hm, (0, 0, 138, 132)), 112, 116); sh = part(ax, (0, 128, 48, 400)); c.alpha_composite(size(sh, 48, 292), (56 - 24, 108)); c.alpha_composite(hd, (0, 0))
out['w62'] = tone(c, (.86, .88, .95), .28, 1.05)
# zehir hançeri
d = get('w5'); out['w63'] = rows(hue(d, 0, 1.15, .95), 0, 175, lambda i: tone(i, (.5, 1.02, .42), 1, .95))
# kül kılıcı: kararmış namlu, içinden kor geçer
s = get('w0'); b = rows(s, 0, 262, lambda i: tone(i, (.36, .3, .32), .6, 1.15)); rune = part(get('w6'), (54, 22, 84, 200)); rune = size(rune, 17, 220)
glow = canvas(123); glow.alpha_composite(rune, (61 - 8, 26)); a = np.asarray(glow).astype(float); lum = a[..., :3].max(-1) / 255; hot = np.clip((lum - .42) * 2.2, 0, 1) * (a[..., 3] / 255)
fire = np.dstack([np.full_like(hot, 255), 120 + 110 * hot, 40 + 70 * hot, hot * 255]).astype('uint8'); fire = Image.fromarray(fire, 'RGBA'); mask = s.getchannel('A'); fire.putalpha(ImageChops.multiply(fire.getchannel('A'), mask))
b.alpha_composite(fire.filter(ImageFilter.GaussianBlur(4))); b.alpha_composite(fire); b.putalpha(ImageChops.lighter(b.getchannel('A'), mask).point(lambda v: v)); b.putalpha(mask); out['w64'] = b
# gölge kılıcı
s = get('w4'); out['w65'] = rows(hue(s, 60, 1.5, .62), 0, 270, lambda i: tone(i, (.72, .5, 1.0), 1.1, 1.05))
# buz mızrağı: iri kristal uç
c = canvas(64); cx = 32; c.alpha_composite(tone(sp, (.7, .9, 1.25), .5), (cx - 22, 0)); tip = size(part(d, (30, 0, 98, 178)), 46, 128); c.alpha_composite(tone(tip, (.62, .92, 1.25), .4, .85, (0, 12, 22)), (cx - 23, 0)); out['w66'] = c
out['b4'] = hue(get('b2'), 112, 1.05, 1.0)
out['b5'] = tone(hue(get('b1'), -12, 1.6, .9), (1.0, .82, .55), 1.2)
# kule kalkanı ve küçük kalkan
g = get('g6'); t = size(g, 176, 372); out['g10'] = tone(t, (.95, .8, .62), .45, 1.05)
r = get('g5'); out['g11'] = tone(size(r, 176, 182), (.9, .95, 1.06), .35, .95)
W = 1100; x = y = rowh = 0; pos = {}
for k, im in out.items():
    if x + im.width > W: x, y, rowh = 0, y + rowh + 6, 0
    pos[k] = [x, y, im.width, im.height]; x += im.width + 6; rowh = max(rowh, im.height)
S = Image.new('RGBA', (W, y + rowh), (0, 0, 0, 0))
for k, im in out.items(): S.paste(im, tuple(pos[k][:2]))
S.save('assets/forge.webp', quality=90, method=6); json.dump(pos, open('forge.json', 'w'))
B = Image.new('RGBA', S.size, (80, 90, 105, 255)); B.alpha_composite(S); B.convert('RGB').save('/tmp/forge.png'); print(S.size, os.path.getsize('assets/forge.webp'))
