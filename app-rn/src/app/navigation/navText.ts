// Shared: the text of a browser menu entry (webNav.ts keeps the web shell's i18n key and English label).
import { tr } from '@i18n/useT';
import type { WebNavEntry } from './types';

export function navText(e: WebNavEntry): string {
  const english = e.label ?? e.group ?? '';
  return e.i18n ? tr(e.i18n, { defaultValue: english }) : english;
}
