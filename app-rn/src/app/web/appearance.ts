// Browser: picking a look or a language. Both apply at once; the car keeps a copy for its next address.
import {
  getWebAppearance,
  saveWebAppearance,
  type WebAppearance,
} from '@api/endpoints/webAppearance.web';
import { setLanguage } from '@i18n';
import { browserLanguage, keepLanguage, resolveLang } from '@i18n/locale.web';
import type { ThemeChoice } from '@platform/appearanceTypes';
import { isThemeChoice, setThemeChoice } from '@theme/scheme.web';
import { followUiMode } from '@hooks/uiMode';

/** Picked on this page: a late answer from the car must not undo it. */
const picked = { theme: false, locale: false };

const save = (change: Partial<WebAppearance>) =>
  saveWebAppearance(change).catch(() => undefined);

export function pickTheme(theme: ThemeChoice) {
  picked.theme = true;
  setThemeChoice(theme);
  save({ theme });
}

/** null: the browser's own language. */
export function pickLanguage(lang: string | null) {
  picked.locale = true;
  keepLanguage(lang);
  save({ locale: lang ?? 'auto' });
  return setLanguage(lang ?? browserLanguage());
}

/** Takes over what was last picked in any browser. */
export async function followCar() {
  const car = await getWebAppearance().catch(() => null);
  if (!car) return;
  const { theme, locale } = car;
  followUiMode(car);
  if (!picked.theme && isThemeChoice(theme)) setThemeChoice(theme);
  const lang = locale === 'auto' ? null : resolveLang(locale);
  if (picked.locale || !lang) return;
  keepLanguage(lang);
  setLanguage(lang);
}
