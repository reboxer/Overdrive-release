// Shared: a chosen step: which fields it has now, its defaults, and whether it is complete.
import type {
  Automation,
  FieldSpec,
  Section,
  Step,
  StepOption,
  Value,
} from '@api/endpoints/automation';
import { optionsOf } from './schema';
import { isText, readAddress, signalValues, sourceOf } from './signals';

const keys = new WeakMap<Step, number>();
let lastKey = 0;

/** Stays the same through edits, so a row keeps its place when another is moved or removed. */
export function keyOf(step: Step): number {
  let key = keys.get(step);
  if (key === undefined) {
    key = ++lastKey;
    keys.set(step, key);
  }
  return key;
}

export function edit(step: Step, change: Partial<Step>): Step {
  const next = { ...step, ...change };
  keys.set(next, keyOf(step));
  return next;
}

export const setVariable = (step: Step, id: string, value: Value) =>
  edit(step, { variables: { ...step.variables, [id]: value } });

export const isHex = (value: Value): boolean =>
  typeof value === 'string' && /^#[0-9A-F]{6}$/i.test(value);

/** One of the named accents or a colour; else the first one. */
export function accentValue({ options }: FieldSpec, value: Value): string {
  if (isHex(value)) return String(value).toUpperCase();
  return (options?.find(o => o.id === value) ?? options?.[0])?.id ?? 'ambient';
}

/** Fields that always hold something: text may be empty, a colour is the first one. */
function initial(spec: FieldSpec, value: Value): Value {
  if (spec.type === 'string') return value ?? '';
  if (spec.type === 'colour' && sourceOf(value).kind === 'value') {
    const n = Number(value);
    return n >= 1 && n <= (spec.colourCodes?.length ?? 1) ? n : 1;
  }
  if (spec.type === 'accent') return accentValue(spec, value);
  return value;
}

/** Ready for the form: defaults filled in, and the lists an If or a Repeat needs. */
export function prepare(step: Step, options: StepOption[]): Step {
  const option = options.find(o => o.id === step.type);
  if (!option) return step;
  const variables = { ...step.variables };
  for (const spec of option.variables ?? []) {
    // Older rules kept a variable's name beside the address.
    if (
      spec.signalAddress &&
      option.nameField &&
      variables[spec.id] === 'variable' &&
      typeof variables.name === 'string' &&
      variables.name.trim()
    ) {
      variables[spec.id] = `variable:name=${variables.name.trim()}`;
      delete variables.name;
    }
    const value = initial(spec, variables[spec.id]);
    if (value !== undefined) variables[spec.id] = value;
  }
  const inner = (list: Step[] = []) => list.map(s => prepare(s, options));
  return edit(step, {
    variables,
    ...(option.value ? { value: initial(option.value, step.value) } : {}),
    ...(option.hasChildActions
      ? { childActions: inner(step.childActions) }
      : {}),
    ...(option.hasElseActions ? { elseActions: inner(step.elseActions) } : {}),
  });
}

export const newStep = (type: string, options: StepOption[]) =>
  prepare({ type }, options);

/** The field as it is now: comparing with a signal takes that signal's own values. */
export function fieldNow(
  spec: FieldSpec,
  option: StepOption,
  step: Step,
  signals: StepOption[],
): FieldSpec {
  const address = step.variables?.event;
  const values = signalValues(address, signals);
  const text = isText(address, signals);
  if (spec.dynamic) {
    if (text)
      return { ...spec, type: 'string', maxLength: spec.maxLength ?? 64 };
    return values && spec.type !== 'string'
      ? { ...spec, type: 'enum', options: values, strict: true }
      : spec;
  }
  if (spec.id === 'state' && option.variables?.some(v => v.signalAddress))
    return values
      ? { id: spec.id, label: spec.label, type: 'enum', options: values }
      : spec;
  if (spec.id === 'comparator' && (values || text))
    return {
      ...spec,
      strict: true,
      options: spec.options?.filter(o => o.id === 'eq' || o.id === 'neq'),
    };
  return spec;
}

const empty = (value: Value) =>
  value === undefined || value === null || value === '';

/** The field needs attention. */
export function fieldWrong(
  spec: FieldSpec,
  value: Value,
  signals: StepOption[],
): boolean {
  switch (spec.type) {
    case 'enum':
      return (
        empty(value) ||
        (!!spec.strict && !spec.options?.some(o => o.id === value))
      );
    case 'string':
      return (
        String(value ?? '').length > (spec.maxLength ?? Infinity) ||
        (!!spec.required && !String(value ?? '').trim())
      );
    case 'int': {
      const n = typeof value === 'string' && value ? Number(value) : value;
      return !(
        typeof n === 'number' &&
        n >= (spec.min ?? 0) &&
        n <= (spec.max ?? 2147483647)
      );
    }
    case 'time':
      return !(typeof value === 'number' && value >= 0 && value < 1440);
    case 'signalAddress':
      return addressWrong(value, signals);
    case 'app':
    case 'savedSeatPosition':
    case 'audio':
    case 'actionGroup':
    case 'automationRef':
      return empty(value);
    default:
      return false;
  }
}

