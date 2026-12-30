// Shared: the Add tab's form: a button, how it is pressed, and one action or several in a row.
import type {
  KeyAction,
  KeyBinding,
  ListItem,
  PressType,
} from '@api/endpoints/keymap';
import { pickOf, type Lists } from './actionText';
import { carAction } from './actionText';
import { buttonOf, pressTypesOf } from '@features/keys/keyButtons';

/** The part that makes one action. */
export interface ActionForm {
  kind: 'curated' | 'openApp' | 'shell';
  /** Of CAR_ACTIONS; '' takes the first of the list. */
  car: string;
  /** '' takes the first there is. */
  value: string;
  /** The name of a chosen item the car may no longer list. */
  valueName: string;
  /** "before:after", or custom. */
  clip: string;
  before: number;
  after: number;
  app: string;
  appName: string;
  split: boolean;
  cmd: string;
}

export interface KeyForm extends ActionForm {
  /** A known button's code, custom, or '' for none yet. */
  button: string;
  /** As typed. */
  keycode: string;
  captured: boolean;
  press: PressType;
  blockNative: boolean;
  steps: KeyAction[];
  /** The action was changed since the last Add step: saving then takes it as the last step. */
  touched: boolean;
  /** The binding being changed. */
  editing: { keycode: number; pressType: PressType } | null;
}

export const CLIPS: [value: string, text: string][] = [
  ['15:0', 'clip_previous_15'],
  ['30:0', 'clip_previous_30'],
  ['60:0', 'clip_previous_60'],
  ['15:15', 'clip_before_after_15'],
  ['30:30', 'clip_before_after_30'],
  ['custom', 'clip_custom'],
];
export const CLIP_MAX = 60;

export const EMPTY_ACTION: ActionForm = {
  kind: 'curated',
  car: '',
  value: '',
  valueName: '',
  clip: '30:0',
  before: 30,
  after: 0,
  app: '',
  appName: '',
  split: false,
  cmd: '',
};

export const EMPTY_FORM: KeyForm = {
  ...EMPTY_ACTION,
  button: '',
  keycode: '',
  captured: false,
  press: 'single',
  blockNative: false,
  steps: [],
  touched: false,
  editing: null,
};

export const codeOf = (f: KeyForm) => parseInt(f.keycode, 10) || 0;

/** A new double press stops the button's own click; an edited one keeps its choice. */
export const withPress = (f: KeyForm, press: PressType): KeyForm => ({
  ...f,
  press,
  blockNative: press === 'double' && (f.editing ? f.blockNative : true),
});

export const withKeycode = (f: KeyForm, keycode: string): KeyForm =>
  withPress({ ...f, keycode }, pressTypesOf(parseInt(keycode, 10) || 0)[0]);

export const withButton = (f: KeyForm, button: string): KeyForm => ({
  ...withKeycode(f, button === 'custom' ? '' : button),
  button,
  captured: false,
});

export const withClip = (f: KeyForm, clip: string): KeyForm => {
  const [before, after] = clip.split(':').map(Number);
  return { ...f, clip, ...(clip !== 'custom' && { before, after }) };
};

/** The values the chosen action offers; undefined while the car's list loads. */
export function valuesOf(
  f: ActionForm,
  lists: Lists,
  text: (key: string) => string,
): ListItem[] | undefined {
  const a = carAction(f.car);
  return a?.list
    ? lists[a.list]
    : (a?.choices ?? []).map(([value, key]) => ({ value, label: text(key) }));
}

