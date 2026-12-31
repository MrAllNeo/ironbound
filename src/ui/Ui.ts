import { arenaOf, arenas, armorOf, balance, bowOf, campaign, meleeOf, modes, slotItems, squad, story, type Foe, type ModeId, type Slot } from '../data';
import type { BattleScene, Stats } from '../render/BattleScene';
import type { TouchInput } from '../input/TouchInput';
import type { Sfx } from '../audio/Sfx';
import type { Music } from '../audio/Music';
import { DYE_LIST, FORMATS, type SaveManager } from '../storage/save';
import { createMatch, foesOf, goalOf, rewardFor, type Request } from '../game/match';
import { drawIcon, drawPanel } from '../render/art/portrait';
import { mix } from '../render/art/Pen';
import { setLang, t } from './i18n';

type Screen = 'home' | 'map' | 'armory' | 'forge' | 'modes' | 'brawl' | 'settings' | 'help';
const SLOTS: Slot[] = ['armor', 'melee', 'bow'], MODES: ModeId[] = ['paladin', 'archer', 'king'];
const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
const coarse = () => matchMedia('(pointer: coarse)').matches;
const arenaName = (id: string) => t(id === 'tourney' ? 'tourneyA' : id);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const I = { gold: '<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M8 10h8l-1.5 3H13v2l2 2H9l2-2v-2H9.5z"/></svg>', back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', lock: '<svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>', check: '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>' };
/** Takımların kalabalığı: "1v2", herkes herkese karşıysa "1v1v1". */
const sides = (mine: number, foes: Foe[]) => { const n = new Map<string, number>(); for (const f of foes) n.set(f.team ?? 'red', (n.get(f.team ?? 'red') ?? 0) + 1); return [mine, ...n.values()].join('v'); };
/** Gece ve mağara arenalarının rengi, üstündeki yazı okunacak kadar açılır. */
const soft = (c: string) => mix(c, '#f2e6c6', 0.48);
/** Android kabuğunun köprüsü; tarayıcıda yoktur. */
interface Shell { saveFile(name: string, text: string): void; quit(): void }
const shell = () => (window as unknown as { OrsApp?: Shell }).OrsApp;
const framed = window.self !== window.top;

export class Ui {
  private menu = $('#menu'); private hud = $('#hud'); private modal = $('#modal'); private busy = $('#load'); private toastEl = $('#toast'); private scene!: BattleScene; private sig = ''; private screen: Screen = 'home';
  private tab: Slot = 'armor'; private lookT = 0; private pick = ''; private node = 0; private round = 0; private req: Request = { kind: 'practice' }; private toastT = 0; private onBack: (() => void) | null = null;
  constructor(private save: SaveManager, private sfx: Sfx, private music: Music, private touch: TouchInput) {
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
    const was = this.screen; this.screen = s; if (s === 'armory' && was !== 'armory') { if (was !== 'forge') this.tab = 'armor'; this.pick = this.S.gear[this.tab]; this.scene.warm(); } if (s === 'map') { if (was !== 'map') this.round = this.S.cleared >= campaign.length ? 1 : 0; this.node = was === 'map' ? this.node : Math.min(this.done, campaign.length - 1); }
    if (s === 'forge' ? was !== 'forge' : s === 'armory' ? was !== 'armory' : ['armory', 'forge'].includes(was)) this.model(); const head = s === 'home' ? '' : `<button class="ic back" data-act="back" aria-label="${t('back')}">${I.back}</button><h2>${t({ map: 'stages', armory: 'armory', modes: 'freeModes', settings: 'settings', help: 'help', brawl: 'brawl', forge: 'forgeT' }[s as 'map'])}</h2>`;
    const scroll = this.menu.querySelector('.scroll')?.scrollTop ?? 0;
    this.menu.className = s === 'armory' || s === 'forge' ? `${s} shopping` : s; this.menu.innerHTML = `<header>${s === 'home' ? `<div><h1>${t('title')}</h1><p>${t('sub')}</p></div>` : head}${s === 'armory' ? `<button class="plain anvilgo" data-go="forge">${t('forgeT')}</button>` : ''}<span class="gold">${I.gold}<b>${this.S.gold}</b></span></header>${this[s]()}`;
    if (was === s) { const el = this.menu.querySelector('.scroll'); if (el) el.scrollTop = scroll; }
    this.menu.querySelectorAll<HTMLCanvasElement>('canvas[data-ic]').forEach((c) => { const [k, id] = c.dataset.ic!.split(':'); drawIcon(c, k as Slot, id, +(c.dataset.px ?? 40)); });
    this.onBack = s === 'home' ? null : () => this.open(s === 'brawl' ? 'modes' : s === 'forge' ? 'armory' : 'home'); if (keep) this.menu.querySelector<HTMLElement>(keep)?.focus({ preventScroll: true });
    if (was !== s || s === 'armory') this.menu.querySelector('.now, .worn')?.scrollIntoView({ block: 'center' });
  }
  /** Seçili turda geçilen bölüm sayısı. */
  private get done() { return this.round ? this.S.cleared2 : this.S.cleared; }
  private home() {
    const two = this.S.cleared >= campaign.length, n = two ? this.S.cleared2 : this.S.cleared, done = n >= campaign.length, st = campaign[Math.min(n, campaign.length - 1)];
    return `<nav class="main"><button class="go big" data-act="continue"><strong>${t(done ? 'playDone' : two ? 'cup2' : n ? 'play' : 'playNew')}</strong><small>${done ? '' : `${this.nodeName(n)} · ${arenaName(st.arena)} · ${sides(1, foesOf(Math.min(n, campaign.length - 1), !!this.S.mate)).replace(/^1/, this.S.mate && !st.boss ? '2' : '1')}`}</small></button>
      ${[['map', 'stages'], ['armory', 'armory'], ['modes', 'freeModes'], ['settings', 'settings'], ['help', 'help']].map(([s, k]) => `<button class="plain" data-go="${s}">${t(k)}</button>`).join('')}${document.fullscreenEnabled && !shell() ? `<button class="plain" data-act="full">${t('full')}</button>` : `<button class="plain" data-act="practice">${t('practice')}</button>`}</nav>`;
  }
  private nodeName(i: number) { const boss = campaign[i]?.boss; return boss ? t('bossN') : t('stageN', { n: campaign.slice(0, i + 1).filter((s) => !s.boss).length }); }
  private map() {
    const S = this.S, D = this.done, i = this.node, st = campaign[i], mate = !!S.mate && !st.boss, foes = foesOf(i, mate), open = i <= D, pay = Math.round(st.reward * (this.round ? balance.forge.round2.reward : 1) * (i >= D ? 1 : balance.economy.replayShare));
    const cups = S.cleared >= campaign.length ? `<div class="seg cups" role="group">${[0, 1].map((k) => `<button data-round="${k}" aria-pressed="${k === this.round}">${t(k ? 'cup2' : 'cup1')}</button>`).join('')}</div>` : '';
    return `${cups}<div class="split"><ol class="nodes scroll">${campaign.map((s, k) => { const sky = arenaOf(s.arena).theme.sky; return `<li><button data-node="${k}" aria-pressed="${k === i}" class="${s.boss ? 'boss ' : ''}${k < D ? 'done' : k === D ? 'now' : 'shut'}" style="--a:${soft(sky[0])};--b:${soft(sky[2])}"><b>${s.boss ? '★' : campaign.slice(0, k + 1).filter((q) => !q.boss).length}</b><small>${arenaName(s.arena)}</small>${k < D ? I.check : k > D ? I.lock : ''}</button></li>`; }).join('')}</ol>
      <section class="sheet info"><h3>${st.boss ? t(st.foes[0].name!) : this.nodeName(i)}<span class="pay">${I.gold}<b>${pay}</b></span></h3><div class="body scroll"><p>${arenaName(st.arena)} · ${sides(mate ? 2 : 1, foes)} · ${t('goalN', { n: goalOf(i, mate) })}</p>${foes.some((f) => f.team) ? `<p class="extra">${t('ffa_d')}</p>` : ''}<div class="foes">${foes.map((f) => `<span><canvas data-ic="armor:${f.gear.armor}"></canvas><canvas data-ic="${f.style === 'archer' ? 'bow:' + f.gear.bow : 'melee:' + f.gear.melee}"></canvas></span>`).join('')}</div>
      ${st.boss ? '' : this.mates()}</div><button class="go" data-act="stage" ${open ? '' : 'disabled'}>${open ? t('start') : t('locked')}</button></section></div>`;
  }
  /** Yanına bir yoldaş almak isteğe bağlı: yalnız ya da katılanlardan biri. */
  private mates() { const l = squad.filter((q) => q.from <= this.S.cleared); return l.length ? `<p class="lab">${t('mate')}</p><div class="seg wrap mate" role="group" aria-label="${t('mate')}">${['', ...l.map((q) => q.id)].map((id) => `<button data-mate="${id}" aria-pressed="${id === this.S.mate}">${t(id || 'alone')}</button>`).join('')}</div>` : ''; }
  private modes() { return `<div class="cards">${MODES.map((m) => `<section class="sheet"><h3>${t(m === 'king' ? 'king_m' : m)}</h3><p>${t(m + '_d')}</p><p class="best">${arenaName(modes[m].arena)} · ${t('best', { n: this.S.best[m] })}</p><div class="two"><button class="go" data-mode="${m}">${t('start')}</button><button class="plain" data-share="${m}" ${this.S.best[m] ? '' : 'disabled'}>${t('share')}</button></div></section>`).join('')}<section class="sheet"><h3>${t('brawl')}</h3><p>${t('brawl_d')}</p><p class="best">${arenaName(this.S.brawl.arena)} · ${['1', ...this.S.brawl.teams].join('v')}</p><div class="two"><button class="go" data-go="brawl">${t('setup')}</button></div></section></div>`; }
  /** Serbest kapışma ayarı: arena, takım düzeni, hedef ve zorluk. */
  private brawl() {
    const B = this.S.brawl, seg = (k: string, opts: [string, string][], cur: string) => `<div class="seg wrap" role="group" aria-label="${t(k)}">${opts.map(([v, l]) => `<button data-br="${k}:${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
    return `<div class="split"><ol class="nodes scroll">${arenas.map((a) => `<li><button data-br="arena:${a.id}" aria-pressed="${a.id === B.arena}" class="done" style="--a:${soft(a.theme.sky[0])};--b:${soft(a.theme.sky[2])}"><small>${arenaName(a.id)}</small></button></li>`).join('')}</ol>
      <section class="sheet info"><div class="body scroll"><h3>${t('teamsN')}</h3>${seg('teams', FORMATS.map((f) => [f.join('v'), [this.S.mate ? 2 : 1, ...f].join('v')]), B.teams.join('v'))}<h3>${t('goalW')}</h3>${seg('goal', [['3', '3'], ['5', '5'], ['8', '8'], ['12', '12']], String(B.goal))}<h3>${t('foeSkill')}</h3>${seg('skill', [['0.2', t('easy')], ['0.45', t('mid')], ['0.75', t('hard')]], String(B.skill))}${this.mates()}</div><button class="go" data-act="brawl">${t('start')}</button></section></div>`;
  }
  private help() { return `<section class="sheet wide scroll"><ul class="tips">${[1, 2, 3, 4, 5, 6].map((i) => `<li>${t('help' + i)}</li>`).join('')}</ul><p class="keys">${t(coarse() ? 'touchTip' : 'keys')}</p><button class="plain" data-act="practice">${t('practice')}</button></section>`; }

  /** Menüde duran karakter hep Alaz'dır, üstünde seçili parçalar olur. */
  private model() { this.scene.showMenu({ ...this.S.gear }, 'hero', this.S.dyes); }
  private facts(tab: Slot, id: string): [string, string, number][] {
    const up = 1 + (this.S.forge[id] ?? 0) * balance.forge.perLevel, k = (n: number) => Math.round(n * up);
    if (tab === 'armor') { const a = armorOf(id); return [[t('defense'), String(k(a.defense)), k(a.defense)], [t('speed'), t(a.speed), balance.speed[a.speed]], [t('block'), `%${Math.round(a.shield.block * 100)}`, a.shield.block]]; }
    if (tab === 'melee') { const m = meleeOf(id); return [[t('damage'), String(k(m.damage)), k(m.damage)], [t('hit'), `%${m.hit}`, m.hit], [t('reach'), String(m.length), m.length], [t('rate'), `${m.time.toFixed(2)} ${t('sec')}`, -m.time]]; }
    const b = bowOf(id); return [[t('damage'), String(k(b.damage)), k(b.damage)], [t('hit'), `%${b.hit}`, b.hit], [t('draw'), `${b.draw.toFixed(2)} ${t('sec')}`, -b.draw]];
  }
  private armory() {
    const S = this.S, tab = this.tab;
    return `<section class="sheet shop"><div class="tabs">${SLOTS.map((k) => `<button data-tab="${k}" aria-pressed="${k === tab}">${t(k)}</button>`).join('')}</div>
      <div class="grid scroll">${slotItems[tab].map((x) => { const lock = x.tier > S.cleared, own = this.save.has(x.id), n = S.forge[x.id]; return `<button data-pick="${x.id}" aria-pressed="${x.id === this.pick}" aria-label="${t(x.id)}" class="${lock && !own ? 'shut' : ''} ${S.gear[tab] === x.id ? 'worn' : ''}"><canvas data-ic="${tab}:${x.id}" data-px="62"></canvas><small>${own ? (n ? `+${n}` : I.check) : lock ? I.lock : x.price}</small></button>`; }).join('')}</div>
      <div class="detail">${this.detail()}</div></section>`;
  }
  /** Tıklanan parçanın bilgisi ve altındaki tek büyük düğme: seç, satın al ya da zaten seçili. */
  private detail() {
    const S = this.S, tab = this.tab, id = this.pick, it = slotItems[tab].find((x) => x.id === id)!, own = this.save.has(id), worn = S.gear[tab] === id, base = this.facts(tab, S.gear[tab]), lvl = S.forge[id] ?? 0;
    const facts = this.facts(tab, id).map(([k, v, n], i) => { const d = n - base[i][2]; return `<span>${k} <b class="${worn || Math.abs(d) < 1e-6 ? '' : d > 0 ? 'up' : 'dn'}">${v}</b></span>`; }).join('');
    const act = worn ? `<button class="go chosen" disabled>${I.check}${t('chosen')}</button>` : own ? `<button class="go" data-act="choose">${t('choose')}</button>` : it.tier > S.cleared ? `<button class="go" disabled>${I.lock}${t('needStage', { n: campaign.slice(0, it.tier).filter((s) => !s.boss).length })}</button>` : `<button class="go" data-act="buy" ${S.gold < it.price ? 'disabled' : ''}>${t('buy')} ${I.gold}${it.price}</button>`;
    return `<div class="what"><strong>${t(id)}${lvl ? ` <em>+${lvl}</em>` : ''}</strong><span>${facts}</span></div>${act}`;
  }
  /** Parçaya dokununca ekran baştan kurulmaz: yalnız işaret, alt bölüm ve karakter değişir. */
  private touchUp() {
    this.menu.querySelectorAll<HTMLElement>('[data-pick]').forEach((b) => { const x = b.dataset.pick!, own = this.save.has(x); b.setAttribute('aria-pressed', String(x === this.pick)); b.classList.toggle('worn', this.S.gear[this.tab] === x); if (own && b.classList.contains('shut')) b.classList.remove('shut'); const s = $('small', b); if (own && !s.querySelector('svg') && !s.textContent!.startsWith('+')) s.innerHTML = I.check; });
    $('.detail', this.menu).innerHTML = this.detail(); $('.gold b', this.menu).textContent = String(this.S.gold); this.try_();
  }
  /** Ocak: yalnız üstünde duran üç parça güçlendirilir, zırh burada boyanır. */
  private forge() {
    const S = this.S, main = (k: Slot, id: string) => this.facts(k, id)[0];
    return `<section class="sheet shop"><div class="scroll anvil">${SLOTS.map((k) => { const id = S.gear[k], n = S.forge[id] ?? 0, c = this.save.forgeCost(k, id), [l, v] = main(k, id); return `<div class="brow"><canvas data-ic="${k}:${id}" data-px="50"></canvas><div class="what"><strong>${t(id)}${n ? ` <em>+${n}</em>` : ''}</strong><span>${l} <b>${v}</b></span></div>${c === null ? `<span class="tag">${t('maxed')}</span>` : `<button class="go" data-forge="${k}" ${S.gold < c ? 'disabled' : ''}>${t('forge')} ${I.gold}${c}</button>`}</div>`; }).join('')}
      <h3>${t('dye')}</h3><div class="dyes" role="group" aria-label="${t('dye')}">${DYE_LIST.map((d) => `<button data-dye="${d.col}" aria-pressed="${(S.dyes[S.gear.armor] ?? '') === d.col}" aria-label="${t(d.id)}${d.price ? ' ' + d.price : ''}" style="--c:${d.col || armorOf(S.gear.armor).look.main}" ${S.gold < d.price && (S.dyes[S.gear.armor] ?? '') !== d.col ? 'disabled' : ''}><small>${d.price || ''}</small></button>`).join('')}</div></div></section>`;
  }
  private settings() {
    const s = this.S.set, seg = (k: string, opts: [string | number, string][], cur: string | number) => `<div class="seg" role="group" aria-label="${t(k)}">${opts.map(([v, l]) => `<button data-set="${k}:${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`, row = (k: string, c: string, d = '') => `<div class="set"><label>${t(k)}${d ? `<small>${d}</small>` : ''}</label>${c}</div>`;
    const range = (k: string, l: string, min: number, max: number, v: number) => row(l, `<input type="range" id="r-${k}" data-range="${k}" min="${min}" max="${max}" step="0.05" value="${v}" aria-label="${t(l)}">`), flip = (k: 'arrows' | 'numbers' | 'haptic', l: string) => row(l, `<button class="switch" role="switch" data-flip="${k}" aria-checked="${s[k]}" aria-label="${t(l)}"><i></i></button>`);
    return `<section class="sheet wide scroll sets">${row('quality', seg('quality', [[0, t('low')], [1, t('mid')], [2, t('high')]], s.quality))}${row('level', seg('level', [['balanced', t('balanced')], ['classic', t('classic')]], s.level), t('level_d'))}${range('sfx', 'sfx', 0, 1, s.sfx)}${range('music', 'music', 0, 1, s.music)}${flip('arrows', 'arrowsOpt')}${flip('numbers', 'numbersOpt')}${flip('haptic', 'haptic')}${range('btnSize', 'btnSize', 0.7, 1.4, s.btnSize)}${range('btnAlpha', 'btnAlpha', 0.25, 1, s.btnAlpha)}${row('language', seg('lang', [['tr', 'Türkçe'], ['en', 'English']], s.lang))}
      <h3>${t('backup')}</h3><p>${t('backup_d')}</p><div class="two"><button class="plain" data-act="copy">${t('copySave')}</button>${framed ? '' : `<button class="plain" data-act="file">${t('fileSave')}</button>`}<label class="plain file">${t('fileLoad')}<input type="file" id="load-file" accept=".json,application/json,text/plain"></label></div><textarea id="paste" rows="2" placeholder="${t('pasteHere')}" spellcheck="false"></textarea><div class="two"><button class="plain" data-act="paste">${t('paste')}</button><button class="plain danger" data-act="reset">${t('reset')}</button></div></section>`;
  }

  private click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return; this.wake(); const d = b.dataset, S = this.S; if (d.act !== 'buy' && d.act !== 'choose' && !d.forge) this.sfx.play('click');
    if (d.go) return this.open(d.go as Screen);
    if (d.node) { this.node = +d.node; return this.open('map', `[data-node="${d.node}"]`); }
    if (d.round) { this.round = +d.round; this.node = Math.min(this.done, campaign.length - 1); return this.open('map', `[data-round="${d.round}"]`); }
    if (d.br) { const [k, v] = d.br.split(':'), B = S.brawl; if (k === 'arena') B.arena = v; else if (k === 'teams') B.teams = v.split('v').map(Number); else if (k === 'goal') B.goal = +v; else B.skill = +v; this.save.write(); return this.open('brawl', `[data-br="${d.br}"]`); }
    if (d.dye !== undefined) { if (this.save.dye(S.gear.armor, d.dye)) this.sfx.play('swap'); this.model(); return this.open('forge', `[data-dye="${d.dye}"]`); }
    if (d.forge) { const k = d.forge as Slot; if (this.save.forgeUp(k, S.gear[k])) this.sfx.play('clang'); return this.open('forge', `[data-forge="${k}"]`); }
    if (d.mate !== undefined) { S.mate = d.mate; this.save.write(); return this.open(this.screen, `[data-mate="${d.mate}"]`); }
    if (d.mode) return this.launch({ kind: 'mode', id: d.mode as ModeId });
    if (d.share) { const m = d.share as ModeId; return this.copy(t('shareText', { m: t(m === 'king' ? 'king_m' : m), n: S.best[m] })); }
    if (d.tab) { this.tab = d.tab as Slot; this.pick = S.gear[this.tab]; this.try_(); return this.open('armory', `[data-tab="${d.tab}"]`); }
    if (d.pick) { this.pick = d.pick; return this.touchUp(); }
    if (d.flip) { const k = d.flip as 'arrows'; S.set[k] = !S.set[k]; this.save.write(); return this.open('settings', `[data-flip="${k}"]`); }
    if (d.set) { const [k, v] = d.set.split(':'); if (k === 'quality') { S.set.quality = +v as 0; this.model(); } else if (k === 'level') S.set.level = v as 'classic'; else { S.set.lang = v as 'tr'; setLang(S.set.lang); } this.save.write(); return this.open('settings', `[data-set="${d.set}"]`); }
    switch (d.act) {
      case 'continue': { const two = S.cleared >= campaign.length, n = two ? S.cleared2 : S.cleared; return this.launch({ kind: 'stage', index: n >= campaign.length ? 0 : n, round: two ? 1 : 0 }); }
      case 'stage': return this.launch({ kind: 'stage', index: this.node, round: this.round }); case 'brawl': return this.launch({ kind: 'brawl', ...S.brawl, teams: [...S.brawl.teams] });
      case 'back': return this.onBack?.(); case 'practice': return this.launch({ kind: 'practice' }); case 'full': return this.full();
      case 'buy': if (this.save.buy(this.tab, this.pick)) { this.sfx.play('coin'); this.toast(t('picked', { n: t(this.pick) })); } return this.touchUp();
      case 'choose': if (this.save.choose(this.tab, this.pick)) { this.sfx.play('armor'); this.toast(t('picked', { n: t(this.pick) })); } return this.touchUp();
      case 'copy': return this.copy(this.save.export()); case 'file': return this.toFile(); case 'paste': return this.offerLoad($<HTMLTextAreaElement>('#paste').value);
      case 'reset': return this.ask(t('resetSure'), t('yesErase'), () => { this.save.reset(); this.model(); this.open('home'); });
    }
  }
  private input(e: Event) {
    const el = e.target as HTMLInputElement; if (el.id === 'load-file' && el.files?.[0]) { void el.files[0].text().then((x) => this.offerLoad(x)); el.value = ''; return; }
    const k = el.dataset.range as 'sfx' | 'music' | 'btnSize' | 'btnAlpha' | undefined; if (!k) return; this.S.set[k] = +el.value; this.applySettings(); if (k === 'sfx') this.sfx.play('swing'); if (k === 'music') this.wake(); this.save.write();
  }
  /** Seçilen parçayı satın almadan sahnedeki karaktere giydirir. Hızlı gezinince yalnız sonuncusu giyilir. */
  private try_() { clearTimeout(this.lookT); this.lookT = window.setTimeout(() => { if (this.screen !== 'armory') return; this.scene.preview({ ...this.S.gear, [this.tab]: this.pick }, this.tab); this.scene.pose(this.tab); }, 40); }
  private copy(s: string) { const old = () => { const a = document.createElement('textarea'); a.value = s; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; }; void (navigator.clipboard ? navigator.clipboard.writeText(s).then(() => true, old) : Promise.resolve(old())).then((ok) => { if (ok) this.toast(t('copied')); }); }
  private toFile() { const s = this.save.export(), sh = shell(); if (sh) return sh.saveFile('ors-kayit.json', s); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'application/json' })); a.download = 'ors-kayit.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  private offerLoad(x: string) { this.ask(t('loadSure'), t('yesLoad'), () => { if (this.save.import(x.trim())) { setLang(this.S.set.lang); this.applySettings(); this.model(); this.open('home'); this.toast(t('loaded')); } else this.toast(t('badSave')); }); }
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
    const s = this.scene, m = s.match!, mode = this.req.kind === 'mode', prac = this.req.kind === 'practice', foeName = m.duel && !prac ? t(m.rivals[0].name) : t('theirs'), right = m.duel || m.world.king, many = m.world.teams.length > 2; this.sig = ''; this.hud.hidden = false; this.touch.el.hidden = !(this.touch.active || coarse()); this.hud.classList.toggle('touching', !this.touch.el.hidden);
    this.hud.innerHTML = `<div class="plate">${mode ? `<b id="s1">0</b><span>${t('kills')}</span>` : many ? `${m.world.teams.map((k) => `<span class="tm ${k}">${k === 'blue' ? t('ours') : ''}<b data-t="${k}">0</b></span>`).join('')}<small>/ ${m.world.goal}</small>` : `<span class="b">${t(m.duel ? 'you' : 'ours')}</span><b id="s1">0</b><i></i><b id="s2">0</b><span class="r">${foeName}</span>`}</div>
      <div class="hp me"><i></i></div>${right ? `<div class="hp ${m.world.king ? 'king' : 'foe'}"><i></i><span>${m.world.king ? t('kingN') : ''}</span></div>` : ''}<button class="ic pz" aria-label="${t('pause')}">${I.pause}</button>
      <div class="kit"><div class="slot on" id="k1"><canvas></canvas></div><div class="slot" id="k2"><canvas></canvas><kbd>E</kbd></div></div><p class="tip"></p>`;
    $('.pz', this.hud).onclick = () => { this.sfx.play('click'); this.pause(); };
    $('.tip', this.hud).textContent = (prac ? t('practiceTip') : mode ? t(`${(this.req as { id: ModeId }).id}_d`) : t('goalTip', { n: m.world.goal })) + ' · ' + t(coarse() ? 'touchTip' : 'keys');
  }
  /** Göstergeler yalnız değer değişince yenilenir. */
  refresh() {
    const s = this.scene, m = s?.match; if (!m || this.hud.hidden) return; const p = s.player, q = m.world.king ?? m.rivals[0], W = m.world;
    const sig = [W.score.blue, W.score.red, W.score.gold, W.score.green, Math.round(p.hp), Math.round(q?.hp ?? 0), p.mode, this.touch.el.hidden].join(); if (sig === this.sig) return; this.sig = sig;
    this.hud.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => (b.textContent = String(W.score[b.dataset.t as 'red']))); const s1 = this.hud.querySelector('#s1'); if (s1) s1.textContent = String(W.score.blue); const s2 = this.hud.querySelector('#s2'); if (s2) s2.textContent = String(W.score.red); $('.hp.me i', this.hud).style.transform = `scaleX(${p.hp / p.maxHp})`; const o = this.hud.querySelector<HTMLElement>('.hp.foe i, .hp.king i'); if (o && q) o.style.transform = `scaleX(${q.hp / q.maxHp})`;
    const bow = p.mode === 'bow', now: [Slot, string] = bow ? ['bow', p.bow.id] : ['melee', p.melee.id], other: [Slot, string] = bow ? ['melee', p.melee.id] : ['bow', p.bow.id];
    drawIcon($<HTMLCanvasElement>('#k1 canvas'), ...now, 46); drawIcon($<HTMLCanvasElement>('#k2 canvas'), ...other, 46); $('#k2').hidden = !!p.role.only;
    const set = (b: 'attack' | 'swap', ic: [Slot, string], label: string, px: number) => { const x = this.touch.button(b); drawIcon($<HTMLCanvasElement>('canvas', x), ic[0], ic[1], px); $('b', x).textContent = label; };
    set('attack', now, bow ? t('tShoot') : t('tAttack'), 54); set('swap', other, bow ? t('tSwap2') : t('tSwap'), 40); $('b', this.touch.button('jump')).textContent = t('tJump'); this.touch.button('swap').hidden = !!p.role.only;
  }
  empty() { this.toast(t('oneWeapon')); }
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
  private leave(to: Screen = 'home') { this.modal.hidden = true; this.hud.hidden = true; this.touch.el.hidden = true; this.model(); this.music.setDuck(false); this.music.play(7); this.menu.hidden = false; this.screen = 'home'; this.open(to); }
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
