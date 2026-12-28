// Browser: the page's language and direction (core.js): Arabic and Hebrew are laid out from the right.
import React, { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { LocaleProvider } from 'react-native-web/dist/modules/useLocale';
import App from '../App';

export default function Localized() {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = i18n.dir(lang);
  }, [i18n, lang]);
  return (
    <LocaleProvider locale={lang}>
      <App />
    </LocaleProvider>
  );
}
