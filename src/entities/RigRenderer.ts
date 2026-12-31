import Phaser from 'phaser';
import { approach, clamp, lerp, type Vec } from '../core/math';
import { armorParts, dyed, hairShown, type PartSet } from '../render/art/fighterArt';
import { armorOf, faces, type Team } from '../data';
import { INK, Pen } from '../render/art/Pen';
import { buildAtlas } from '../render/art/Atlas';
import { LIMB_TIP, weaponParts } from '../render/art/weaponArt';
import type { Fighter } from './Fighter';
import { RIG } from './Skeleton';

export const ART = { scale: 3 };
const FAR = 0xb4a8ae, HALF = Math.PI / 2;
const star = (col: string) => ({ box: [-11, -11, 22, 22] as [number, number, number, number], draw: (p: Pen) => {
  const q = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 4 : 9, a = (i / 10) * 6.283 - HALF; return `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`; }).join(' ') + 'Z';
  p.shape(q, col, { sh: 1.6, hi: 1.2, line: 1.8 });
} });
export const uiParts: PartSet = {
  blue: star('#4f8fd0'), red: star('#d2483a'), gold: star('#e0a93a'), green: star('#5f9a50'),
  px: { box: [0, -1, 4, 2], draw: (p) => { p.c.fillStyle = '#fff'; p.c.fillRect(0, -1, 4, 2); } },
  shadow: { box: [-40, -10, 80, 20], draw: (p) => { const g = p.c.createRadialGradient(0, 0, 2, 0, 0, 38); g.addColorStop(0, 'rgba(20,12,16,.62)'); g.addColorStop(0.55, 'rgba(20,12,16,.36)'); g.addColorStop(1, 'rgba(20,12,16,0)'); p.c.save(); p.c.scale(1, 0.24); p.c.fillStyle = g; p.c.beginPath(); p.c.arc(0, 0, 38, 0, 7); p.c.fill(); p.c.restore(); } },
};
export const weaponAtlas = (s: Phaser.Scene) => buildAtlas(s, 'weapons', 'weapon', { ...weaponParts, ...uiParts }, ART.scale, 2048, 1024);

/** Bir zırhın bütün parçaları tek dokuda; aynı zırh ikinci kez çizilmez. */
export const armorAtlas = (s: Phaser.Scene, id: string, team: Team, face: string, dye: string) => buildAtlas(s, `rig-${id}-${team}-${face}${dye}`, `armor/${id}`, armorParts(dyed(armorOf(id), dye), team, faces[face]), ART.scale);

type Img = Phaser.GameObjects.Image;
interface Pt { x: number; y: number; ox: number; oy: number }

/** İskeleti ekrandaki parçalara giydirir. Zırh ya da silah değişince parçalar yerinde yenilenir. */
export class RigRenderer {
  readonly root: Phaser.GameObjects.Container;
  private img: Record<string, Img> = {};
  private rope: Phaser.GameObjects.Rope | null = null; private cloth: Pt[] = []; private seg = 11;
  private look = ''; private hairA = 0; private flash = 0;
  private tag: Phaser.GameObjects.Container; private bar: Img; private barLag: Img; private lag = 1; private shadow: Img;
  private skirtF = 0; private skirtB = 0;

