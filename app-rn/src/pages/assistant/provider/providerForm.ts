// Shared: the provider form: filled from what the car has saved, and what is sent back.
import type {
  GenAiStatus,
  Provider,
  ProviderConfig,
  SearchProvider,
} from '@api/endpoints/genAi';
import { DEFAULT_URLS, TEXT_MODELS } from './providerModels';

const MAX_TOKENS = 4096;

/** Text boxes only: each is sent under its own name. */
interface SpeechForm {
  sttModel: string;
  sttBaseUrl: string;
  ttsModel: string;
  ttsVoice: string;
  ttsInstructions: string;
  ttsBaseUrl: string;
  chatTemperature: string;
}

export interface ProviderForm extends SpeechForm {
  enabled: boolean;
  provider: Provider;
  baseUrl: string;
  model: string;
  realtimeModel: string;
  /** Empty: the provider's usual voice. */
  realtimeVoice: string;
  maxTokens: string;
  headers: string;
  searchWithGoogle: boolean;
  key: string;
  sttKey: string;
  ttsKey: string;
  searchProvider: SearchProvider;
  searchBaseUrl: string;
  searchKey: string;
  /** Another provider was chosen: it needs its own key. */
  switched: boolean;
}

/** The car only sends the names back; a name without a value keeps the saved one. */
const headersText = (headers: Record<string, string> = {}) =>
  Object.entries(headers)
    .map(([name, value]) => (value ? `${name}: ${value}` : `${name}:`))
    .join('\n');

/** null: a line isn't "Name: value". */
export function readHeaders(text: string): Record<string, string> | null {
  const headers: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const at = line.indexOf(':');
    const name = line.slice(0, Math.max(at, 0)).trim();
    if (!name) return null;
    headers[name] = line.slice(at + 1).trim();
  }
  return headers;
}

export function formOf(s: Partial<GenAiStatus>): ProviderForm {
  const provider = s.provider || 'openai';
  return {
    enabled: !!s.enabled,
    provider,
    baseUrl: s.baseUrl || DEFAULT_URLS[provider],
    model: s.model || TEXT_MODELS[provider][0] || '',
    realtimeModel: s.realtimeModel || '',
    realtimeVoice: s.realtimeVoice || '',
    maxTokens: String(s.maxOutputTokens || MAX_TOKENS),
    headers: headersText(s.customHeaders),
    searchWithGoogle: !!s.geminiTextGroundingEnabled,
    key: '',
    sttModel: s.sttModel || '',
    sttBaseUrl: s.sttBaseUrl || '',
    sttKey: '',
    ttsModel: s.ttsModel || '',
    ttsVoice: s.ttsVoice || '',
    ttsInstructions: s.ttsInstructions || '',
    ttsBaseUrl: s.ttsBaseUrl || '',
    ttsKey: '',
    chatTemperature: String(s.chatTemperature ?? ''),
    searchProvider: s.searchProvider || '',
    searchBaseUrl: s.searchBaseUrl || '',
    searchKey: '',
    switched: false,
  };
}

export const needsSearchKey = (p: SearchProvider) =>
  p === 'openai' || p === 'gemini';

export function configOf(
  f: ProviderForm,
  customHeaders: Record<string, string>,
): ProviderConfig {
  const key = (name: string, value: string) =>
    value.trim() ? { [name]: value.trim() } : {};
  return {
    enabled: f.enabled,
    provider: f.provider,
    baseUrl: f.baseUrl.trim(),
    model: f.model.trim(),
    realtimeModel: f.realtimeModel.trim(),
    realtimeVoice: f.realtimeVoice,
    maxOutputTokens: Number(f.maxTokens) || MAX_TOKENS,
    geminiTextGroundingEnabled: f.searchWithGoogle,
    customHeaders,
    ...key('apiKey', f.key),
    // Not shown for the other providers: left out, the car keeps what it has.
    ...(f.provider === 'openai_compatible' && {
      sttModel: f.sttModel,
      sttBaseUrl: f.sttBaseUrl,
      ttsModel: f.ttsModel,
      ttsVoice: f.ttsVoice,
      ttsInstructions: f.ttsInstructions,
      ttsBaseUrl: f.ttsBaseUrl,
      chatTemperature: f.chatTemperature.trim(),
      ...key('sttApiKey', f.sttKey),
      ...key('ttsApiKey', f.ttsKey),
      searchProvider: f.searchProvider,
      ...(f.searchProvider === 'searxng' && { searchBaseUrl: f.searchBaseUrl }),
      ...(needsSearchKey(f.searchProvider) && key('searchApiKey', f.searchKey)),
    }),
  };
}
