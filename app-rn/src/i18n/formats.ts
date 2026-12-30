// Shared: formatters and text order in the app's language, each built once: building one takes a millisecond or two on
// Android, too long for every row (or every comparison of a sort).
import i18next from 'i18next';
import { useCarSettings } from '@hooks/carSettings';

const built = new Map<string, unknown>();

function once<T>(
  kind: string,
  options: object,
  language: string | undefined,
  build: () => T,
): T {
  const key = `${kind}|${language}|${JSON.stringify(options)}`;
  let made = built.get(key) as T | undefined;
  if (!made) {
    made = build();
    built.set(key, made);
  }
  return made;
}

/** Times go by the car's 12/24-hour setting, once it has one. */
function clocked(options: Intl.DateTimeFormatOptions) {
  const { clock24h } = useCarSettings.getState();
  if (clock24h === null || !(options.hour || options.timeStyle)) return options;
  // hour12: false would write midnight as 24:05 on some systems.
  return { ...options, hourCycle: clock24h ? 'h23' : 'h12' } as const;
}

export const dateFormat = (
  style: Intl.DateTimeFormatOptions,
  language: string | undefined = i18next.language,
) => {
  const options = clocked(style);
  return once(
    'date',
    options,
    language,
    () => new Intl.DateTimeFormat(language, options),
  );
};

export const numberFormat = (options: Intl.NumberFormatOptions) => {
  const { language } = i18next;
  return once(
    'number',
    options,
    language,
    () => new Intl.NumberFormat(language, options),
  );
};

const ORDER = { numeric: true, sensitivity: 'base' } as const;

/** For sorting names: "Zone 2" comes before "Zone 10". */
export function compareText(a: string, b: string): number {
  const { language } = i18next;
  return once(
    'order',
    ORDER,
    language,
    () => new Intl.Collator(language, ORDER),
  ).compare(a, b);
}
