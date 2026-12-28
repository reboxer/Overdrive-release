// Shared: numbers and amounts in the app's language (core.js BYD.units.num and money).
import i18next from 'i18next';
import { tr } from './useT';

/** With a fixed number of decimals, without grouping: "12,3" in French. */
export const num = (v: number, min = 0, max = min) =>
  Number(v).toLocaleString(i18next.language, {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    useGrouping: false,
  });

/** The symbol goes where the language puts it: "€3.45", "3,45 €". Some symbols end in a space. */
export const money = (v: number, sym: string, decimals = 2) =>
  tr('common.money_amount', { sym, n: num(v, decimals) }).trim();
