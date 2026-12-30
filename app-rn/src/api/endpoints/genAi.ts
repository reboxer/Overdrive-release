// Shared: /api/genai calls: provider settings, chat, insights, local routines and evidence packs.
import { apiRaw } from '@api/client';
import { tr } from '@i18n/useT';

const API = '/api/genai';
/** A provider may think for up to two minutes. */
const GIVE_UP_MS = 135000;

export type Provider = 'openai' | 'anthropic' | 'gemini' | 'openai_compatible';
export type SearchProvider = '' | 'openai' | 'gemini' | 'searxng';

export const INSIGHT_MODES = [
  'overview',
  'current_vehicle',
  'latest_trip',
  'trip_comparison',
  'recent_events',
  'roadsense',
  'charging',
  'diagnostics',
] as const;
export type InsightMode = (typeof INSIGHT_MODES)[number];

export interface InsightSettings {
  insightSchedule: 'off' | 'daily' | 'weekly';
  insightHour: number;
  insightMinute: number;
  /** 1 (Monday) to 7. */
  insightDay: number;
  insightMode: InsightMode;
  insightDashboard: boolean;
  insightNotifications: boolean;
}

/** Used by the hands-free voice with an OpenAI-compatible provider. */
interface Speech {
  sttModel: string;
  sttBaseUrl: string;
  ttsModel: string;
  ttsVoice: string;
  ttsInstructions: string;
  ttsBaseUrl: string;
  chatTemperature: string | number;
  searchProvider: SearchProvider;
  searchBaseUrl: string;
}

export interface GenAiStatus extends Partial<InsightSettings>, Partial<Speech> {
  enabled: boolean;
  configured: boolean;
  provider?: Provider;
  baseUrl?: string;
  model?: string;
  realtimeModel?: string;
  realtimeVoice?: string;
  maxOutputTokens?: number;
  geminiTextGroundingEnabled?: boolean;
  /** Without their values. */
  customHeaders?: Record<string, string>;
  sttApiKeyConfigured?: boolean;
  ttsApiKeyConfigured?: boolean;
  searchApiKeyConfigured?: boolean;
  /** A key is stored; the car never sends it back. */
  apiKeyConfigured?: boolean;
  nativeRealtimeAudioAvailable?: boolean;
  availableWhileParked?: boolean;
  transportActive?: boolean;
  lastNetworkRoute?: string;
  proxyExpected?: boolean;
  activeRequests?: number;
  insightsGenerating?: boolean;
  routineLearningEnabled?: boolean;
}

export interface ProviderConfig extends Partial<Speech> {
  enabled: boolean;
  provider: Provider;
  baseUrl: string;
  model: string;
  realtimeModel: string;
  realtimeVoice: string;
  maxOutputTokens: number;
  geminiTextGroundingEnabled: boolean;
  customHeaders: Record<string, string>;
  apiKey?: string;
  sttApiKey?: string;
  ttsApiKey?: string;
  searchApiKey?: string;
}

export interface Routine {
  id: string;
  kind?: string;
  time?: string;
  title?: string;
  detail?: string;
  summary?: string;
  observationCount?: number;
  distinctDates?: number;
  evidence?: string;
  action?: { variables?: { temperature?: number; payload?: string } };
}
export interface RoutineReply {
  enabled?: boolean;
  suggestions?: Routine[];
  message?: string;
}

export interface EvidencePack {
  id: string;
  title?: string;
  createdAt?: number;
}

export type ActionProposal = {
  type: string;
  temperatureC?: number;
  zone?: number;
  operation?: string;
  automationName?: string;
};

interface AutomationDraft {
  automation?: {
    name?: string;
    triggers?: unknown[];
    conditions?: unknown[];
    actions?: { type?: string; action?: string }[];
  };
  saved?: boolean;
}

interface CommunityResult {
  id: string;
  name?: string;
  description?: string;
  ratingAvg?: number;
  downloadCount?: number;
}

