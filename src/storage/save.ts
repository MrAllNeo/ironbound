import type { Brawl } from '../game/match';
import { arenas, armors, balance, bows, campaign, melees, slotItems, squad, startKit, throwns, type Loadout, type ModeId, type Slot } from '../data';

export interface Settings { quality: 0 | 1 | 2; sfx: number; music: number; arrows: boolean; numbers: boolean; level: 'balanced' | 'classic'; btnSize: number; btnAlpha: number; haptic: boolean; lang: 'tr' | 'en' }
export interface Save {
  v: 2; gold: number; cleared: number; owned: Record<string, number>; stock: Record<string, number>; boosts: number[];
  team: Loadout[];          // 0 = kahraman, sonra yoldaşlar
  wardrobe: string[];       // maçta geçilecek zırhlar
  best: Record<ModeId, number>; seen: string[]; set: Settings;
  forge: Record<string, number>;   // ocakta dövülen parçaların seviyesi (0-5)
  dyes: Record<string, string>;    // zırh -> boya rengi
  cleared2: number;                // Demir Kupa'da geçilen bölüm
  brawl: Brawl;                    // serbest kapışmanın son ayarı
}
/** Boyahane: renk ve fiyat. İlki zırhın kendi rengidir. */
export const DYE_LIST: { id: string; col: string; price: number }[] = [{ id: 'dNone', col: '', price: 0 }, { id: 'dMadder', col: '#9c3a32', price: 90 }, { id: 'dWoad', col: '#3a5f8a', price: 90 }, { id: 'dMoss', col: '#5c7a44', price: 90 }, { id: 'dOchre', col: '#c08f38', price: 140 }, { id: 'dPlum', col: '#6d3d6e', price: 200 }, { id: 'dTeal', col: '#2f7f7c', price: 200 }, { id: 'dBone', col: '#ddd2b6', price: 260 }, { id: 'dSoot', col: '#3a3638', price: 320 }];
/** Serbest kapışma düzenleri: her takımın kişi sayısı. */
export const FORMATS = [[1, 1], [1, 1, 1], [1, 1, 1, 1], [2, 2], [1, 2, 2], [2, 2, 2], [3, 3], [2, 2, 2, 2]];
const KEY = 'ors.save', BAK = 'ors.save.bak', DB = 'ors';
const weak = () => (navigator.hardwareConcurrency || 4) <= 4;
export function freshSave(): Save {
  const team = [startKit.hero, ...squad.map((s) => s.gear)].map((g) => ({ ...g })), owned: Record<string, number> = {};
  for (const g of team) for (const k of ['armor', 'melee', 'bow'] as const) owned[g[k]] = (owned[g[k]] ?? 0) + 1;
  return { v: 2, gold: startKit.gold, cleared: 0, owned, stock: { ...startKit.stock }, boosts: [...startKit.boosts], team, wardrobe: [startKit.hero.armor], best: { paladin: 0, archer: 0, king: 0 }, seen: [], forge: {}, dyes: {}, cleared2: 0, brawl: { arena: 'tourney', sizes: [1, 1, 1], goal: 5, skill: 0.45 }, set: { quality: weak() ? 1 : 2, sfx: 0.8, music: 0.5, arrows: true, numbers: true, level: 'balanced', btnSize: 1, btnAlpha: 0.85, haptic: true, lang: 'tr' } };
}
const num = (x: unknown, a: number, b: number, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d);
/** Bozuk, eski ya da elle değiştirilmiş kaydı güvenli hale getirir; anlaşılmayan alan varsayılana döner. */
export function cleanSave(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object' || (raw as Save).v !== 2) return null;
  const r = raw as Partial<Save>, d = freshSave(), ids = new Set([...armors, ...melees, ...bows].map((x) => x.id)), ok = (k: Slot, v: unknown): v is string => slotItems[k].some((i) => i.id === v);
  d.gold = Math.floor(num(r.gold, 0, 9e8, d.gold)); d.cleared = Math.floor(num(r.cleared, 0, campaign.length, 0));
  if (r.owned) for (const [k, v] of Object.entries(r.owned)) if (ids.has(k)) d.owned[k] = Math.floor(num(v, 0, 99, 0));
  if (r.stock) { d.stock = {}; for (const t of throwns) d.stock[t.id] = Math.floor(num(r.stock[t.id], 0, 999, 0)); }
  if (Array.isArray(r.boosts)) d.boosts = [0, 1, 2].map((i) => Math.floor(num(r.boosts![i], 0, 99, 0)));
  if (Array.isArray(r.team)) d.team = d.team.map((g, i) => { const t = r.team![i]; if (t) for (const k of Object.keys(g) as Slot[]) if (ok(k, t[k])) g[k] = t[k]; return g; });
  for (const g of d.team) for (const k of ['armor', 'melee', 'bow'] as const) d.owned[g[k]] = Math.max(d.owned[g[k]] ?? 0, 1);
  if (Array.isArray(r.wardrobe)) d.wardrobe = r.wardrobe.filter((a) => ok('armor', a) && (d.owned[a] ?? 0) > 0).slice(0, 3);
  if (!d.wardrobe.includes(d.team[0].armor)) d.wardrobe = [d.team[0].armor, ...d.wardrobe].slice(0, 3);
  if (r.best) for (const k of ['paladin', 'archer', 'king'] as const) d.best[k] = Math.floor(num(r.best[k], 0, 1e6, 0));
  if (Array.isArray(r.seen)) d.seen = r.seen.filter((x) => typeof x === 'string').slice(0, 40);
  if (r.forge && typeof r.forge === 'object') for (const [k, v] of Object.entries(r.forge)) if (ids.has(k)) { const n = Math.floor(num(v, 0, balance.forge.max, 0)); if (n) d.forge[k] = n; }
  if (r.dyes && typeof r.dyes === 'object') for (const [k, v] of Object.entries(r.dyes)) if (ok('armor', k) && DYE_LIST.some((x) => x.col === v)) d.dyes[k] = v;
  d.cleared2 = d.cleared >= campaign.length ? Math.floor(num(r.cleared2, 0, campaign.length, 0)) : 0;
  const b = r.brawl as Partial<Brawl> | undefined; if (b && typeof b === 'object') { if (arenas.some((a) => a.id === b.arena)) d.brawl.arena = b.arena!; if (Array.isArray(b.sizes) && FORMATS.some((f) => f.join() === b.sizes!.join())) d.brawl.sizes = [...b.sizes]; d.brawl.goal = Math.floor(num(b.goal, 3, 15, 5)); d.brawl.skill = num(b.skill, 0.1, 0.9, 0.45); }
  const s = r.set as Partial<Settings> | undefined;
  if (s) { const o = d.set; o.quality = num(s.quality, 0, 2, o.quality) as 0; o.sfx = num(s.sfx, 0, 1, o.sfx); o.music = num(s.music, 0, 1, o.music); o.btnSize = num(s.btnSize, 0.7, 1.4, 1); o.btnAlpha = num(s.btnAlpha, 0.25, 1, 0.85); for (const k of ['arrows', 'numbers', 'haptic'] as const) if (typeof s[k] === 'boolean') o[k] = s[k]!; if (s.level === 'classic') o.level = 'classic'; if (s.lang === 'en') o.lang = 'en'; }
  return d;
}
function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((res) => { try { const o = indexedDB.open(DB, 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => res(null); o.onsuccess = () => { try { const q = run(o.result.transaction('kv', mode).objectStore('kv')); q.onsuccess = () => { res(q.result); o.result.close(); }; q.onerror = () => { res(null); o.result.close(); }; } catch { res(null); } }; } catch { res(null); } });
}
const read = (k: string) => { try { return cleanSave(JSON.parse(localStorage.getItem(k) ?? 'null')); } catch { return null; } };

