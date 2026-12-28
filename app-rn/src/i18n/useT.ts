// Shared: tr(), the web strings in the app's language. A new language redraws the whole app (App.tsx).
// Named tr because t is the theme tokens across the app.
import i18next from './index';

export const tr = i18next.t.bind(i18next);
