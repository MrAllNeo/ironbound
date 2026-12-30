import { armorOf, balance, bowOf, meleeOf, slotItems, thrownOf, type Slot } from '../data';
import type { BattleScene, Stats } from '../render/BattleScene';
import type { TouchInput } from '../input/TouchInput';
import type { Sfx } from '../audio/Sfx';
import { savePrefs, type Prefs } from '../storage/save';
import { drawIcon } from './icons';
import { getLang, setLang, t } from './i18n';

const SLOTS: Slot[] = ['armor', 'melee', 'bow', 'thrown'];
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;

export class Ui {
  private menu = $('#menu'); private hud = $('#hud'); private modal = $('#modal'); private scene!: BattleScene; private sig = '';
  constructor(private prefs: Prefs, private sfx: Sfx, private touch: TouchInput) { setLang(prefs.lang); }
  attach(s: BattleScene) { this.scene = s; this.drawMenu(); this.menu.hidden = false; }
  get rivalGear() { return { armor: this.prefs.rivalArmor, melee: 'sword', bow: 'shortbow', thrown: 'kunai' }; }

  private facts(slot: Slot, id: string): [string, string][] {
    if (slot === 'armor') { const a = armorOf(id); return [[t('defense'), String(a.defense)], [t('speed'), t(a.speed)], [t('block'), `%${Math.round(a.shield.block * 100)}`]]; }
    if (slot === 'melee') { const m = meleeOf(id); return [[t('damage'), String(m.damage)], [t('hit'), `%${m.hit}`], [t('reach'), String(m.length)]]; }
    if (slot === 'bow') { const b = bowOf(id); return [[t('damage'), String(b.damage)], [t('hit'), `%${b.hit}`], [t('draw'), `${b.draw.toFixed(1)} ${t('sec')}`]]; }
    const q = thrownOf(id); return [[t('damage'), String(q.damage)], [t('hit'), `%${q.hit}`], [t('ammo'), String(q.ammo)]];
  }
  private arrows = (slot: string) => [`<button class="ar" data-go="${slot}:-1" aria-label="${t('prev')}">‹</button>`, `<button class="ar" data-go="${slot}:1" aria-label="${t('next')}">›</button>`];
  private drawMenu() {
    const p = this.prefs;
    this.menu.innerHTML = `<header><h1>${t('title')}</h1><p>${t('sub')}</p></header>
      <section class="sheet">${SLOTS.map((s) => { const id = p.player[s], [a, b] = this.arrows(s); return `<div class="row">${a}<canvas data-ic="${s}:${id}"></canvas><div class="what"><small>${t(s)}</small><strong>${t(id)}</strong><span>${this.facts(s, id).map(([k, v]) => `${k} <b>${v}</b>`).join('<i></i>')}</span></div>${b}</div>`; }).join('')}
        <div class="foe"><div class="seg" role="group" aria-label="${t('rival')}">${(['dummy', 'sword', 'archer'] as const).map((k) => `<button data-foe="${k}" aria-pressed="${p.rival === k}">${t('r_' + k)}</button>`).join('')}</div>
        <div class="mini">${this.arrows('rival')[0]}<span><small>${t('rivalArmor')}</small><strong>${t(p.rivalArmor)}</strong></span>${this.arrows('rival')[1]}</div></div>
        <button class="go" data-act="fight">${t('fight')}</button></section>
      <nav>${this.corner()}</nav>`;
    this.menu.querySelectorAll<HTMLCanvasElement>('canvas[data-ic]').forEach((c) => { const [s, id] = c.dataset.ic!.split(':'); drawIcon(c, s as Slot, id, 40); });
    this.menu.onclick = (e) => this.click(e);
  }
  private corner() { return `<button data-act="lang">${getLang() === 'tr' ? 'EN' : 'TR'}</button><button data-act="mute" aria-label="${t('sound')}" aria-pressed="${this.prefs.muted}"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${this.prefs.muted ? '<path d="M16 9l5 6M21 9l-5 6"/>' : '<path d="M16 9q3 3 0 6M18.6 6.6q5 5.400 0 10.800"/>'}</svg></button>${document.fullscreenEnabled ? `<button data-act="full" aria-label="${t('full')}"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></button>` : ''}`; }
  private click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; this.sfx.unlock(); this.sfx.play('click'); const p = this.prefs, d = b.dataset;
    if (d.go) { const [slot, n] = d.go.split(':'), key = (slot === 'rival' ? 'armor' : slot) as Slot, list = slotItems[key], cur = slot === 'rival' ? p.rivalArmor : p.player[key], id = list[(list.findIndex((x) => x.id === cur) + +n + list.length) % list.length].id; if (slot === 'rival') p.rivalArmor = id; else p.player[key] = id; this.scene.setGear({ ...p.player }, this.rivalGear); }
    if (d.foe) p.rival = d.foe as Prefs['rival'];
    if (d.act === 'fight') { this.menu.hidden = true; this.hud.hidden = false; this.begin(); savePrefs(p); return; }
    if (d.act === 'lang') { p.lang = getLang() === 'tr' ? 'en' : 'tr'; setLang(p.lang); }
    if (d.act === 'mute') { p.muted = !p.muted; this.sfx.setMuted(p.muted); }
    if (d.act === 'full') this.full();
    const keep = d.go ? `[data-go="${d.go}"]` : d.foe ? `[data-foe="${d.foe}"]` : `[data-act="${d.act}"]`; savePrefs(p); this.drawMenu(); this.menu.querySelector<HTMLElement>(keep)?.focus({ preventScroll: true });
  }
  private full() { try { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {}); } catch { /* izin verilmedi */ } }

  private begin() {
    this.sig = ''; this.modal.hidden = true; const s = this.scene;
    this.hud.innerHTML = `<div class="plate"><span class="b">${t('you')}</span><b id="s1">0</b><i></i><b id="s2">0</b><span class="r">${t('foe')}</span></div>
      <div class="hp me"><i></i></div><div class="hp foe"><i></i></div><button class="pz" aria-label="${t('pause')}"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button>
      <div class="kit"><div class="slot" id="k1"><canvas></canvas></div><div class="slot" id="k2"><canvas></canvas><b></b></div></div><p class="tip"></p>`;
    s.start(this.prefs.rival); $('.pz', this.hud).onclick = () => { this.sfx.play('click'); this.pause(); };
    const tip = $('.tip', this.hud); tip.textContent = (s.practice ? t('practice') : t('goal', { n: balance.match.goal })) + ' · ' + t(matchMedia('(pointer: coarse)').matches ? 'touchTip' : 'keys'); tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = '';
    this.touch.el.hidden = !(this.touch.active || matchMedia('(pointer: coarse)').matches); this.hud.classList.toggle('touching', !this.touch.el.hidden);
  }
  /** Göstergeler yalnız değer değişince yenilenir. */
  refresh() {
    const s = this.scene; if (!s || this.hud.hidden || s.state === 'menu') return; const p = s.player, q = s.rival, ammo = p.ammo[p.thrown.id];
    const sig = [p.score, q.score, Math.round(p.hp), Math.round(q.hp), p.mode, p.melee.id, p.bow.id, p.thrown.id, ammo, this.touch.el.hidden].join(); if (sig === this.sig) return; this.sig = sig;
    $('#s1').textContent = String(p.score); $('#s2').textContent = String(q.score); $('.hp.me i', this.hud).style.transform = `scaleX(${p.hp / p.maxHp})`; $('.hp.foe i', this.hud).style.transform = `scaleX(${q.hp / q.maxHp})`;
    const bow = p.mode === 'bow', now: [Slot, string] = bow ? ['bow', p.bow.id] : ['melee', p.melee.id], other: [Slot, string] = bow ? ['melee', p.melee.id] : ['bow', p.bow.id];
    drawIcon($<HTMLCanvasElement>('#k1 canvas'), ...now, 46); drawIcon($<HTMLCanvasElement>('#k2 canvas'), 'thrown', p.thrown.id, 46); $('#k2 b').textContent = String(ammo); $('#k2').classList.toggle('off', bow || ammo < 1);
    const set = (b: 'attack' | 'throw' | 'swap' | 'next', ic: [Slot, string] | null, label: string, px: number) => { const el = this.touch.button(b); if (ic) drawIcon($<HTMLCanvasElement>('canvas', el), ic[0], ic[1], px); $('b', el).textContent = label; };
    set('attack', now, bow ? t('tShoot') : t('tAttack'), 54); set('swap', other, bow ? t('tSwap2') : t('tSwap'), 34); set('throw', ['thrown', p.thrown.id], `${t('tThrow')} ${ammo}`, 36); set('next', null, t('tNext'), 0); $('b', this.touch.button('jump')).textContent = t('tJump');
    this.touch.button('throw').classList.toggle('off', bow || ammo < 1);
  }
  pause() { const s = this.scene; if (!s) return; if (s.state === 'fight') { s.enter('pause'); this.dialog(t('paused'), '', [['resume', t('resume')], ['gear', t('gear')]]); } else if (s.state === 'pause') { this.modal.hidden = true; s.enter('fight'); } }
  finish(won: boolean, st: Stats) {
    const s = this.scene, pct = st.tries ? Math.min(100, Math.round((st.hits / st.tries) * 100)) : 0;
    this.dialog(won ? t('won') : t('lost'), `<p class="score"><b class="b">${s.player.score}</b><b class="r">${s.rival.score}</b></p><dl><div><dt>${t('hits')}</dt><dd>%${pct}</dd></div><div><dt>${t('heads')}</dt><dd>${st.heads}</dd></div><div><dt>${t('blocks')}</dt><dd>${st.blocks}</dd></div></dl>`, [['again', t('again')], ['gear', t('gear')]]);
  }
  private dialog(title: string, body: string, acts: [string, string][]) {
    this.touch.el.hidden = true; this.modal.innerHTML = `<div class="box" role="dialog" aria-label="${title}"><h2>${title}</h2>${body}<div class="acts">${acts.map(([a, l], i) => `<button data-a="${a}" class="${i ? 'plain' : 'go'}">${l}</button>`).join('')}</div></div>`; this.modal.hidden = false;
    const born = performance.now(); // maç bitince basılı kalan tuş ekranı hemen kapatmasın
    this.modal.onclick = (e) => { if (performance.now() - born < 450) return; const a = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset.a; if (!a) return; this.sfx.play('click'); this.modal.hidden = true; if (a === 'resume') { this.scene.enter('fight'); this.touch.el.hidden = !this.hud.classList.contains('touching'); } else if (a === 'again') this.begin(); else { this.hud.hidden = true; this.scene.enter('menu'); this.drawMenu(); this.menu.hidden = false; } };
    $('button', this.modal).focus({ preventScroll: true });
  }
}
