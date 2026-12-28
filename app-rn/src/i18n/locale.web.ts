// Browser: the language picked in the menu, then the browser language. Each language is a file of its own.
import type { ResourceKey } from 'i18next';
import { forget, remember, remembered } from '@platform/storage.web';

const KEY = 'overdrive_locale'; // shared with the classic web pages
/** Each language in its own words. */
export const LANGUAGES: Record<string, string> = {
  en: 'English',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  'pt-BR': 'Português (Brasil)',
  es: 'Español',
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
  nb: 'Norsk',
  nl: 'Nederlands',
  ja: '日本語',
  ko: '한국어',
  th: 'ไทย',
  vi: 'Tiếng Việt',
  hi: 'हिन्दी',
  tr: 'Türkçe',
  ru: 'Русский',
  ar: 'العربية',
  cs: 'Čeština',
  he: 'עברית',
};
const SUPPORTED = Object.keys(LANGUAGES);

/** Same mapping as the classic pages and the daemon's LocaleManager. */
export function resolveLang(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower === 'iw' || lower.startsWith('iw-')) return 'he';
  const exact = SUPPORTED.find(s => s.toLowerCase() === lower);
  if (exact) return exact;
  if (lower.startsWith('zh-hans') || lower === 'zh-cn' || lower === 'zh')
    return 'zh-CN';
  if (lower.startsWith('zh-hant') || lower === 'zh-tw' || lower === 'zh-hk')
    return 'zh-TW';
  if (lower.startsWith('pt')) return 'pt-BR';
  if (lower.startsWith('no') || lower.startsWith('nn')) return 'nb';
  const bare = lower.split('-')[0];
  return SUPPORTED.find(s => s.toLowerCase().split('-')[0] === bare) ?? null;
}

const firstKnown = (codes: readonly (string | null)[]) => {
  for (const code of codes) {
    const lang = resolveLang(code);
    if (lang) return lang;
  }
  return 'en';
};

export const browserLanguage = () =>
  firstKnown(navigator.languages ?? [navigator.language]);

export const appLocale = () =>
  resolveLang(remembered(KEY)) ?? browserLanguage();

/** null: none picked, so the browser's own. */
export function keepLanguage(lang: string | null) {
  if (lang) remember(KEY, lang);
  else forget(KEY);
}

const FILES: Record<string, () => Promise<{ default: ResourceKey }>> = {
  en: () => import('./locales/en'),
  'zh-CN': () => import('./locales/zh-CN'),
  'zh-TW': () => import('./locales/zh-TW'),
  'pt-BR': () => import('./locales/pt-BR'),
  es: () => import('./locales/es'),
  de: () => import('./locales/de'),
  fr: () => import('./locales/fr'),
  it: () => import('./locales/it'),
  nb: () => import('./locales/nb'),
  nl: () => import('./locales/nl'),
  ja: () => import('./locales/ja'),
  ko: () => import('./locales/ko'),
  th: () => import('./locales/th'),
  vi: () => import('./locales/vi'),
  hi: () => import('./locales/hi'),
  tr: () => import('./locales/tr'),
  ru: () => import('./locales/ru'),
  ar: () => import('./locales/ar'),
  cs: () => import('./locales/cs'),
  he: () => import('./locales/he'),
};

export async function loadLanguage(lang: string): Promise<ResourceKey> {
  return (await FILES[lang]()).default;
}

/** The browser's menu sets the language itself. */
export const onLocaleChange = (_listener: () => void) => () => {};
