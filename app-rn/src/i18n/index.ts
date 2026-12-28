// Shared: i18next with the texts of locales/<language>/<feature>.json. Only English (for what a language lacks) and
// the language in use are loaded; another one when it is picked.
import i18next, { type BackendModule } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { appLocale, loadLanguage, onLocaleChange } from './locale';

const files: BackendModule = {
  type: 'backend',
  init() {},
  read(lang, _namespace, done) {
    const texts = loadLanguage(lang);
    if (!(texts instanceof Promise)) return done(null, texts);
    texts.then(
      t => done(null, t),
      e => done(e, null),
    );
  },
};

/**
 * Resolves once the texts are in (the browser downloads them). On the car they are in when this module is, before any
 * page builds its labels.
 */
export const i18nReady = i18next
  .use(files)
  .use(initReactI18next)
  .init({
    lng: appLocale(),
    fallbackLng: 'en',
    load: 'currentOnly',
    initAsync: false,
    // "{name}", not "{{name}}"; a missing value stays as written.
    interpolation: { prefix: '{', suffix: '}', escapeValue: false },
    react: { useSuspense: false },
  });

export async function setLanguage(next: string): Promise<void> {
  // i18next doesn't ask again for a language whose download failed.
  if (!i18next.hasResourceBundle(next, 'translation'))
    await i18next.reloadResources(next);
  await i18next.changeLanguage(next);
}

function syncLanguage(): void {
  const current = appLocale();
  if (current !== i18next.language) setLanguage(current);
}

/** Follows the language Android shows the app in, now and while it runs. */
export function followLanguage(): () => void {
  syncLanguage();
  return onLocaleChange(syncLanguage);
}

export default i18next;
