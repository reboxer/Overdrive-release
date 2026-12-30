// Shared: numbers and amounts in the app's language (core.js BYD.units.num and money).
import { numberFormat } from './formats';
import { tr } from './useT';

/** With a fixed number of decimals, without grouping: "12,3" in French. */
export const num = (v: number, min = 0, max = min) =>
  numberFormat({
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    useGrouping: false,
  }).format(Number(v));

/** With its thousands apart: "12,345". */
export const bigNumber = (v: number) =>
  numberFormat({ maximumFractionDigits: 3 }).format(v);

/** The symbol goes where the language puts it: "€3.45", "3,45 €". Some symbols end in a space. */
export const money = (v: number, sym: string, decimals = 2) =>
  tr('common.money_amount', { sym, n: num(v, decimals) }).trim();
