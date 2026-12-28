// Shared: a short time span beside its name: "45s", "5m", "1.5m".
import { tr } from './useT';

/** The short English marks sit against the number; other languages' words get a space. */
const mark = (key: string, english: string) => {
  const text = tr(`vehicle.${key}`);
  return text === english ? text : ` ${text}`;
};

export function interval(seconds: number): string {
  if (seconds < 60) return `${seconds}${mark('second_compact', 's')}`;
  const minutes = seconds / 60;
  return `${seconds % 60 ? minutes.toFixed(1) : minutes}${mark(
    'minute_compact',
    'm',
  )}`;
}
