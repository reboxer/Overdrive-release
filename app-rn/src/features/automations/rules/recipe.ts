// Shared: a rule told in short: "When … If … Then …", one line per section.
import { tr } from '@i18n/useT';
import type {
  ActionGroup,
  Automation,
  FieldSpec,
  Section,
  SectionId,
  Step,
  StepOption,
  Value,
} from '@api/endpoints/automation';
import { two } from '@lib/values';
import { iconOf, hueOf, SECTION_HUES, type Hue, type IconId } from './looks';
import { optionLabel, type Choice } from './schema';

/** What the car's ids are called, once those lists are in. */
export interface Names {
  apps?: Choice[];
  positions?: Choice[];
  groups?: ActionGroup[];
}

export interface Piece {
  kind: 'section' | 'step' | 'join';
  text: string;
  hue: Hue;
  icon: IconId;
}
export interface Line {
  id: SectionId;
  pieces: Piece[];
}

/** AI Insights names its own automations, in English. */
export function shownName(name = ''): string {
  const m = /^AI Insights · (Daily|Weekly) (\d{2}:\d{2})$/.exec(name);
  return m
    ? tr(
        m[1] === 'Weekly'
          ? 'automation.insights_schedule_weekly'
          : 'automation.insights_schedule_daily',
        { time: m[2] },
      )
    : name;
}

const clock = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map(two).join(':');

function valueText(spec: FieldSpec, value: Value, names: Names): string {
  const option = spec.options?.find(o => o.id === value);
  if (option) return optionLabel(option);
  if (value === undefined || value === null) return '';
  const raw = String(value);
  switch (spec.type) {
    case 'time':
      return typeof value === 'number' ? clock(value) : raw;
    case 'app':
      return names.apps?.find(a => a.value === value)?.label ?? raw;
    case 'accent':
      return raw.toUpperCase();
    case 'savedSeatPosition': {
      if (spec.any && value === 'any') return tr('automation.position_any');
      if (!names.positions) return raw;
      const position = names.positions.find(p => p.value === value);
      return position?.label ?? `${raw} (${tr('automation.position_missing')})`;
    }
    case 'actionGroup':
      return names.groups?.find(g => g.id === value)?.name ?? raw;
    default:
      return raw;
  }
}

function stepText(step: Step, options: StepOption[], names: Names): string {
  const option = options.find(o => o.id === step.type);
  if (!option) return '';
  const parts = [option.label];
  const values = (option.variables ?? []).filter(
    v => v.signalAddress || step.variables?.[v.id] !== undefined,
  );
  if (values.length)
    parts.push(
      `(${values
        .map(v => {
          const text = valueText(v, step.variables?.[v.id], names);
          return option.id === 'actionGroup' ? text : `${v.label}=${text}`;
        })
        .join(', ')})`,
    );
  if (option.comparator && option.value)
    parts.push(
      valueText(option.comparator, step.comparator, names),
      valueText(option.value, step.value, names),
    );
  if (step.childActions || step.elseActions) {
    const inner = (list: Step[] | undefined, label: string) => {
      const texts = (list ?? [])
        .map(s => stepText(s, options, names))
        .filter(Boolean);
      return texts.length ? [`${tr(label)}: ${texts.join('; ')}`] : [];
    };
    parts.push(
      '[',
      ...inner(
        step.childActions,
        step.type === 'if' ? 'automation.then_actions' : 'automation.loop_body',
      ),
      ...inner(step.elseActions, 'automation.else_actions'),
      ']',
    );
  }
  return parts.join(' ');
}

const logicText = (logic: string | undefined) =>
  tr(`automation.logic_${(logic || 'AND').toLowerCase()}`);

/** The word between two rows of a section. */
export const joiner = (section: Section, a: Automation) =>
  section.id === 'triggers'
    ? tr('automation.logic_or')
    : section.logic
    ? logicText(a.conditionLogic ?? section.logic.default)
    : tr('automation.extra_row');

export function recipe(
  a: Automation,
  schema: Section[],
  names: Names,
  only?: SectionId,
): Line[] {
  return schema.flatMap(section => {
    const { id, options } = section;
    if (only && id !== only) return [];
    const hue = SECTION_HUES[id] ?? 'other';
    const title: Piece = {
      kind: 'section',
      text: section.label,
      hue,
      icon: hue,
    };
    const join = (text: string): Piece => ({
      kind: 'join',
      text,
      hue,
      icon: hue,
    });
    if (!options) {
      const text = `${section.label}=${a[id] ?? ''}`;
      return [
        { id, pieces: [{ kind: 'step' as const, text, hue, icon: hue }] },
      ];
    }
    const pieces: Piece[] = [];
    for (const step of (a[id] as Step[] | undefined) ?? []) {
      pieces.push(pieces.length ? join(joiner(section, a)) : title);
      const option = options.find(o => o.id === step.type);
      const text = stepText(step, options, names);
      if (text)
        pieces.push({
          kind: 'step',
          text,
          hue: hueOf(option),
          icon: iconOf(option),
        });
    }
    for (const group of (section.groups && a.conditionGroups) || []) {
      if (!group.conditions?.length) continue;
      pieces.push(
        pieces.length
          ? join(logicText(a.conditionLogic ?? section.logic?.default))
          : title,
        {
          kind: 'step',
          text: `(${group.conditions
            .map(s => stepText(s, options, names))
            .join(` ${logicText(group.logic)} `)})`,
          hue: 'if',
          icon: 'if',
        },
      );
    }
    return pieces.length ? [{ id, pieces }] : [];
  });
}

/** The same, as plain text. */
export const recipeText = (lines: Line[]) =>
  lines.map(l => l.pieces.map(p => p.text).join(' ')).join('\n');

/** "Run 12 times · last 3 min ago"; empty before the first run. */
export function runsText(a: Automation): string {
  if (!a.triggerCount) return '';
  const runs = tr('automation.stats_runs', { n: a.triggerCount });
  return a.lastTriggered
    ? `${runs} · ${tr('automation.stats_last', {
        when: agoText(a.lastTriggered),
      })}`
    : runs;
}

export function agoText(at: number): string {
  const s = Math.floor((Date.now() - at) / 1000);
  if (s < 60) return tr('automation.stats_just_now');
  if (s < 3600)
    return tr('automation.stats_minutes_ago', { n: Math.floor(s / 60) });
  if (s < 86400)
    return tr('automation.stats_hours_ago', { n: Math.floor(s / 3600) });
  return tr('automation.stats_days_ago', { n: Math.floor(s / 86400) });
}
