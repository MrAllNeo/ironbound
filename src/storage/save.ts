import { loadouts, slotItems, type Loadout, type Slot } from '../data';
/** Faz 1'de yalnızca seçimler saklanır; tam kayıt sistemi Faz 4'te. */
export interface Prefs { player: Loadout; rivalArmor: string; rival: 'dummy' | 'sword' | 'archer'; muted: boolean; lang: 'tr' | 'en' }
const KEY = 'ors.v1';
export function loadPrefs(): Prefs {
  const d: Prefs = { player: { ...loadouts.player }, rivalArmor: loadouts.rival.armor, rival: 'sword', muted: false, lang: 'tr' };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>, ok = (k: Slot, v?: string) => slotItems[k].some((i) => i.id === v);
    for (const k of Object.keys(d.player) as Slot[]) if (ok(k, s.player?.[k])) d.player[k] = s.player![k];
    if (ok('armor', s.rivalArmor)) d.rivalArmor = s.rivalArmor!; if (['dummy', 'sword', 'archer'].includes(s.rival!)) d.rival = s.rival!; d.muted = !!s.muted; if (s.lang === 'en') d.lang = 'en';
  } catch { /* Kayıt okunamazsa varsayılanla devam. */ }
  return d;
}
export function savePrefs(p: Prefs) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* Gizli pencerede kayıt kapalı olabilir. */ } }