/** Kayıt üç yerde durur: localStorage, onun bir önceki hali ve IndexedDB. Biri bozulursa öbüründen döner. */
export class SaveManager {
  data: Save = freshSave();
  async load() { const l = read(KEY) ?? read(BAK) ?? cleanSave(await idb('readonly', (s) => s.get('save'))); if (l) this.data = l; return this.data; }
  write() {
    const j = JSON.stringify(this.data);
    try { const old = localStorage.getItem(KEY); if (old && old !== j) localStorage.setItem(BAK, old); localStorage.setItem(KEY, j); } catch { /* gizli pencere */ }
    void idb('readwrite', (s) => s.put(JSON.parse(j), 'save'));
  }
  export() { return JSON.stringify(this.data); }
  import(text: string) { try { const d = cleanSave(JSON.parse(text)); if (!d) return false; this.data = d; this.write(); return true; } catch { return false; } }
  reset() { const s = this.data.set; this.data = freshSave(); this.data.set = s; this.write(); }

  // ---------- Dükkân ----------
  /** Başkasının üstünde olmayan kopya sayısı. */
  free(id: string, who: number) { return (this.data.owned[id] ?? 0) - this.data.team.filter((g, i) => i !== who && (g.armor === id || g.melee === id || g.bow === id)).length; }
  spend(n: number) { if (this.data.gold < n) return false; this.data.gold -= n; return true; }
  buy(slot: Slot, id: string): boolean {
    const it = slotItems[slot].find((x) => x.id === id)!; if (it.tier > this.data.cleared || !this.spend(it.price)) return false;
    if (slot === 'thrown') this.data.stock[id] = (this.data.stock[id] ?? 0) + throwns.find((t) => t.id === id)!.pack; else this.data.owned[id] = (this.data.owned[id] ?? 0) + 1;
    this.write(); return true;
  }
  /** Bir sonraki dövme seviyesinin fiyatı; en üstteyse null. */
  forgeCost(slot: Slot, id: string): number | null { const n = this.data.forge[id] ?? 0, F = balance.forge; if (slot === 'thrown' || n >= F.max) return null; return Math.round(Math.max(F.floor * (n + 1), slotItems[slot].find((x) => x.id === id)!.price * F.cost[n]) / 10) * 10; }
  forgeUp(slot: Slot, id: string) { const c = this.forgeCost(slot, id); if (c === null || (this.data.owned[id] ?? 0) < 1 || !this.spend(c)) return false; this.data.forge[id] = (this.data.forge[id] ?? 0) + 1; this.write(); return true; }
  dye(id: string, col: string) { const d = DYE_LIST.find((x) => x.col === col); if (!d || (this.data.dyes[id] ?? '') === col || !this.spend(d.price)) return false; if (col) this.data.dyes[id] = col; else delete this.data.dyes[id]; this.write(); return true; }
  equip(who: number, slot: Slot, id: string): boolean {
    if (slot !== 'thrown' && this.free(id, who) < 1) return false; const g = this.data.team[who], old = g[slot]; g[slot] = id;
    if (who === 0 && slot === 'armor') { const w = this.data.wardrobe; if (!w.includes(id)) { const i = w.indexOf(old); if (i >= 0 && w.length >= 3) w[i] = id; else w.push(id); } this.data.wardrobe = w.slice(0, 3); }
    this.write(); return true;
  }
}
