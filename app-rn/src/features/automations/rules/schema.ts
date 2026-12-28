// Shared: reading what the car says can be picked: labels, order, and lists for a drop-down.
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import type {
  FieldSpec,
  Section,
  SectionId,
  StepOption,
  Value,
} from '@api/endpoints/automation';

const CATEGORY_ORDER = [
  'vehicle',
  'climate',
  'windows_body',
  'lighting',
  'adas_safety',
  'drive',
  'media',
  'displays',
  'sensors',
  'surveillance',
  'advanced',
  'system',
  'flow',
];

export interface Choice {
  value: string;
  label: string;
  group?: string;
}

const words = (id: string) =>
  id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

/** The car's label. One it had no words for comes as a key. */
export function optionLabel(o: { id: string; label?: string }): string {
  if (!o.label) return o.id;
  if (!/^[a-z_]+(\.[A-Za-z0-9_]+)+$/.test(o.label)) return o.label;
  return i18next.exists(o.label)
    ? tr(o.label)
    : words(o.label.slice(o.label.lastIndexOf('.') + 1));
}

export function categoryLabel(category: string): string {
  const key = `automation.category_${category}`;
  return i18next.exists(key) ? tr(key) : words(category);
}

const rank = (category: string) => {
  if (category === 'other') return CATEGORY_ORDER.length + 1;
  const i = CATEGORY_ORDER.indexOf(category);
  return i < 0 ? CATEGORY_ORDER.length : i;
};

export const compareText = (a: string, b: string) =>
  a.localeCompare(b, i18next.language, { numeric: true, sensitivity: 'base' });

/** Sorted once: every row of a form offers the same list. */
const sorted = new WeakMap<StepOption[], Choice[]>();

/** By category, then by name. */
export function stepChoices(options: StepOption[]): Choice[] {
  let list = sorted.get(options);
  if (!list) {
    list = options
      .map(o => ({
        value: o.id,
        label: optionLabel(o),
        category: o.category ?? 'other',
      }))
      .sort(
        (a, b) =>
          rank(a.category) - rank(b.category) ||
          compareText(a.category, b.category) ||
          compareText(a.label, b.label),
      )
      .map(({ category, ...c }) => ({ ...c, group: categoryLabel(category) }));
    sorted.set(options, list);
  }
  return list;
}

/** The list, with the current value in it even when the car no longer offers it. */
export function withCurrent(
  list: Choice[],
  value: Value,
  label: (value: string) => string,
): Choice[] {
  if (value === undefined || value === null || value === '') return list;
  const v = String(value);
  return list.some(c => c.value === v)
    ? list
    : [...list, { value: v, label: label(v) }];
}

export const missing = (value: string) =>
  `${value} ${tr('automation.cond_signal_missing')}`;

export const enumChoices = (spec: FieldSpec, value: Value): Choice[] =>
  withCurrent(
    (spec.options ?? []).map(o => ({ value: o.id, label: optionLabel(o) })),
    value,
    v =>
      `${v} ${tr(
        spec.strict
          ? 'automation.option_invalid_here'
          : 'automation.option_unavailable',
      )}`,
  );

export const optionsOf = (schema: Section[] | null, id: SectionId) =>
  schema?.find(s => s.id === id)?.options ?? NO_OPTIONS;
const NO_OPTIONS: StepOption[] = [];

/** How deep an If or a Repeat may sit inside another. */
export const maxDepth = (schema: Section[] | null) =>
  schema?.find(s => s.id === 'actions')?.maxActionDepth || 8;
