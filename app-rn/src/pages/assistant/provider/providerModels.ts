// Shared: each provider's address and suggested models; any other model can be typed in.
import type { Provider } from '@api/endpoints/genAi';

export const PROVIDERS: Provider[] = [
  'openai',
  'anthropic',
  'gemini',
  'openai_compatible',
];

export const DEFAULT_URLS: Record<Provider, string> = {
  openai: 'https://api.openai.com',
  anthropic: 'https://api.anthropic.com',
  gemini: 'https://generativelanguage.googleapis.com',
  openai_compatible: '',
};

export const TEXT_MODELS: Record<Provider, string[]> = {
  openai: ['gpt-5.6-sol', 'gpt-5.6-terra', 'gpt-5.6-luna'],
  anthropic: [
    'claude-fable-5',
    'claude-opus-5',
    'claude-sonnet-5',
    'claude-haiku-4-5',
  ],
  gemini: [
    'gemini-3.8-flash',
    'gemini-3.7-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash',
  ],
  openai_compatible: [],
};

export const VOICE_MODELS: Partial<Record<Provider, string[]>> = {
  openai: ['gpt-realtime-2.1', 'gpt-realtime-2-mini'],
  // The preview is deprecated; it stays so a saved choice keeps its name.
  gemini: ['gemini-3.8-live', 'gemini-3.1-flash-live-preview'],
};

/** Who can speak in a live voice session; the first is the usual one. */
export const VOICES: Partial<Record<Provider, string[]>> = {
  openai: 'marin cedar alloy ash ballad coral echo sage shimmer verse'.split(
    ' ',
  ),
  gemini:
    'Kore Zephyr Puck Charon Fenrir Leda Orus Aoede Callirrhoe Autonoe Enceladus Iapetus Umbriel Algieba Despina Erinome Algenib Rasalgethi Laomedeia Achernar Alnilam Schedar Gacrux Pulcherrima Achird Zubenelgenubi Vindemiatrix Sadachbia Sadaltager Sulafat'.split(
      ' ',
    ),
};
