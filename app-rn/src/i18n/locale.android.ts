// Car: the app's language setting and the texts bundled in the app.
import { DeviceEventEmitter, NativeModules } from 'react-native';
import type { ResourceKey } from 'i18next';

const native = NativeModules.OverDriveAppearance;

/** Each is only read when asked for. */
const LANGUAGES: Record<string, () => { default: ResourceKey }> = {
  en: () => require('./locales/en'),
  'zh-CN': () => require('./locales/zh-CN'),
  'zh-TW': () => require('./locales/zh-TW'),
  'pt-BR': () => require('./locales/pt-BR'),
  es: () => require('./locales/es'),
  de: () => require('./locales/de'),
  fr: () => require('./locales/fr'),
  it: () => require('./locales/it'),
  nb: () => require('./locales/nb'),
  nl: () => require('./locales/nl'),
  ja: () => require('./locales/ja'),
  ko: () => require('./locales/ko'),
  th: () => require('./locales/th'),
  vi: () => require('./locales/vi'),
  hi: () => require('./locales/hi'),
  tr: () => require('./locales/tr'),
  ru: () => require('./locales/ru'),
  ar: () => require('./locales/ar'),
  cs: () => require('./locales/cs'),
  he: () => require('./locales/he'),
};

/**
 * Hermes has no Intl.PluralRules, and i18next then only tells 1 from the rest. These languages need more than that;
 * plurals.test.js says which.
 */
const PLURALS: Record<string, () => void> = {
  'zh-CN': () => require('@formatjs/intl-pluralrules/locale-data/zh.js'),
  'zh-TW': () => require('@formatjs/intl-pluralrules/locale-data/zh.js'),
  'pt-BR': () => require('@formatjs/intl-pluralrules/locale-data/pt.js'),
  fr: () => require('@formatjs/intl-pluralrules/locale-data/fr.js'),
  ja: () => require('@formatjs/intl-pluralrules/locale-data/ja.js'),
  ko: () => require('@formatjs/intl-pluralrules/locale-data/ko.js'),
  hi: () => require('@formatjs/intl-pluralrules/locale-data/hi.js'),
  ru: () => require('@formatjs/intl-pluralrules/locale-data/ru.js'),
  ar: () => require('@formatjs/intl-pluralrules/locale-data/ar.js'),
  cs: () => require('@formatjs/intl-pluralrules/locale-data/cs.js'),
};

/** One of the languages above (LocaleManager.SUPPORTED). */
export function appLocale(): string {
  return native.locale() as string;
}

/** At once, so the first screen has its texts. */
export function loadLanguage(lang: string): ResourceKey | Promise<ResourceKey> {
  if (PLURALS[lang]) {
    // "force": the check in the normal one is slow on Android.
    require('@formatjs/intl-pluralrules/polyfill-force.js');
    PLURALS[lang]();
  }
  return LANGUAGES[lang]().default;
}

/** Android passed on a new configuration, which may be another language. */
export function onLocaleChange(listener: () => void): () => void {
  const sub = DeviceEventEmitter.addListener('OverDriveConfig', listener);
  return () => sub.remove();
}
