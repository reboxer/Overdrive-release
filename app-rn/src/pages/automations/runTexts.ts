// Shared: what is said about an automation's runs.
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { useShallow } from 'zustand/react/shallow';
import type { RunEntry, RunStep } from '@api/endpoints/automation';
import { useAutomations } from '@features/automations/automationsStore';
import { agoText } from '@features/automations/rules/recipe';
import { optionLabel, optionsOf } from '@features/automations/rules/schema';

export const say = (key: string) => tr(`automation.run_${key}`);

/** The car's own word where there is no text for it. */
const known = (key: string, other: string) =>
  i18next.exists(`automation.run_${key}`) ? say(key) : other;

export type Tone = 'ok' | 'error' | 'warn' | 'info' | 'muted';
const TONES: Record<string, Tone> = {
  completed: 'ok',
  failed: 'error',
  aborted: 'warn',
  interrupted: 'warn',
  running: 'info',
  deferred: 'info',
};
export const toneOf = (status = ''): Tone => TONES[status] ?? 'muted';

/** What the triggers and actions are called. */
export function useNamesOfSteps() {
  const { triggers, actions } = useAutomations(
    useShallow(s => ({
      triggers: optionsOf(s.schema, 'triggers'),
      actions: optionsOf(s.schema, 'actions'),
    })),
  );
  const nameIn = (list: typeof actions) => (type?: string) => {
    const option = list.find(o => o.id === type);
    return option ? optionLabel(option) : type ?? '';
  };
  return { trigger: nameIn(triggers), action: nameIn(actions) };
}
type Names = ReturnType<typeof useNamesOfSteps>;

export const statusText = (status = '') => known(`status_${status}`, status);
export const stepStatusText = (status = '') =>
  status === 'ok' || status === 'pending'
    ? say(`step_${status}`)
    : statusText(status);

/** What started it. */
export function sourceText(e: RunEntry, names: Names): string {
  const { source, trigger } = e;
  if (source && source !== 'trigger') return known(`source_${source}`, source);
  return trigger
    ? tr('automation.run_source_trigger', { trigger: names.trigger(trigger) })
    : say('source_automatic');
}

const times = (n: number) => tr('automation.run_times', { count: n, n });

/** The branch it took; how often a trigger came to nothing. */
export function againText(e: RunEntry): string[] {
  const parts = e.branch === 'else' ? [say('else_branch')] : [];
  if (!e.run && e.count && e.count > 1)
    parts.push(
      times(e.count),
      tr('automation.stats_last', { when: agoText(e.lastAt ?? e.at) }),
    );
  return parts;
}

/** "Conditions not met · Trigger: Gear · 3 times · 2 min ago". */
export const checkText = (e: RunEntry, names: Names) =>
  [
    statusText(e.status),
    sourceText(e, names),
    ...(e.count && e.count > 1 ? [times(e.count)] : []),
    agoText(e.lastAt || e.at),
  ].join(' · ');

const NOT_CONFIRMED = [
  'accepted_unverified',
  'unconfirmed',
  'cloud_acknowledged',
  'unknown',
];

/** The action's own words, else what its code means. */
export function reasonText({ message, reason }: RunEntry | RunStep): string {
  if (message) return message;
  if (!reason) return '';
  const code = NOT_CONFIRMED.includes(reason) ? 'not_confirmed' : reason;
  return known(`reason_${code}`, say('reason_failed'));
}

export function problemText(e: RunEntry, names: Names): string {
  const why = reasonText(e);
  if (!e.failedAction) return why;
  const where = tr(
    e.status === 'failed'
      ? 'automation.run_failed_action'
      : 'automation.run_stopped_at',
    { action: names.action(e.failedAction) },
  );
  return why ? `${where} ${why}` : where;
}

export const whenText = (at: number, clock: string) =>
  at > 0 ? `${clock} · ${agoText(at)}` : '';

/** How long it took; empty while it isn't done. */
export function lengthText({ run, status, durationMs: ms }: RunEntry): string {
  if (!run || typeof ms !== 'number') return '';
  if (status === 'running' || status === 'deferred') return '';
  const [unit, n] =
    ms < 1000
      ? ['ms', Math.max(0, Math.round(ms))]
      : ms < 60000
      ? ['s', (ms / 1000).toFixed(1)]
      : ['min', Math.round(ms / 60000)];
  return tr(`automation.run_duration_${unit}`, { n });
}
