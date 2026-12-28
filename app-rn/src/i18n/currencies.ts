// Shared: the currencies Trips and Charging offer. The value is the symbol put before an amount (some with a space).
import { tr } from './useT';

const CURRENCIES: Record<string, [symbol: string, code: string][]> = {
  common: [
    ['$', 'USD'],
    ['€', 'EUR'],
    ['£', 'GBP'],
    ['¥', 'JPY'],
    ['A$', 'AUD'],
    ['C$', 'CAD'],
    ['CHF ', 'CHF'],
  ],
  asia: [
    ['₹', 'INR'],
    ['रू', 'NPR'],
    ['CN¥', 'CNY'],
    ['HK$', 'HKD'],
    ['NT$', 'TWD'],
    ['₩', 'KRW'],
    ['฿', 'THB'],
    ['RM', 'MYR'],
    ['S$', 'SGD'],
    ['Rp', 'IDR'],
    ['₱', 'PHP'],
    ['₫', 'VND'],
    ['₸', 'KZT'],
    ['NZ$', 'NZD'],
  ],
  mideast: [
    ['AED ', 'AED'],
    ['SAR ', 'SAR'],
    ['QAR ', 'QAR'],
    ['₪', 'ILS'],
    ['R ', 'ZAR'],
  ],
  europe: [
    ['NOK ', 'NOK'],
    ['SEK ', 'SEK'],
    ['DKK ', 'DKK'],
    ['zł', 'PLN'],
    ['Kč', 'CZK'],
    ['Ft', 'HUF'],
    ['₺', 'TRY'],
    ['₽', 'RUB'],
    ['₴', 'UAH'],
  ],
  latam: [
    ['R$', 'BRL'],
    ['MX$', 'MXN'],
    ['AR$', 'ARS'],
    ['CLP$', 'CLP'],
    ['S/', 'PEN'],
    ['COL$', 'COP'],
  ],
};

const label = ([symbol, code]: [string, string]) => {
  if (['NOK', 'SEK', 'DKK'].includes(code)) return `${code} kr`;
  return symbol.trim() === code ? code : `${symbol.trim()} ${code}`;
};

/** With the saved one on top when the list doesn't have it. */
export function currencyOptions(
  saved: string,
): { value: string; label: string; group?: string }[] {
  const options: ReturnType<typeof currencyOptions> = Object.entries(
    CURRENCIES,
  ).flatMap(([group, list]) =>
    list.map(c => ({
      value: c[0],
      label: label(c),
      group: tr(`common.tz_group_${group}`),
    })),
  );
  return options.some(o => o.value === saved)
    ? options
    : [{ value: saved, label: saved.trim() }, ...options];
}
