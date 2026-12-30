// The car's engine has no Intl.PluralRules and no Intl.Locale: every plural must still read as in a browser.
import i18next, { type ResourceKey } from 'i18next';
import { loadLanguage } from './locale.android';

const LANGUAGES =
  'en zh-CN zh-TW pt-BR es de fr it nb nl ja ko th vi hi tr ru ar cs he';
const COUNTS = [...Array(131).keys(), 200, 1000, 1001, 1002, 1000000];
const { PluralRules, Locale } = Intl;

const set = (name: string, value: unknown) =>
  Object.defineProperty(Intl, name, {
    value,
    configurable: true,
    writable: true,
  });

const pluralKeys = (texts: object, path = ''): string[] =>
  Object.entries(texts).flatMap(([key, text]) => {
    if (typeof text === 'object') return pluralKeys(text, `${path}${key}.`);
    const name = key.replace(/_other$/, '');
    return name !== key && `${name}_one` in texts ? [path + name] : [];
  });

async function read(lang: string, en: ResourceKey, own: ResourceKey) {
  const i18n = i18next.createInstance();
  await i18n.init({
    lng: lang,
    fallbackLng: 'en',
    load: 'currentOnly',
    resources: {
      en: { translation: en },
      [lang]: { translation: own },
    },
    interpolation: { prefix: '{', suffix: '}', escapeValue: false },
  });
  return pluralKeys(en as object).flatMap(key =>
    COUNTS.map(count => `${key} ${count}: ${i18n.t(key, { count })}`),
  );
}

afterEach(() => {
  set('PluralRules', PluralRules);
  set('Locale', Locale);
});

test.each(LANGUAGES.split(' '))('plurals in %s', async lang => {
  const en = loadLanguage('en');
  const own = loadLanguage(lang);
  set('PluralRules', PluralRules);
  const browser = await read(lang, en, own);
  expect(browser.length).toBeGreaterThan(30 * COUNTS.length);

  jest.resetModules();
  Reflect.deleteProperty(Intl, 'PluralRules');
  Reflect.deleteProperty(Intl, 'Locale');
  loadLanguage(lang);
  expect(Intl.PluralRules).not.toBe(PluralRules);
  expect(await read(lang, en, own)).toEqual(browser);
});
