import tr from '../locales/tr.json';
import en from '../locales/en.json';
export type TextKey = keyof typeof tr;
const all = { tr, en } as Record<'tr' | 'en', Record<TextKey, string>>;
let lang: 'tr' | 'en' = 'tr';
export const setLang = (l: 'tr' | 'en') => { lang = l; document.documentElement.lang = l; };
export const getLang = () => lang;
export const t = (k: string, v?: Record<string, string | number>) => { let s = all[lang][k as TextKey] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, String(b)); return s; };
