import { TEAMS, arenaOf, arenas, armorOf, balance, boosts, bowOf, campaign, meleeOf, modes, slotItems, squad, story, thrownOf, throwns, type Loadout, type ModeId, type Slot } from '../data';
import type { BattleScene, Stats } from '../render/BattleScene';
import type { TouchInput } from '../input/TouchInput';
import type { DesktopInput } from '../input/DesktopInput';
import type { Sfx } from '../audio/Sfx';
import type { Music } from '../audio/Music';
import { DYE_LIST, FORMATS, type SaveManager } from '../storage/save';
import { createMatch, rewardFor, type Request } from '../game/match';
import { drawFace, drawIcon, drawPanel } from '../render/art/portrait';
import { mix } from '../render/art/Pen';
import { getLang, setLang, t } from './i18n';

type Screen = 'home' | 'map' | 'armory' | 'modes' | 'brawl' | 'settings' | 'help';
type Tab = Slot | 'boost';
const TABS: Tab[] = ['armor', 'melee', 'bow', 'thrown', 'boost'], MODES: ModeId[] = ['paladin', 'archer', 'king'];
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const coarse = () => matchMedia('(pointer: coarse)').matches;
const arenaName = (id: string) => t(id === 'tourney' ? 'tourneyA' : id);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const I = { gold: '<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M8 10h8l-1.5 3H13v2l2 2H9l2-2v-2H9.5z"/></svg>', back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', lock: '<svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>', check: '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>' };
/** Türkçede "2'ye 3", İngilizcede "2 vs 3". */
const versus = (a: number, b: number) => (getLang() === 'tr' ? `${a}'${['e', 'e', 'ye', 'e', 'e'][a]} ${b}` : `${a} vs ${b}`);
/** Android kabuğunun köprüsü; tarayıcıda yoktur. */
interface Shell { saveFile(name: string, text: string): void; quit(): void }
/** Maçtaki takımların kalabalığı: iki takım varsa "2'ye 3", daha çoksa "1v2v2". */
const sides = (allies: number, foes: { team?: string }[]) => { const n = TEAMS.map((k, i) => (i ? foes.filter((f) => (f.team ?? 'red') === k).length : allies + 1)).filter(Boolean); return n.length > 2 ? n.join('v') : versus(n[0], n[1]); };
/** Gece ve mağara arenalarının rengi, üstündeki yazı okunacak kadar açılır. */
const soft = (c: string) => mix(c, '#f2e6c6', 0.48);
const shell = () => (window as unknown as { OrsApp?: Shell }).OrsApp;
const framed = window.self !== window.top;

export class Ui {
  private menu = $('#menu'); private hud = $('#hud'); private modal = $('#modal'); private busy = $('#load'); private toastEl = $('#toast'); private scene!: BattleScene; private sig = ''; private screen: Screen = 'home';
  private who = 0; private tab: Tab = 'armor'; private pick = ''; private node = 0; private round = 0; private req: Request = { kind: 'practice' }; private toastT = 0; private onBack: (() => void) | null = null;
  constructor(private save: SaveManager, private sfx: Sfx, private music: Music, private touch: TouchInput, private desktop: DesktopInput) {
    setLang(this.S.set.lang); this.applySettings();
    this.menu.onclick = (e) => this.click(e); this.menu.oninput = (e) => this.input(e);
  }
  private get S() { return this.save.data; }
  attach(s: BattleScene) { this.scene = s; this.open('home'); this.menu.hidden = false; }
  private applySettings() { const s = this.S.set; this.sfx.setVolume(s.sfx); this.music.setVolume(s.music); this.touch.style(s.btnSize, s.btnAlpha); }
  /** İlk dokunuşta ses açılır; müzik o an başlar. */
  wake() { this.sfx.unlock(); if (!this.scene) return; if (this.scene.state === 'menu') this.music.play(7); else if (this.scene.match) this.music.play(this.scene.match.music); }
  toast(s: string) { this.toastEl.textContent = s; this.toastEl.hidden = false; this.toastEl.style.animation = 'none'; void this.toastEl.offsetWidth; this.toastEl.style.animation = ''; clearTimeout(this.toastT); this.toastT = window.setTimeout(() => (this.toastEl.hidden = true), 2000); }

  // ---------------- Menü ekranları ----------------
  private open(s: Screen, keep = '') {
    const was = this.screen; this.screen = s; if (s === 'armory' && was !== 'armory') { this.who = 0; this.tab = 'armor'; this.pick = this.S.team[0].armor; } if (s === 'map') { if (was !== 'map') this.round = this.S.cleared >= campaign.length ? 1 : 0; this.node = was === 'map' ? this.node : Math.min(this.done, campaign.length - 1); }
    if (was === 'armory' && s !== 'armory') this.model(); const head = s === 'home' ? '' : `<button class="ic back" data-go="home" aria-label="${t('back')}">${I.back}</button><h2>${t({ map: 'stages', armory: 'armory', modes: 'freeModes', settings: 'settings', help: 'help', brawl: 'brawl' }[s as 'map'])}</h2>`;
    const scroll = this.menu.querySelector('.scroll')?.scrollTop ?? 0;
    this.menu.className = s; this.menu.innerHTML = `<header>${s === 'home' ? `<div><h1>${t('title')}</h1><p>${t('sub')}</p></div>` : head}<span class="gold">${I.gold}<b>${this.S.gold}</b></span></header>${this[s]()}`;
    if (was === s) { const el = this.menu.querySelector('.scroll'); if (el) el.scrollTop = scroll; }
    this.menu.querySelectorAll<HTMLCanvasElement>('canvas[data-ic]').forEach((c) => { const [k, id] = c.dataset.ic!.split(':'); drawIcon(c, k as Slot, id, +(c.dataset.px ?? 40)); });
    this.menu.querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach((c) => { const [f, a] = c.dataset.face!.split(':'); drawFace(c, f, a, 40); });
    this.onBack = s === 'home' ? null : () => this.open(s === 'brawl' ? 'modes' : 'home'); if (keep) this.menu.querySelector<HTMLElement>(keep)?.focus({ preventScroll: true });
    if (was !== s) this.menu.querySelector('.now')?.scrollIntoView({ block: 'center' });
  }
  /** Seçili turda geçilen bölüm sayısı. */
  private get done() { return this.round ? this.S.cleared2 : this.S.cleared; }
  private home() {
    const two = this.S.cleared >= campaign.length, n = two ? this.S.cleared2 : this.S.cleared, done = n >= campaign.length, st = campaign[Math.min(n, campaign.length - 1)];
    return `<nav class="main"><button class="go big" data-act="continue"><strong>${t(done ? 'playDone' : two ? 'cup2' : n ? 'play' : 'playNew')}</strong><small>${done ? '' : `${this.nodeName(n)} · ${arenaName(st.arena)} · ${sides(st.allies, st.foes)}`}</small></button>
      ${[['map', 'stages'], ['armory', 'armory'], ['modes', 'freeModes'], ['settings', 'settings'], ['help', 'help']].map(([s, k]) => `<button class="plain" data-go="${s}">${t(k)}</button>`).join('')}${document.fullscreenEnabled && !shell() ? `<button class="plain" data-act="full">${t('full')}</button>` : `<button class="plain" data-act="practice">${t('practice')}</button>`}</nav>`;
  }
  private nodeName(i: number) { const boss = campaign[i]?.boss; return boss ? t('bossN') : t('stageN', { n: campaign.slice(0, i + 1).filter((s) => !s.boss).length }); }
  private map() {
    const S = this.S, D = this.done, i = this.node, st = campaign[i], open = i <= D, first = i >= D, pay = Math.round(st.reward * (this.round ? balance.forge.round2.reward : 1) * (first ? 1 : balance.economy.replayShare));
    const cups = S.cleared >= campaign.length ? `<div class="seg cups" role="group">${[0, 1].map((k) => `<button data-round="${k}" aria-pressed="${k === this.round}">${t(k ? 'cup2' : 'cup1')}</button>`).join('')}</div>` : '';
    return `${cups}<div class="split"><ol class="nodes scroll">${campaign.map((s, k) => { const sky = arenaOf(s.arena).theme.sky; return `<li><button data-node="${k}" aria-pressed="${k === i}" class="${s.boss ? 'boss ' : ''}${k < D ? 'done' : k === D ? 'now' : 'shut'}" style="--a:${soft(sky[0])};--b:${soft(sky[2])}"><b>${s.boss ? '★' : campaign.slice(0, k + 1).filter((q) => !q.boss).length}</b><small>${arenaName(s.arena)}</small>${k < D ? I.check : k > D ? I.lock : ''}</button></li>`; }).join('')}</ol>
      <section class="sheet info"><h3>${st.boss ? t(st.foes[0].name!) : this.nodeName(i)}</h3><p>${arenaName(st.arena)} · ${sides(st.allies, st.foes)} · ${t('goalN', { n: st.goal })}</p>${st.foes.some((f) => f.team) ? `<p>${t('ffa_d')}</p>` : ''}<div class="foes">${st.foes.map((f) => `<span><canvas data-ic="armor:${f.gear.armor}"></canvas><canvas data-ic="${f.style === 'archer' ? 'bow:' + f.gear.bow : 'melee:' + f.gear.melee}"></canvas></span>`).join('')}</div>
      <p class="pay">${t(first ? 'reward' : 'again2')} ${I.gold}<b>${pay}</b></p><button class="go" data-act="stage" ${open ? '' : 'disabled'}>${open ? t('start') : t('locked')}</button></section></div>`;
  }
  private modes() { return `<div class="cards">${MODES.map((m) => `<section class="sheet"><h3>${t(m === 'king' ? 'king_m' : m)}</h3><p>${t(m + '_d')}</p><p class="best">${arenaName(modes[m].arena)} · ${t('best', { n: this.S.best[m] })}</p><div class="two"><button class="go" data-mode="${m}">${t('start')}</button><button class="plain" data-share="${m}" ${this.S.best[m] ? '' : 'disabled'}>${t('share')}</button></div></section>`).join('')}<section class="sheet"><h3>${t('brawl')}</h3><p>${t('brawl_d')}</p><p class="best">${arenaName(this.S.brawl.arena)} · ${this.S.brawl.sizes.join('v')}</p><div class="two"><button class="go" data-go="brawl">${t('setup')}</button></div></section></div>`; }
  /** Serbest kapışma ayarı: arena, takım düzeni, hedef ve zorluk. */
  private brawl() {
    const B = this.S.brawl, seg = (k: string, opts: [string, string][], cur: string) => `<div class="seg wrap" role="group" aria-label="${t(k)}">${opts.map(([v, l]) => `<button data-br="${k}:${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
    return `<div class="split"><ol class="nodes scroll">${arenas.map((a) => `<li><button data-br="arena:${a.id}" aria-pressed="${a.id === B.arena}" class="done" style="--a:${soft(a.theme.sky[0])};--b:${soft(a.theme.sky[2])}"><small>${arenaName(a.id)}</small></button></li>`).join('')}</ol>
      <section class="sheet info"><h3>${t('teamsN')}</h3>${seg('sizes', FORMATS.map((f) => [f.join('v'), f.join('v')]), B.sizes.join('v'))}<h3>${t('goalW')}</h3>${seg('goal', [['3', '3'], ['5', '5'], ['8', '8'], ['12', '12']], String(B.goal))}<h3>${t('foeSkill')}</h3>${seg('skill', [['0.2', t('easy')], ['0.45', t('mid')], ['0.75', t('hard')]], String(B.skill))}<button class="go" data-act="brawl">${t('start')}</button></section></div>`;
  }
  private help() { return `<section class="sheet wide scroll"><ul class="tips">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `<li>${t('help' + i)}</li>`).join('')}</ul><p class="keys">${t(coarse() ? 'touchTip' : 'keys')}</p><button class="plain" data-act="practice">${t('practice')}</button></section>`; }

  private gearOf(who: number): Loadout { return this.S.team[who]; }
  private model() { const id = this.who ? squad[this.who - 1].id : 'hero'; this.scene.showMenu({ ...this.gearOf(this.who) }, id, this.S.dyes); }
  private facts(tab: Tab, id: string): [string, string, number][] {
    const up = 1 + (this.S.forge[id] ?? 0) * balance.forge.perLevel, k = (n: number) => Math.round(n * up);
    if (tab === 'armor') { const a = armorOf(id); return [[t('defense'), String(k(a.defense)), k(a.defense)], [t('speed'), t(a.speed), balance.speed[a.speed]], [t('block'), `%${Math.round(a.shield.block * 100)}`, a.shield.block]]; }
    if (tab === 'melee') { const m = meleeOf(id); return [[t('damage'), String(k(m.damage)), k(m.damage)], [t('hit'), `%${m.hit}`, m.hit], [t('reach'), String(m.length), m.length], [t('rate'), `${m.time.toFixed(2)} ${t('sec')}`, -m.time]]; }
    if (tab === 'bow') { const b = bowOf(id); return [[t('damage'), String(k(b.damage)), k(b.damage)], [t('hit'), `%${b.hit}`, b.hit], [t('draw'), `${b.draw.toFixed(2)} ${t('sec')}`, -b.draw]]; }
    const q = thrownOf(id); return [[t('damage'), String(q.damage), q.damage], [t('hit'), `%${q.hit}`, q.hit], [t('ammo'), String(q.ammo), q.ammo]];
  }
  private armory() {
    const S = this.S, tab = this.tab, g = this.gearOf(this.who), mates = [{ id: 'hero', from: 0 }, ...squad], tabs = this.who ? TABS.slice(0, 4) : TABS;
    const members = `<div class="mates">${mates.map((m, i) => { const ok = S.cleared >= m.from; return `<button data-who="${i}" aria-pressed="${i === this.who}" ${ok ? '' : 'disabled'} aria-label="${t(i ? m.id : 'you')}"><canvas data-face="${m.id}:${S.team[i].armor}"></canvas><small>${ok ? t(i ? m.id : 'you') : t('stageN', { n: campaign.slice(0, m.from + 1).filter((s) => !s.boss).length })}</small></button>`; }).join('')}</div>`;
    const bar = `<div class="tabs">${tabs.map((k) => `<button data-tab="${k}" aria-pressed="${k === tab}">${t(k)}</button>`).join('')}</div>`;
    if (tab === 'boost') return `<section class="sheet shop">${members}${bar}<div class="scroll boostlist">${boosts.map((b, i) => `<div class="brow"><canvas data-ic="boost:${b.id}"></canvas><div class="what"><strong>${t(b.id)}</strong><span>${t(b.id + '_d')}</span><span>${t('have', { n: S.boosts[i] })}</span></div><button class="go" data-boost="${i}" ${S.gold < b.price ? 'disabled' : ''}>${I.gold}${b.price}</button></div>`).join('')}</div></section>`;
    const id = this.pick, it = slotItems[tab].find((x) => x.id === id)!, shut = it.tier > S.cleared, worn = g[tab] === id, own = tab === 'thrown' ? S.stock[id] ?? 0 : S.owned[id] ?? 0, free = tab === 'thrown' ? own : this.save.free(id, this.who), base = this.facts(tab, g[tab]);
    const facts = this.facts(tab, id).map(([k, v, n], i) => { const d = n - base[i][2]; return `<span>${k} <b class="${worn || Math.abs(d) < 1e-6 ? '' : d > 0 ? 'up' : 'dn'}">${v}</b></span>`; }).join('');
    const price = `${I.gold}${it.price}`, buy = (l: string, cls = 'go') => `<button class="${cls}" data-act="buy" ${S.gold < it.price ? 'disabled' : ''}>${l} ${price}</button>`; let act = '';
    if (shut) act = `<p class="note">${t('needStage', { n: campaign.slice(0, it.tier).filter((s) => !s.boss).length })}</p>`;
    else if (tab === 'thrown') act = (worn ? `<span class="tag">${t('worn')}</span>` : `<button class="plain" data-act="equip">${t('equip')}</button>`) + (this.who ? '' : buy(t('pack', { n: thrownOf(id).pack })));
    else if (worn) act = `<span class="tag">${t('worn')}</span>`; else act = free > 0 ? `<button class="go" data-act="equip">${t('equip')}</button>` : buy(own ? t('buyMore') : t('buy'));
    if (tab === 'armor' && !this.who && own > 0 && !worn) { const on = S.wardrobe.includes(id); act += `<button class="plain" data-act="carry" aria-pressed="${on}">${on ? t('carried', { n: S.wardrobe.length }) : t('carry')}</button>`; }
    // Ocak ve boyahane: sahip olunan parça güçlendirilir, zırh boyanır.
    const lvl = S.forge[id] ?? 0, fc = own > 0 && !shut ? this.save.forgeCost(tab, id) : null; if (fc !== null) act += `<button class="plain" data-act="forge" ${S.gold < fc ? 'disabled' : ''}>${t('forge')} ${I.gold}${fc}</button>`;
    const trait = tab === 'melee' ? meleeOf(id).trait : 'none', dyes = tab === 'armor' && own > 0 ? `<div class="dyes" role="group" aria-label="${t('dye')}">${DYE_LIST.map((d) => `<button data-dye="${d.col}" aria-pressed="${(S.dyes[id] ?? '') === d.col}" aria-label="${t(d.id)}${d.price ? ' ' + d.price : ''}" title="${t(d.id)}" style="--c:${d.col || armorOf(id).look.main}" ${S.gold < d.price && (S.dyes[id] ?? '') !== d.col ? 'disabled' : ''}><small>${d.price || ''}</small></button>`).join('')}</div>` : '';
    return `<section class="sheet shop">${members}${bar}<div class="grid scroll">${slotItems[tab].map((x) => { const lock = x.tier > S.cleared, n = tab === 'thrown' ? S.stock[x.id] ?? 0 : S.owned[x.id] ?? 0; return `<button data-pick="${x.id}" aria-pressed="${x.id === id}" aria-label="${t(x.id)}" class="${lock ? 'shut' : ''} ${g[tab] === x.id ? 'worn' : ''}"><canvas data-ic="${tab}:${x.id}" data-px="62"></canvas><small>${lock ? I.lock : n && tab === 'thrown' ? '×' + n : n ? (S.forge[x.id] ? '+' + S.forge[x.id] : I.check) : x.price}</small></button>`; }).join('')}</div>
      <div class="detail"><div class="what"><strong>${t(id)}${lvl ? ` <em>+${lvl}</em>` : ''}</strong><span>${facts}</span>${trait !== 'none' ? `<span class="trait">${t('tr_' + trait)}</span>` : ''}</div><div class="acts">${act}</div>${dyes}</div></section>`;
  }
  private settings() {
    const s = this.S.set, seg = (k: string, opts: [string | number, string][], cur: string | number) => `<div class="seg" role="group" aria-label="${t(k)}">${opts.map(([v, l]) => `<button data-set="${k}:${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`, row = (k: string, c: string, d = '') => `<div class="set"><label>${t(k)}${d ? `<small>${d}</small>` : ''}</label>${c}</div>`;
    const range = (k: string, l: string, min: number, max: number, v: number) => row(l, `<input type="range" id="r-${k}" data-range="${k}" min="${min}" max="${max}" step="0.05" value="${v}" aria-label="${t(l)}">`), flip = (k: 'arrows' | 'numbers' | 'haptic', l: string) => row(l, `<button class="switch" role="switch" data-flip="${k}" aria-checked="${s[k]}" aria-label="${t(l)}"><i></i></button>`);
    return `<section class="sheet wide scroll sets">${row('quality', seg('quality', [[0, t('low')], [1, t('mid')], [2, t('high')]], s.quality))}${row('level', seg('level', [['balanced', t('balanced')], ['classic', t('classic')]], s.level), t('level_d'))}${range('sfx', 'sfx', 0, 1, s.sfx)}${range('music', 'music', 0, 1, s.music)}${flip('arrows', 'arrowsOpt')}${flip('numbers', 'numbersOpt')}${flip('haptic', 'haptic')}${range('btnSize', 'btnSize', 0.7, 1.4, s.btnSize)}${range('btnAlpha', 'btnAlpha', 0.25, 1, s.btnAlpha)}${row('language', seg('lang', [['tr', 'Türkçe'], ['en', 'English']], s.lang))}
      <h3>${t('backup')}</h3><p>${t('backup_d')}</p><div class="two"><button class="plain" data-act="copy">${t('copySave')}</button>${framed ? '' : `<button class="plain" data-act="file">${t('fileSave')}</button>`}<label class="plain file">${t('fileLoad')}<input type="file" id="load-file" accept=".json,application/json,text/plain"></label></div><textarea id="paste" rows="2" placeholder="${t('pasteHere')}" spellcheck="false"></textarea><div class="two"><button class="plain" data-act="paste">${t('paste')}</button><button class="plain danger" data-act="reset">${t('reset')}</button></div></section>`;
  }

  private click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; this.wake(); const d = b.dataset, S = this.S; if (d.act !== 'buy' && !d.boost) this.sfx.play('click');
    if (d.go) return this.open(d.go as Screen);
    if (d.node) { this.node = +d.node; return this.open('map', `[data-node="${d.node}"]`); }
    if (d.round) { this.round = +d.round; this.node = Math.min(this.done, campaign.length - 1); return this.open('map', `[data-round="${d.round}"]`); }
    if (d.br) { const [k, v] = d.br.split(':'), B = S.brawl; if (k === 'arena') B.arena = v; else if (k === 'sizes') B.sizes = v.split('v').map(Number); else if (k === 'goal') B.goal = +v; else B.skill = +v; this.save.write(); return this.open('brawl', `[data-br="${d.br}"]`); }
    if (d.dye !== undefined) { if (this.save.dye(this.pick, d.dye)) this.sfx.play('splash'); this.model(); this.try_(); return this.open('armory', `[data-dye="${d.dye}"]`); }
    if (d.mode) return this.launch({ kind: 'mode', id: d.mode as ModeId });
    if (d.share) { const m = d.share as ModeId; return this.copy(t('shareText', { m: t(m === 'king' ? 'king_m' : m), n: S.best[m] })); }
    if (d.who) { this.who = +d.who; if (this.tab === 'boost') this.tab = 'armor'; this.pick = this.gearOf(this.who)[this.tab as Slot]; this.model(); return this.open('armory', `[data-who="${d.who}"]`); }
    if (d.tab) { this.tab = d.tab as Tab; if (this.tab !== 'boost') this.pick = this.gearOf(this.who)[this.tab]; this.try_(); return this.open('armory', `[data-tab="${d.tab}"]`); }
    if (d.pick) { this.pick = d.pick; this.try_(); return this.open('armory', `[data-pick="${d.pick}"]`); }
    if (d.boost) { const i = +d.boost; if (this.save.spend(boosts[i].price)) { S.boosts[i]++; this.save.write(); this.sfx.play('coin'); } return this.open('armory', `[data-boost="${i}"]`); }
    if (d.flip) { const k = d.flip as 'arrows'; S.set[k] = !S.set[k]; this.save.write(); return this.open('settings', `[data-flip="${k}"]`); }
    if (d.set) { const [k, v] = d.set.split(':'); if (k === 'quality') { S.set.quality = +v as 0; this.model(); } else if (k === 'level') S.set.level = v as 'classic'; else { S.set.lang = v as 'tr'; setLang(S.set.lang); } this.save.write(); return this.open('settings', `[data-set="${d.set}"]`); }
    switch (d.act) {
      case 'continue': { const two = S.cleared >= campaign.length, n = two ? S.cleared2 : S.cleared; return this.launch({ kind: 'stage', index: n >= campaign.length ? 0 : n, round: two ? 1 : 0 }); }
      case 'stage': return this.launch({ kind: 'stage', index: this.node, round: this.round }); case 'brawl': return this.launch({ kind: 'brawl', ...S.brawl, sizes: [...S.brawl.sizes] });
      case 'forge': if (this.save.forgeUp(this.tab as Slot, this.pick)) { this.sfx.play('clang'); this.try_(); } return this.open('armory', '[data-act="forge"]'); case 'practice': return this.launch({ kind: 'practice' }); case 'full': return this.full();
      case 'buy': { const s = this.tab as Slot; if (this.save.buy(s, this.pick)) { this.sfx.play('coin'); if (s !== 'thrown') { this.save.equip(this.who, s, this.pick); this.try_(); } } return this.open('armory', '[data-act]'); }
      case 'equip': this.save.equip(this.who, this.tab as Slot, this.pick); this.sfx.play('armor'); this.try_(); return this.open('armory');
      case 'carry': { const w = S.wardrobe, i = w.indexOf(this.pick); if (i >= 0) w.splice(i, 1); else { if (w.length >= 3) w.splice(w.findIndex((x) => x !== S.team[0].armor), 1); w.push(this.pick); } this.save.write(); return this.open('armory', '[data-act="carry"]'); }
      case 'copy': return this.copy(this.save.export()); case 'file': return this.toFile(); case 'paste': return this.offerLoad($<HTMLTextAreaElement>('#paste').value);
      case 'reset': return this.ask(t('resetSure'), t('yesErase'), () => { this.save.reset(); this.who = 0; this.model(); this.open('home'); });
    }
  }
  private input(e: Event) {
    const el = e.target as HTMLInputElement; if (el.id === 'load-file' && el.files?.[0]) { void el.files[0].text().then((x) => this.offerLoad(x)); el.value = ''; return; }
    const k = el.dataset.range as 'sfx' | 'music' | 'btnSize' | 'btnAlpha' | undefined; if (!k) return; this.S.set[k] = +el.value; this.applySettings(); if (k === 'sfx') this.sfx.play('swing'); if (k === 'music') this.wake(); this.save.write();
  }
  /** Seçilen parçayı satın almadan sahnedeki karaktere giydirir. */
  private try_() { const g = { ...this.gearOf(this.who) }; if (this.tab !== 'boost') g[this.tab] = this.pick; this.scene.preview(g, this.tab); this.scene.pose(this.tab); }
  private copy(s: string) { const old = () => { const a = document.createElement('textarea'); a.value = s; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; }; void (navigator.clipboard ? navigator.clipboard.writeText(s).then(() => true, old) : Promise.resolve(old())).then((ok) => { if (ok) this.toast(t('copied')); }); }
  private toFile() { const s = this.save.export(), sh = shell(); if (sh) return sh.saveFile('ors-kayit.json', s); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'application/json' })); a.download = 'ors-kayit.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  private offerLoad(x: string) { this.ask(t('loadSure'), t('yesLoad'), () => { if (this.save.import(x.trim())) { setLang(this.S.set.lang); this.applySettings(); this.who = 0; this.model(); this.open('home'); this.toast(t('loaded')); } else this.toast(t('badSave')); }); }
  private full() { try { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {}); } catch { /* izin verilmedi */ } }

  // ---------------- Maç akışı ----------------
  private launch(req: Request) {
    const st = req.kind === 'stage' ? campaign[req.index].story : undefined; if (st && !this.S.seen.includes(st)) return this.comic(st, () => { this.S.seen.push(st); this.save.write(); this.begin(req); }); this.begin(req);
  }
  /** Çizgi roman sayfası: üç kare, tek dokunuşla geçilir. */
  private comic(id: string, done: () => void) {
    const p = story[id]; this.modal.className = 'comic'; this.modal.innerHTML = `<div class="page">${p.map((_, i) => `<figure><canvas></canvas><figcaption>${t(`s_${id}_${i}`)}</figcaption></figure>`).join('')}</div><button class="go">${t('cont')}</button>`; this.modal.hidden = false; this.menu.hidden = true;
    this.modal.querySelectorAll('canvas').forEach((c, i) => { const [a, ...ch] = p[i]; drawPanel(c, a, ch); });
    const end = () => { this.sfx.play('click'); this.modal.hidden = true; this.modal.onclick = null; this.onBack = null; done(); }; this.modal.onclick = end; this.onBack = end; $('button', this.modal).focus({ preventScroll: true });
  }
  private begin(req: Request) {
    this.req = req; this.menu.hidden = true; this.modal.hidden = true; this.busy.querySelector('p')!.textContent = req.kind === 'stage' ? arenaName(campaign[req.index].arena) : req.kind === 'brawl' ? arenaName(req.arena) : t('loading'); this.busy.hidden = false;
    // Yükleme yazısı ekrana gelsin diye arena çizimi bir kare sonra başlar.
    requestAnimationFrame(() => setTimeout(() => { const m = createMatch(req, this.S); this.scene.start(m); this.buildHud(); this.music.setDuck(false); this.music.play(m.music); this.busy.hidden = true; }, 30));
  }
  private buildHud() {
    const s = this.scene, m = s.match!, S = this.S, mode = this.req.kind === 'mode', prac = this.req.kind === 'practice', foeName = m.duel && !prac ? t(m.rivals[0].name) : t('theirs'), right = m.duel || m.world.king, many = m.world.teams.length > 2; this.sig = ''; this.hud.hidden = false; this.touch.el.hidden = !(this.touch.active || coarse()); this.hud.classList.toggle('touching', !this.touch.el.hidden);
    this.hud.innerHTML = `<div class="plate">${mode ? `<b id="s1">0</b><span>${t('kills')}</span>` : many ? `${m.world.teams.map((k) => `<span class="tm ${k}">${k === 'blue' ? t('ours') : ''}<b data-t="${k}">0</b></span>`).join('')}<small>/ ${m.world.goal}</small>` : `<span class="b">${t(m.duel ? 'you' : 'ours')}</span><b id="s1">0</b><i></i><b id="s2">0</b><span class="r">${foeName}</span>`}</div>
      <div class="hp me"><i></i></div>${right ? `<div class="hp ${m.world.king ? 'king' : 'foe'}"><i></i><span>${m.world.king ? t('kingN') : ''}</span></div>` : ''}<button class="ic pz" aria-label="${t('pause')}">${I.pause}</button>
      <div class="quick">${S.wardrobe.length > 1 ? `<button class="q" data-q="armor" aria-label="${t('swapArmor')}"><canvas></canvas><kbd>B</kbd></button>` : ''}${boosts.map((b, i) => `<button class="q" data-q="boost" data-i="${i + 1}" aria-label="${t(b.id)}"><canvas></canvas><b></b><kbd>${i + 1}</kbd></button>`).join('')}</div>
      <div class="kit"><div class="slot" id="k1"><canvas></canvas></div><div class="slot" id="k2"><canvas></canvas><b></b></div></div><p class="tip"></p>`;
    $('.pz', this.hud).onclick = () => { this.sfx.play('click'); this.pause(); };
    this.hud.querySelectorAll<HTMLButtonElement>('.q').forEach((q) => { if (q.dataset.i) drawIcon($<HTMLCanvasElement>('canvas', q), 'boost', boosts[+q.dataset.i - 1].id, 34); q.onpointerdown = (e) => { e.preventDefault(); if (s.state !== 'fight') return; if (e.pointerType !== 'mouse') this.touch.active = true; (this.touch.active ? this.touch : this.desktop).press(q.dataset.q as 'armor', q.dataset.i ? +q.dataset.i : 1); }; });
    $('.tip', this.hud).textContent = (prac ? t('practiceTip') : mode ? t(`${(this.req as { id: ModeId }).id}_d`) : t('goalTip', { n: m.world.goal })) + ' · ' + t(coarse() ? 'touchTip' : 'keys');
  }
  /** Göstergeler yalnız değer değişince yenilenir. */
  refresh() {
    const s = this.scene, m = s?.match; if (!m || this.hud.hidden) return; const p = s.player, q = m.world.king ?? m.rivals[0], W = m.world, ammo = p.ammo[p.thrown.id], K = p.role.kits ?? [0, 0, 0];
    const el = this.hud.querySelectorAll<HTMLElement>('.q[data-i]'); boosts.forEach((b, i) => el[i]?.style.setProperty('--p', String(Math.ceil((p.boost[b.id] / b.time) * 100))));
    const sig = [W.score.blue, W.score.red, W.score.gold, W.score.green, Math.round(p.hp), Math.round(q?.hp ?? 0), p.mode, p.armor.id, p.thrown.id, ammo, K.join(), this.touch.el.hidden].join(); if (sig === this.sig) return; this.sig = sig;
    this.hud.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => (b.textContent = String(W.score[b.dataset.t as 'red']))); const s1 = this.hud.querySelector('#s1'); if (s1) s1.textContent = String(W.score.blue); const s2 = this.hud.querySelector('#s2'); if (s2) s2.textContent = String(W.score.red); $('.hp.me i', this.hud).style.transform = `scaleX(${p.hp / p.maxHp})`; const o = this.hud.querySelector<HTMLElement>('.hp.foe i, .hp.king i'); if (o && q) o.style.transform = `scaleX(${q.hp / q.maxHp})`;
    const bow = p.mode === 'bow', now: [Slot, string] = bow ? ['bow', p.bow.id] : ['melee', p.melee.id], other: [Slot, string] = bow ? ['melee', p.melee.id] : ['bow', p.bow.id], off = bow || ammo < 1;
    drawIcon($<HTMLCanvasElement>('#k1 canvas'), ...now, 46); drawIcon($<HTMLCanvasElement>('#k2 canvas'), 'thrown', p.thrown.id, 46); $('#k2 b').textContent = String(ammo); $('#k2').classList.toggle('off', off);
    const ar = this.hud.querySelector<HTMLCanvasElement>('.q[data-q="armor"] canvas'); if (ar) { const w = p.role.wardrobe!; drawIcon(ar, 'armor', w[(w.indexOf(p.armor.id) + 1) % w.length], 34); }
    el.forEach((b, i) => { $('b', b).textContent = String(K[i]); b.classList.toggle('off', K[i] < 1 && p.boost[boosts[i].id] <= 0); });
    const set = (b: 'attack' | 'throw' | 'swap' | 'next', ic: [Slot, string] | null, label: string, px: number) => { const x = this.touch.button(b); if (ic) drawIcon($<HTMLCanvasElement>('canvas', x), ic[0], ic[1], px); $('b', x).textContent = label; };
    set('attack', now, bow ? t('tShoot') : t('tAttack'), 54); set('swap', other, bow ? t('tSwap2') : t('tSwap'), 34); set('throw', ['thrown', p.thrown.id], `${t('tThrow')} ${ammo}`, 36); set('next', null, t('tNext'), 0); $('b', this.touch.button('jump')).textContent = t('tJump');
    this.touch.button('throw').classList.toggle('off', off); this.touch.button('swap').hidden = !!p.role.only; this.touch.button('throw').hidden = this.touch.button('next').hidden = p.role.only === 'bow'; this.touch.button('next').classList.toggle('off', throwns.filter((x) => p.ammo[x.id] > 0).length < 2);
  }
  empty() { const p = this.scene.player; this.toast(p.mode === 'bow' ? t('onlyMelee') : p.ammo[p.thrown.id] < 1 ? t('noAmmo') : t('noBoost')); }
  wave(n: number) { if (n > 1) this.toast(t('wave', { n })); }

  pause() {
    const s = this.scene; if (!s) return; if (s.state === 'fight') { s.enter('pause'); this.music.setDuck(true); this.dialog(t('paused'), '', [['resume', t('resume')], ['quit', t('quit')]], () => this.resume()); } else if (s.state === 'pause') this.resume();
  }
  private resume() { this.modal.hidden = true; this.onBack = null; this.music.setDuck(false); this.scene.enter('fight'); this.touch.el.hidden = !this.hud.classList.contains('touching'); }
  finish(won: boolean, st: Stats) {
    const m = this.scene.match!, S = this.S, r = this.req, W = m.world, me = m.player, pct = st.tries ? Math.min(100, Math.round((st.hits / st.tries) * 100)) : 0, gold = rewardFor(r, won, me.score, st.heads, r.kind === 'stage' && r.round ? S.cleared2 : S.cleared), notes: string[] = []; S.gold += gold; let next = false, ending = false, title = won ? t('won') : t('lost');
    if (r.kind === 'stage' && r.round && won && r.index >= S.cleared2) { S.cleared2 = r.index + 1; if (S.cleared2 >= campaign.length) notes.push(t('cupWon')); }
    if (r.kind === 'stage' && !r.round && won && r.index >= S.cleared) { S.cleared = r.index + 1; const n = S.cleared; if (Object.values(slotItems).some((l) => l.some((x) => x.tier === n))) notes.push(t('newItems')); const q = squad.find((x) => x.from === n); if (q) notes.push(t('newMate', { n: t(q.id) })); ending = n >= campaign.length && !S.seen.includes('end'); if (n >= campaign.length) notes.push(t('cupOpen')); }
    if (r.kind === 'stage' && won && r.index + 1 < campaign.length) next = true;
    if (r.kind === 'mode') { title = t('over'); if (W.score.blue > S.best[r.id]) { S.best[r.id] = W.score.blue; notes.unshift(t('record')); } }
    this.save.write(); this.music.setDuck(true);
    const body = `<p class="score">${r.kind === 'mode' ? `<b>${W.score.blue}</b><small>${t('kills')}</small>` : W.teams.map((k) => `<b class="c-${k}">${W.score[k]}</b>`).join('')}</p><dl><div><dt>${t('hits')}</dt><dd>%${pct}</dd></div><div><dt>${t('heads')}</dt><dd>${st.heads}</dd></div><div><dt>${t('blocks')}</dt><dd>${st.blocks}</dd></div></dl>${gold ? `<p class="earn">${I.gold}${t('earned', { n: gold })}</p>` : ''}${notes.map((n) => `<p class="news">${n}</p>`).join('')}`;
    const show = () => this.dialog(title, body, next ? [['next', t('nextStage')], ['armory', t('armory')], ['again', t('again')]] : [['again', t('again')], ['armory', t('armory')], ['quit', t('menu')]], () => this.leave());
    if (ending) this.comic('end', () => { S.seen.push('end'); this.save.write(); show(); }); else show();
  }
  private leave(to: Screen = 'home') { this.modal.hidden = true; this.hud.hidden = true; this.touch.el.hidden = true; this.who = 0; this.model(); this.music.setDuck(false); this.music.play(7); this.menu.hidden = false; this.screen = 'home'; this.open(to); }
  private dialog(title: string, body: string, acts: [string, string][], back: () => void) {
    this.touch.el.hidden = true; this.modal.className = ''; this.modal.innerHTML = `<div class="box" role="dialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body}<div class="acts">${acts.map(([a, l], i) => `<button data-a="${a}" class="${i ? 'plain' : 'go'}">${l}</button>`).join('')}</div></div>`; this.modal.hidden = false; this.onBack = back;
    const born = performance.now(); // maç bitince basılı kalan tuş ekranı hemen kapatmasın
    this.modal.onclick = (e) => { if (performance.now() - born < 450) return; const a = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset.a; if (!a) return; this.sfx.play('click'); this.onBack = null; if (a === 'resume') this.resume(); else if (a === 'again') this.begin(this.req); else if (a === 'next') { this.hud.hidden = true; this.launch({ kind: 'stage', index: (this.req as { index: number }).index + 1, round: (this.req as { round?: number }).round }); } else this.leave(a === 'armory' ? 'armory' : 'home'); };
    $('button', this.modal).focus({ preventScroll: true });
  }
  private ask(q: string, yes: string, ok: () => void) {
    this.modal.className = ''; this.modal.innerHTML = `<div class="box ask" role="dialog"><p>${q}</p><div class="acts"><button class="go" data-a="1">${yes}</button><button class="plain" data-a="0">${t('cancel')}</button></div></div>`; this.modal.hidden = false; const prev = this.onBack, close = () => { this.modal.hidden = true; this.onBack = prev; }; this.onBack = close;
    this.modal.onclick = (e) => { const a = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset.a; if (!a) return; close(); if (a === '1') ok(); };
  }
  /** Android geri tuşu: maçta duraklatır, menüde bir üste çıkar, ana menüde çıkışı sorar. */
  back(): boolean {
    if (this.scene?.state === 'fight') { this.pause(); return true; }
    if (this.onBack) { const f = this.onBack; f(); return true; }
    const sh = shell(); if (!sh) return false; this.ask(t('exitQ'), t('exit'), () => sh.quit()); return true;
  }
}