  constructor(private scene: Phaser.Scene, readonly f: Fighter) {
    const w = weaponAtlas(scene);
    this.shadow = scene.add.image(0, 0, w, 'shadow').setScale(1 / ART.scale).setDepth(9);
    this.root = scene.add.container(0, 0).setDepth(10);
    const px = (c: number, a = 1) => scene.add.image(0, 0, w, 'px').setOrigin(0, 0.5).setTint(c).setAlpha(a);
    const bg = px(0x1d1412, 0.85); this.barLag = px(0xe8d7a8); this.bar = px({ blue: 0x5b97d4, red: 0xd0503f, gold: 0xe0a93a, green: 0x6aa85a }[f.team]);
    bg.setPosition(-24, 0).setDisplaySize(48, 7); this.barLag.setPosition(-22.5, 0); this.bar.setPosition(-22.5, 0);
    this.tag = scene.add.container(0, 0, [bg, this.barLag, this.bar, scene.add.image(0, -14, w, f.team).setScale(1 / ART.scale)]).setDepth(14);
    this.dress();
  }
  setTagVisible(v: boolean) { this.tag.setVisible(v); }
  private blade() { return ['sword', 'falchion'].includes(this.f.melee.art.t); }
  private sig() { const f = this.f; return `${f.armor.id}-${f.team}-${f.face}${f.dye}|${f.melee.id}|${f.bow.id}`; }
  /** Donanıma göre parça listesini kurar. Sıra = arkadan öne çizim sırası. */
  private dress() {
    const f = this.f, L = f.armor.look, hair = hairShown(L), blade = this.blade();
    this.look = this.sig();
    const body = armorAtlas(this.scene, f.armor.id, f.team, f.face, f.dye), w = weaponAtlas(this.scene);
    this.root.removeAll(true); this.img = {}; this.rope = null;
    const add = (name: string, tex: string, frame: string, tint?: number) => { const i = this.scene.add.image(0, 0, tex, frame).setScale(1 / ART.scale); if (tint) i.setTint(tint); this.root.add(i); this.img[name] = i; return i; };
    // --- arka ---
    add('stowBowU', w, `${f.bow.id}Limb`, FAR); add('stowBowL', w, `${f.bow.id}Limb`, FAR); add('stowStr', w, 'px', 0xcbbf9f);
    if (!blade) add('stowW', w, f.melee.id, FAR);
    const n = 8; this.seg = (L.cloth === 'cape' ? 92 : 54) / (n - 1);
    this.cloth = Array.from({ length: n }, () => ({ x: 0, y: 0, ox: 0, oy: 0 })); this.clothReady = false;
    this.rope = this.scene.add.rope(0, 0, body, L.cloth, Array.from({ length: n }, (_, i) => new Phaser.Math.Vector2(0, i * this.seg * ART.scale)), false).setScale(1 / ART.scale);
    this.root.add(this.rope as unknown as Phaser.GameObjects.GameObject);
    add('stowShield', body, 'shield');
    add('upperF', body, 'upper', FAR); add('sheath', w, 'sheath', FAR); if (blade) add('stowW', w, f.melee.id, FAR);
    add('footF', body, 'foot', FAR); add('thighF', body, 'thigh', FAR); add('shinF', body, 'shin', FAR);
    add('skirtB', body, 'skirtB');
    add('footN', body, 'foot'); add('thighN', body, 'thigh'); add('shinN', body, 'shin'); add('skirtF', body, 'skirtF');
    // Yay, uzak elde
    add('foreF', body, 'fore', FAR);
    if (hair.back) add('hairB', body, 'hairB');
    const full = ['great', 'visor', 'crown', 'black'].includes(L.helm); if (!full) add('head', body, 'head'); if (hair.front) add('hairF', body, 'hairF');
    add('torso', body, 'torso'); add('collar', body, 'collar'); if (L.helm !== 'none') add('helm', body, 'helm');
    add('limbU', w, `${f.bow.id}Limb`); add('limbL', w, `${f.bow.id}Limb`); add('strU', w, 'px', 0xefe6cf); add('strL', w, 'px', 0xefe6cf); add('nock', w, 'arrow'); add('grip', w, 'bowGrip');
    add('quiver', w, 'quiver');
    add('shield', body, 'shield');
    add('upperN', body, 'upper'); add('weapon', w, f.melee.id); add('foreN', body, 'fore'); add('pauldron', body, 'pauldron');
  }
  private clothReady = false; private clothT = 0;
  hitFlash() { this.flash = 0.07; }

