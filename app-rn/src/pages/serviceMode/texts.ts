// Shared: the page's texts.
import { buttonOf } from '@features/keys/keyButtons';
import { tr } from '@i18n/useT';

export const say = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`service_mode.${key}`, vars);

export const message = (e: unknown, fallback: string) =>
  (e instanceof Error && e.message) || fallback;

export function keyName(code: number): string {
  const button = buttonOf(code);
  return button ? tr(`keymap.${button.text}`) : say('hide_combo_key', { code });
}
