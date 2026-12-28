// Shared: the Assistant page's words.
import i18next from 'i18next';
import type { Provider } from '@api/endpoints/genAi';
import { tr } from '@i18n/useT';

type Vars = Record<string, string | number>;

export const gt = (key: string, vars: Vars = {}) => tr(`genai.${key}`, vars);

/** What went wrong, in the car's words when it gave some. */
export const reasonOf = (e: unknown) =>
  (e instanceof Error && e.message) || gt('chat_request_failed');

export const providerName = (p?: Provider) =>
  p === 'anthropic'
    ? 'Anthropic'
    : p === 'gemini'
    ? 'Google Gemini'
    : p === 'openai_compatible'
    ? gt('provider_openai_compatible')
    : 'OpenAI';

const SOURCES = [
  'vehicle_history',
  'overview',
  'current_vehicle',
  'latest_trip',
  'trip_comparison',
  'recent_events',
  'roadsense',
  'charging',
  'diagnostics',
  'diagnostic_logs',
  'automation_diagnostics',
  'automation_draft',
  'community_search',
  'vehicle_action',
];

/** What an answer was based on. */
export const sourceName = (mode?: string) =>
  gt(mode && SOURCES.includes(mode) ? `source_${mode}` : 'assistant');

/** The time today, with the date on another day. */
export function shortWhen(ms: number, hour12?: boolean): string {
  const date = new Date(ms);
  const time = { hour: '2-digit', minute: '2-digit', hour12 } as const;
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString(i18next.language, time)
    : date.toLocaleString(i18next.language, {
        ...time,
        month: 'short',
        day: 'numeric',
      });
}
