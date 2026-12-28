// Car: a text native code asks for by its name here (core/AppText.kt), put into words.
import { tr } from './useT';

export type AppText =
  /** Words from elsewhere, shown as they are. */
  | { text: string }
  | { key: string; values: Record<string, string | AppText> }
  | { parts: AppText[]; between: string };

export function words(t: AppText): string {
  if ('text' in t) return t.text;
  if ('parts' in t) return t.parts.map(words).join(t.between);
  const values = Object.entries(t.values).map(([name, value]) => [
    name,
    typeof value === 'string' ? value : words(value),
  ]);
  return tr(t.key, Object.fromEntries(values) as Record<string, string>);
}