function addressWrong(address: Value, signals: StepOption[]): boolean {
  const { signal, attrs } = readAddress(address);
  if (!signal) return true;
  const fields = signals.find(o => o.id === signal)?.variables ?? [];
  if (signal === 'variable' && !String(attrs.name ?? '').trim()) return true;
  return fields.some(f => fieldWrong(f, attrs[f.id], signals));
}

/** For a field a variable or a signal may stand in for. */
export function valueWrong(
  spec: FieldSpec,
  value: Value,
  signals: StepOption[],
): boolean {
  const from = sourceOf(value);
  if (from.kind === 'var') return !from.name.trim() && spec.type !== 'string';
  if (from.kind === 'signal') return addressWrong(from.address, signals);
  return fieldWrong(spec, value, signals);
}

function stepWrong(
  step: Step,
  options: StepOption[],
  signals: StepOption[],
): boolean {
  if (!step.type) return true;
  const option = options.find(o => o.id === step.type);
  // One this car doesn't offer is kept as it is.
  if (!option) return false;
  const wrong = (option.variables ?? []).some(v => {
    const spec = fieldNow(v, option, step, signals);
    const check = v.dynamic ? valueWrong : fieldWrong;
    return check(spec, step.variables?.[v.id], signals);
  });
  if (wrong) return true;
  if (
    option.comparator &&
    option.value &&
    (fieldWrong(option.comparator, step.comparator, signals) ||
      valueWrong(option.value, step.value, signals))
  )
    return true;
  return [step.childActions, step.elseActions].some(list =>
    list?.some(s => stepWrong(s, options, signals)),
  );
}

/** Every action, the ones inside others too. */
export function someAction(
  list: Step[] | undefined,
  test: (step: Step) => boolean,
): boolean {
  return !!list?.some(
    s =>
      test(s) ||
      someAction(s.childActions, test) ||
      someAction(s.elseActions, test),
  );
}

/** A saved clip is 1 to 60 seconds, both sides together. */
export const clipWrong = (list: Step[] | undefined) =>
  someAction(list, s => {
    if (s.type !== 'manualClip') return false;
    const seconds = (v: Value) => parseInt(String(v ?? ''), 10) || 0;
    const before = seconds(s.variables?.beforeSeconds);
    const after = seconds(s.variables?.afterSeconds);
    const total = before + after;
    return before < 0 || after < 0 || total < 1 || total > 60;
  });

const CLOUD_ONLY = ['lock', 'unlock', 'flash', 'findCar'];
export const usesCloud = (a: Automation) =>
  [a.actions, a.elseActions].some(list =>
    someAction(list, s => CLOUD_ONLY.includes(s.type ?? '')),
  );

export const actionsWrong = (list: Step[], schema: Section[] | null) => {
  const actions = optionsOf(schema, 'actions');
  const signals = optionsOf(schema, 'conditions');
  return list.some(s => stepWrong(s, actions, signals));
};

export function automationWrong(a: Automation, schema: Section[]): boolean {
  const signals = optionsOf(schema, 'conditions');
  return schema.some(section => {
    if (!section.options)
      return fieldWrong(
        { ...section, type: section.type ?? 'int', required: false },
        a[section.id] as Value,
        signals,
      );
    const wrong = (s: Step) => stepWrong(s, section.options ?? [], signals);
    return (
      !!(a[section.id] as Step[] | undefined)?.some(wrong) ||
      (!!section.groups &&
        !!a.conditionGroups?.some(g => g.conditions?.some(wrong)))
    );
  });
}

/** Ready for the form: every section there, with the rows it can't be without. */
export function prepareAutomation(
  a: Automation,
  schema: Section[],
): Automation {
  const next: Automation = { ...a };
  for (const section of schema) {
    const { id, options } = section;
    if (!options) {
      if (id === 'delay') next.delay = a.delay ?? section.min;
      continue;
    }
    if (id === 'delay') continue;
    const rows = (a[id] ?? []).map(s => prepare(s, options));
    while (rows.length < (section.required ?? 0)) rows.push({});
    next[id] = rows;
    if (section.logic)
      next.conditionLogic = a.conditionLogic ?? section.logic.default ?? 'AND';
    if (section.groups && a.conditionGroups)
      next.conditionGroups = a.conditionGroups.map(g => ({
        ...g,
        conditions:
          !g.conditions?.length && !g.groups?.length
            ? [{}]
            : (g.conditions ?? []).map(s => prepare(s, options)),
      }));
  }
  return next;
}

/** As the car wants it: a variable or signal not chosen yet is no value. */
export const forCar = <T>(rules: T): T =>
  JSON.parse(
    JSON.stringify(rules, (_, v) =>
      v === '${var:}' || v === '${signal:}' ? '' : v,
    ),
  );