export interface HistoryResult {
  kind: 'trip' | 'charging' | 'event';
  id?: string | number;
  startTime?: number;
  timestamp?: number;
  place?: string | { short?: string; medium?: string };
  placeLabel?: string;
  distanceKm?: number;
  energyUsedKwh?: number;
  overallScore?: number;
  isDc?: boolean;
  energyAdded?: number;
  peakPower?: number;
  startSoc?: number;
  endSoc?: number;
  type?: string;
  peakSeverity?: string;
  peakProximity?: string;
  personCount?: number;
  vehicleCount?: number;
  bikeCount?: number;
  animalCount?: number;
}

export interface ChatReply {
  text?: string;
  mode?: string;
  /** The assistant asks back: the next message stays in the same mode. */
  needsInput?: boolean;
  usage?: Record<string, number>;
  draft?: AutomationDraft;
  communityResults?: CommunityResult[];
  actionProposal?: ActionProposal;
  historyResults?: HistoryResult[];
  /** What Google was searched for to answer. */
  grounding?: {
    citations?: { url?: string; title?: string }[];
    /** Google's own page parts, to be shown as they are. */
    searchSuggestions?: string[];
  };
  historyMeta?: { truncated?: boolean; warnings?: string[] };
}

export interface ChatRequest {
  messages: { role: 'user' | 'assistant'; content: string }[];
  mode: string;
  requestId: string;
  language: string;
}

/** Rejects with the car's own words when it refuses. */
async function call<T extends object>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), GIVE_UP_MS);
  try {
    const { ok, status, data } = await apiRaw<
      T & { success?: boolean; error?: string }
    >(path, { method, body, signal: abort.signal });
    if (ok && !data) throw new Error(tr('genai.invalid_daemon'));
    if (!ok || data?.success === false)
      throw new Error(data?.error || tr('genai.request_failed', { status }));
    return data!;
  } catch (e) {
    throw abort.signal.aborted ? new Error(tr('genai.request_timeout')) : e;
  } finally {
    clearTimeout(timer);
  }
}

export const genAi = {
  status: () => call<GenAiStatus>('GET', `${API}/status`),
  save: (config: ProviderConfig | { enabled: false }) =>
    call<GenAiStatus>('POST', `${API}/config`, config),
  /** Turns it off and removes the key. */
  clear: () => call<GenAiStatus>('DELETE', `${API}/config`),
  test: () => call('POST', `${API}/test`, {}),

  generateInsight: (request: {
    mode: InsightMode;
    prompt: string;
    language: string;
    notify: boolean;
  }) => call('POST', `${API}/insights/generate`, request),
  saveInsights: (settings: InsightSettings) =>
    call<GenAiStatus>('POST', `${API}/insights/settings`, settings),

  routines: () => call<RoutineReply>('GET', `${API}/routines`),
  setRoutineLearning: (enabled: boolean) =>
    call<RoutineReply>('POST', `${API}/routines/config`, { enabled }),
  decideRoutine: (
    suggestionId: string,
    decision: 'save' | 'snooze' | 'dismiss',
  ) =>
    call<RoutineReply>('POST', `${API}/routines/decision`, {
      suggestionId,
      decision,
    }),
  resetRoutines: () => call<RoutineReply>('POST', `${API}/routines/reset`, {}),

  packs: () =>
    call<{ packs?: EvidencePack[] }>('GET', `${API}/incidents?limit=5`),
  deletePack: (id: string) =>
    call('DELETE', `/api/genai/incidents/${encodeURIComponent(id)}`),

  chat: (request: ChatRequest) =>
    call<ChatReply>('POST', `${API}/chat`, request),
  searchHistory: (request: ChatRequest) =>
    call<ChatReply>('POST', `${API}/history/query`, request),
  draftAutomation: (request: ChatRequest) =>
    call<ChatReply>('POST', `${API}/automation/draft`, request),
  commitDraft: (automation: AutomationDraft['automation']) =>
    call('POST', `${API}/automation/commit`, { automation }),
  execute: (action: ActionProposal) =>
    call('POST', `${API}/action/execute`, { action }),
  importShared: (id: string) =>
    call('POST', `/api/community/import/${encodeURIComponent(id)}`, {}),
};
