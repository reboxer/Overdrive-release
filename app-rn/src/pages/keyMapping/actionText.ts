// Shared: stored actions in words, and back to the choices that made them.
import type {
  KeyAction,
  ListItem,
  ListKind,
  PressType,
} from '@api/endpoints/keymap';
import { tr } from '@i18n/useT';
import { compareText } from '@i18n/formats';
import { CAR_ACTIONS, GROUPS, type CarAction } from './keyActions';

export const km = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`keymap.${key}`, vars);

export type Lists = Partial<Record<ListKind, ListItem[]>>;

export const nameOf = (a: CarAction) => km(a.label ?? `act_${a.id}`);
/** The picker's order: by group, then by name. */
export const inOrder = (a: CarAction, b: CarAction) =>
  GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) ||
  compareText(nameOf(a), nameOf(b));
/** '' is the first of the list. */
export const carAction = (id: string) =>
  id
    ? CAR_ACTIONS.find(a => a.id === id)
    : CAR_ACTIONS.filter(a => a.group === GROUPS[0]).sort(inOrder)[0];
export const pressText = (p: PressType) => km(`press_${p || 'single'}`);

const labelValue = (label: string, value: string) =>
  tr('common.label_value', { label, value });

/** What ${v} stood for when the template became text; null when it doesn't fit. */
function valueIn(template?: string, text?: string): string | null {
  const [before, after] = (template ?? '').split('${v}');
  if (after === undefined || !text) return null;
  return text.startsWith(before) &&
    text.endsWith(after) &&
    text.length >= before.length + after.length
    ? text.slice(before.length, text.length - after.length)
    : null;
}

/** The entry of the picker and the value that give this action; undefined for one written by hand. */
export function pickOf(
  a: KeyAction,
): { action: CarAction; value: string } | undefined {
  const find = (is: (c: CarAction) => boolean, value = '') => {
    const action = CAR_ACTIONS.find(is);
    return action && { action, value };
  };
  switch (a.kind) {
    case 'vehicle':
      return find(c => c.kind === 'vehicle' && (c.key ?? c.id) === a.action);
    case 'catalog':
      return find(
        c =>
          c.kind === 'catalog' &&
          (c.key ?? c.id) === a.key &&
          (c.sub ?? '') === (a.sub ?? ''),
        a.payload,
      );
    case 'radio':
      return find(c => c.kind === 'radio' && c.radio === a.radio, a.state);
    case 'automation':
    case 'actionGroup':
      return find(c => c.kind === a.kind, a.id);
    case 'manualClip':
    case 'voice_assistant':
      return find(c => c.kind === a.kind);
    case 'api': {
      const action =
        CAR_ACTIONS.find(c => c.id === a.id) ??
        CAR_ACTIONS.find(
          c =>
            c.path &&
            (valueIn(c.path, a.path) !== null ||
              (c.path === a.path && valueIn(c.body, a.body) !== null)),
        );
      if (!action) return undefined;
      const value =
        valueIn(action.path, a.path) ??
        valueIn(action.body, a.body) ??
        // Stored before its text had today's other fields.
        (action.list
          ? /"(?:name|package)"\s*:\s*"([^"]*)"/.exec(a.body ?? '')?.[1]
          : undefined);
      return { action, value: value ?? '' };
    }
  }
  return undefined;
}

const clipText = (before = 0, after = 0) =>
  before > 0 && after > 0
    ? km('clip_summary_both', { before, after })
    : before > 0
    ? km('clip_summary_before', { before })
    : km('clip_summary_after', { after });

/** In the language of now: the label stored with a binding is in the one it was saved in. */
export function describe(a: KeyAction | undefined, lists: Lists): string {
  if (!a) return '';
  const pick = pickOf(a);
  const name = pick && nameOf(pick.action);
  switch (a.kind) {
    case 'sequence':
      return (a.steps ?? []).map(s => describe(s, lists)).join(' → ');
    case 'shell':
      return `${km('kind_shell')} — ${a.cmd ?? ''}`;
    case 'openApp':
      return labelValue(
        km('kind_open_app'),
        (a.label || a.package || '') +
          (a.split ? ` (${km('split_screen')})` : ''),
      );
    case 'automation':
    case 'actionGroup': {
      const now = lists[a.kind]?.find(x => x.value === a.id)?.label;
      return labelValue(name ?? a.kind, now || a.name || a.id || '');
    }
    case 'manualClip':
      return `${name} — ${clipText(a.beforeSeconds, a.afterSeconds)}`;
    case 'api':
      if (a.id === 'climate_preset') return km('climate_preset_action');
  }
  if (!pick) return a.key || a.path || a.id || a.action || a.radio || a.kind;
  const { action, value } = pick;
  const text = action.choices?.find(([v]) => v === String(value))?.[1];
  const shown = text
    ? km(text)
    : (action.list &&
        lists[action.list]?.find(x => x.value === value)?.label) ||
      value;
  return shown ? `${name} — ${shown}` : name ?? '';
}