/** The action chosen, or the text key that says what is missing. */
export function actionOf(
  f: ActionForm,
  lists: Lists,
  allowAdvanced: boolean,
): KeyAction | string {
  if (f.kind === 'openApp')
    return f.app
      ? {
          kind: 'openApp',
          package: f.app,
          label:
            lists.apps?.find(a => a.value === f.app)?.label ||
            f.appName ||
            f.app,
          ...(f.split && { split: true }),
        }
      : 'need_app';
  if (f.kind === 'shell') {
    if (!allowAdvanced) return 'advanced_disabled';
    const cmd = f.cmd.trim();
    return cmd ? { kind: 'shell', cmd } : 'need_cmd';
  }
  const a = carAction(f.car);
  if (!a) return 'need_action';
  const items = valuesOf(f, lists, k => k);
  const value = f.value || items?.[0]?.value || '';
  switch (a.kind) {
    case 'vehicle':
      return { kind: 'vehicle', action: a.key ?? a.id };
    case 'voice_assistant':
      return { kind: a.kind };
    case 'manualClip': {
      const total = f.before + f.after;
      return total >= 1 && total <= CLIP_MAX
        ? { kind: a.kind, beforeSeconds: f.before, afterSeconds: f.after }
        : 'clip_window_invalid';
    }
    case 'automation':
    case 'actionGroup':
      return value
        ? {
            kind: a.kind,
            id: value,
            name: items?.find(i => i.value === value)?.label ?? f.valueName,
          }
        : a.kind === 'automation'
        ? 'need_automation'
        : 'need_action_group';
    case 'radio':
      return { kind: 'radio', radio: a.radio, state: value || 'on' };
    case 'api': {
      const fill = (s = '') => s.split('${v}').join(value);
      if (!value && `${a.path}${a.body}`.includes('${v}'))
        return a.list === 'audio'
          ? 'need_audio'
          : a.list === 'apps'
          ? 'need_app'
          : 'need_value';
      return {
        kind: 'api',
        id: a.id,
        method: 'POST',
        path: fill(a.path),
        body: fill(a.body),
      };
    }
    case 'catalog':
      return {
        kind: 'catalog',
        key: a.key ?? a.id,
        payload: value,
        ...(a.sub && { sub: a.sub }),
      };
  }
}

/** These start in the app or finish later, so nothing can come before or after them. */
const ALONE: Record<string, string> = {
  manualClip: 'clip_sequence_unsupported',
  voice_assistant: 'voice_assistant_direct_only',
};
export const aloneReason = (a: KeyAction): string | undefined =>
  ALONE[a.kind] ?? a.steps?.map(aloneReason).find(Boolean);

/** Everything the form does: its steps, and what was chosen after the last one. */
export function wholeAction(
  f: KeyForm,
  lists: Lists,
  allowAdvanced: boolean,
): KeyAction | string {
  if (!f.steps.length) return actionOf(f, lists, allowAdvanced);
  const steps = [...f.steps];
  if (f.touched) {
    const last = actionOf(f, lists, allowAdvanced);
    if (typeof last === 'string') return last;
    const alone = aloneReason(last);
    if (alone) return alone;
    steps.push(last);
  }
  return steps.length === 1 ? steps[0] : { kind: 'sequence', steps };
}

/** An action as form values; null when only its text is known (it is then kept as a step). */
function toForm(a: KeyAction): Partial<ActionForm> | null {
  if (a.kind === 'shell') return { kind: 'shell', cmd: a.cmd ?? '' };
  if (a.kind === 'openApp')
    return {
      kind: 'openApp',
      app: a.package ?? '',
      appName: a.label ?? '',
      split: !!a.split,
    };
  const pick = pickOf(a);
  if (!pick) return null;
  const { beforeSeconds: before = 30, afterSeconds: after = 0 } = a;
  const clip = `${before}:${after}`;
  return {
    car: pick.action.id,
    value: String(pick.value ?? ''),
    valueName: a.name ?? '',
    before,
    after,
    clip: CLIPS.some(([v]) => v === clip) ? clip : 'custom',
  };
}

export function formOf(b: KeyBinding): KeyForm {
  const single = b.action.kind === 'sequence' ? null : toForm(b.action);
  const press = b.pressType || 'single';
  return {
    ...EMPTY_FORM,
    ...single,
    steps: single
      ? []
      : b.action.kind === 'sequence'
      ? b.action.steps ?? []
      : [b.action],
    button: buttonOf(b.keycode) ? String(b.keycode) : 'custom',
    keycode: String(b.keycode),
    press,
    blockNative: press === 'double' && b.blockNativeSingle === true,
    editing: { keycode: b.keycode, pressType: b.pressType },
  };
}
