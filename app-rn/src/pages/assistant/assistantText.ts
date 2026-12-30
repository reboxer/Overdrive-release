// Shared: the Assistant page's words.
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