  update(alpha: number, dt: number, time: number) {
    const f = this.f, b = f.bones, d = f.dir;
    if (this.look !== this.sig()) this.dress();
    const m = this.img; // giydirme parçaları yenilediği için sonra okunur
    const x = lerp(f.px, f.x, alpha), y = lerp(f.py, f.y, alpha);
    this.root.setPosition(x, y).setScale(d, 1);
    const fade = f.alive ? 1 : clamp((f.fadeAt - f.dead) * 3, 0, 1);
    this.root.setAlpha(f.guard > 0 && f.alive ? 0.55 + 0.25 * Math.sin(time * 18) : fade);
    const put = (n: string, p: Vec, a: number) => { const i = m[n]; if (i) { i.x = p.x; i.y = p.y; i.rotation = a; } return i; };
    const ang = (p: Vec, q: Vec) => Math.atan2(q.y - p.y, q.x - p.x) - HALF;

    // Bacaklar
    for (const s of ['N', 'F'] as const) {
      put(`thigh${s}`, b[`hip${s}`], ang(b[`hip${s}`], b[`knee${s}`]));
      const a = ang(b[`knee${s}`], b[`ankle${s}`]); put(`shin${s}`, b[`knee${s}`], a);
      put(`foot${s}`, b[`ankle${s}`], f.alive ? b[`foot${s}`] : a);
    }
    // Etek, öndeki ve arkadaki uyluğu izler
    const aN = ang(b.hipN, b.kneeN), aF = ang(b.hipF, b.kneeF), k = 14;
    this.skirtF = approach(this.skirtF, clamp(Math.min(aN, aF) * 0.62, -1.1, 0.25) + (f.alive ? 0 : b.torso * 0.4), k, dt);
    this.skirtB = approach(this.skirtB, clamp(Math.max(aN, aF) * 0.6, -0.2, 0.9) + (f.alive ? 0 : b.torso * 0.4), k, dt);
    put('skirtF', b.hip, this.skirtF); put('skirtB', b.hip, this.skirtB);
    put('torso', b.hip, b.torso); put('collar', b.neck, b.torso);
    for (const n of ['head', 'hairF', 'helm']) put(n, b.neck, b.headA);
    if (m.hairB) {
      const want = clamp(-Math.abs(f.vx) * 0.0011 * Math.sign(f.vx * d || 1) + f.vy * 0.0006, -0.6, 0.6);
      this.hairA = approach(this.hairA, -want * 0.9 + Math.sin(time * 6 + f.phase * 12) * 0.05 * (0.3 + f.runT), 9, dt);
      m.hairB.x = b.head.x; m.hairB.y = b.head.y;
      // Baş merkezinden savrulsun diye dönme noktası telafisi
      const a = b.headA + this.hairA * 0.6, ox = -RIG.head.x - 2, oy = -RIG.head.y; m.hairB.x += ox * Math.cos(a) - oy * Math.sin(a); m.hairB.y += ox * Math.sin(a) + oy * Math.cos(a); m.hairB.rotation = a;
    }
    // Kollar
    put('upperN', b.shoulderN, ang(b.shoulderN, b.elbowN)); put('foreN', b.elbowN, ang(b.elbowN, b.handN));
    put('upperF', b.shoulderF, ang(b.shoulderF, b.elbowF)); put('foreF', b.elbowF, ang(b.elbowF, b.handF));
    put('pauldron', b.shoulderN, b.torso * 0.5 + (ang(b.shoulderN, b.elbowN)) * 0.45);

    const inBow = f.bowT > 0.5;
    const wrist = (e: Vec, h: Vec) => { const a = ang(e, h) + HALF; return { x: e.x + Math.cos(a) * 28, y: e.y + Math.sin(a) * 28 }; };
    const hN = wrist(b.elbowN, b.handN), hF = wrist(b.elbowF, b.handF);
    const wp = put('weapon', { x: hN.x + Math.cos(b.weapon) * 4, y: hN.y + Math.sin(b.weapon) * 4 }, b.weapon)!; // kabza avuçta, siper yumruğun önünde kalsın
    wp.setVisible(!inBow);
    if (wp.frame.name !== f.melee.id) wp.setTexture('weapons', f.melee.id);
    // Kalkan: önde ya da sırtta
    put('shield', b.shield, b.shieldA)!.setVisible(!inBow);
    const back = (x0: number, y0: number) => { const c = Math.cos(b.torso), s = Math.sin(b.torso); return { x: b.hip.x + x0 * c - y0 * s, y: b.hip.y + x0 * s + y0 * c }; };
    put('stowShield', back(-17, -30), b.torso + 0.12)!.setVisible(inBow);
    // Kın ve taşınan silahlar
    const hip = back(-2, 2), sa = (f.alive ? Math.PI - 0.62 + b.torso * 0.6 : b.torso + HALF + 0.08) + f.runT * Math.sin(f.phase * 12.56) * 0.08;
    put('sheath', hip, sa)!.setVisible(this.blade());
    if (this.blade()) { // Kınındaki kılıcın yalnız kabzası görünür
      const h = put('stowW', { x: hip.x - Math.cos(sa) * 10, y: hip.y - Math.sin(sa) * 10 }, sa)!.setVisible(inBow), fr = h.frame, px = fr.pivotX * fr.width; h.setCrop(0, 0, px + 9 * ART.scale, fr.height);
    }
    else put('stowW', back(-14, -12), b.torso - (f.melee.art.t === 'spear' ? 1.95 : 2.1))!.setVisible(inBow);
    put('quiver', back(-15, 1), b.torso * 0.6 - 0.5 - this.skirtB * 0.2)!.setScale(0.82 / ART.scale);

    // Yay
    const S = f.bow.size, tip = LIMB_TIP[f.bow.art.t];
    const limb = (u: string, l: string, o: Vec, a: number, bend: number) => {
      const U = put(u, o, a - bend)!, L = put(l, o, a + bend)!; U.setScale(S / ART.scale); L.setScale(S / ART.scale, -S / ART.scale);
      const r = (sy: number, q: number) => ({ x: o.x + (tip.x * Math.cos(q) - tip.y * sy * Math.sin(q)) * S, y: o.y + (tip.x * Math.sin(q) + tip.y * sy * Math.cos(q)) * S });
      return [r(1, a - bend), r(-1, a + bend)];
    };
    const string = (n: string, p: Vec, q: Vec) => { const i = m[n]; i.setPosition(p.x, p.y); i.rotation = Math.atan2(q.y - p.y, q.x - p.x); i.setDisplaySize(Math.hypot(q.x - p.x, q.y - p.y), 1.1); };
    const so = back(-15, -26), st = limb('stowBowU', 'stowBowL', so, b.torso + 0.55 + Math.PI, 0); string('stowStr', st[0], st[1]);
    for (const n of ['stowBowU', 'stowBowL', 'stowStr']) m[n].setVisible(!inBow);
    const pull = f.drawT, held = pull > 0 && f.alive, bend = 0.02 + pull * 0.2;
    const [t1, t2] = limb('limbU', 'limbL', hF, b.bow, bend); put('grip', hF, b.bow);
    const mid = { x: (t1.x + t2.x) / 2, y: (t1.y + t2.y) / 2 }, nk = held ? hN : mid;
    string('strU', t1, nk); string('strL', t2, nk);
    const nocked = inBow && f.alive && (held || f.reach < 0.02);
    const na = held ? Math.atan2(hF.y - nk.y, hF.x - nk.x) : b.bow; put('nock', { x: nk.x + Math.cos(na) * 57, y: nk.y + Math.sin(na) * 57 }, na)!.setVisible(nocked);
    for (const n of ['limbU', 'limbL', 'strU', 'strL', 'grip']) m[n].setVisible(inBow);

    this.moveCloth(x, y, dt, time);
    // Darbe anında çok hafif sıcak ton (beyaz parlama yok)
    if (this.flash > 0) { this.flash -= dt; const on = this.flash > 0; for (const [n, i] of Object.entries(m)) if (!n.startsWith('st')) i.setTint(on ? 0xffc2a8 : /F$|sheath|stowBow|stowW/.test(n) && !/skirtF|hairF/.test(n) ? FAR : 0xffffff); }

    // Baş üstü yıldız ve can
    const hp = f.hp / f.maxHp; this.lag = hp > this.lag ? hp : approach(this.lag, hp, 4, dt);
    this.bar.setDisplaySize(45 * hp, 4); this.barLag.setDisplaySize(45 * this.lag, 4);
    this.tag.setPosition(x + b.head.x * d * 0.6, y - (/none|cap|hood/.test(f.armor.look.helm) ? 212 : 224) + f.crouchT * 38).setAlpha(f.alive ? 1 : clamp(1 - f.dead * 2, 0, 1));
    const fl = f.alive ? f.floorY : y + b.hip.y + 12; this.shadow.setPosition(x + (f.alive ? 0 : b.hip.x * d), fl + 1).setAlpha(fade * clamp(1 - (fl - y) / 420, 0.25, 1)).setScale((f.alive ? 1 : 1.5) / ART.scale, 1 / ART.scale);
  }
  /** Pelerin/atkı: küçük bir ip simülasyonu, omuza bağlı. */
  private moveCloth(x: number, y: number, dt: number, time: number) {
    if (!this.rope) return;
    const f = this.f, b = f.bones, d = f.dir, cape = f.armor.look.cloth === 'cape', c = Math.cos(b.torso), s = Math.sin(b.torso);
    const lx = b.neck.x + (cape ? -9 : -9) * c - 5 * s, ly = b.neck.y + (cape ? -9 : -9) * s + 5 * c, ax = x + lx * d, ay = y + ly, q = this.cloth;
    if (!this.clothReady || Math.abs(q[0].x - ax) > 160) { q.forEach((p, i) => { p.x = p.ox = ax - d * i; p.y = p.oy = ay + i * this.seg; }); this.clothReady = true; }
    const n = q.length, h = 1 / 90;
    this.clothT = Math.min(this.clothT + dt, 0.12);
    for (; this.clothT >= h; this.clothT -= h) {
      for (let i = 1; i < n; i++) {
        const p = q[i], vx = clamp((p.x - p.ox) * 0.93, -9, 9), vy = clamp((p.y - p.oy) * 0.93, -7, 9); p.ox = p.x; p.oy = p.y;
        p.x += vx + (-d * 60 + Math.sin(time * 2.1 + i * 0.7) * 70 - f.vx * 0.5) * h * h * i * 0.5; p.y += vy + (cape ? 1100 : 780) * h * h;
      }
      for (let k = 0; k < 6; k++) {
        q[0].x = ax; q[0].y = ay;
        for (let i = 1; i < n; i++) {
          const a = q[i - 1], p = q[i], dx = p.x - a.x, dy = p.y - a.y, l = Math.hypot(dx, dy) || 0.01, m = (l - this.seg) / l;
          if (i === 1) { p.x -= dx * m; p.y -= dy * m; } else { a.x += dx * m * 0.5; a.y += dy * m * 0.5; p.x -= dx * m * 0.5; p.y -= dy * m * 0.5; }
          // Kumaş gövdenin önüne geçmesin, yere girmesin
          const lim = (x + (b.hip.x - (cape ? 6 : 3)) * d - p.x) * d; if (f.alive && lim < 0) p.x += lim * d;
          if (p.y > f.floorY - 2) p.y = f.floorY - 2;
        }
      }
    }
    const pts = this.rope.points as Phaser.Math.Vector2[];
    for (let i = 0; i < n; i++) { pts[i].x = (q[i].x - x) * d * ART.scale; pts[i].y = (q[i].y - y) * ART.scale; }
    this.rope.setDirty();
  }
  destroy() { this.root.destroy(true); this.tag.destroy(true); this.shadow.destroy(); }
}
export { INK };
