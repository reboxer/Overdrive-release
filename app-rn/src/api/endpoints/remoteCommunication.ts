// Shared: /api/communicate: what can be used right now, the voice level, and messages on the car's screen.
import { apiChange, apiGet, apiRaw } from '@api/client';
import { clamp } from '@lib/values';

export interface CommunicateStatus {
  /** False when the car doesn't answer at all. */
  reachable: boolean;
  online?: boolean;
  /** off, on, unknown or unreachable. */
  carState?: string;
  audioReady?: boolean;
  audioState?: string;
  audioReason?: string;
  audioGuidance?: string;
  listenerReady?: boolean;
  listenerState?: string;
  listenerReason?: string;
  messagesReady?: boolean;
  messageState?: string;
  messageReason?: string;
  messageGuidance?: string;
}

export interface VoiceLevel {
  outputLevel: number;
  outputLevelOverrideEnabled: boolean;
}

export interface CarMessage {
  kind: 'toast' | 'dialog';
  message: string;
  severity: string;
  position: string;
  duration: string;
}

export const getCommunicateStatus = (signal?: AbortSignal) =>
  apiGet<CommunicateStatus>('/api/communicate/status', signal);

/** Good for one listen: a browser's live connection can't answer the car's question for the PIN. */
export const getListenTicket = () =>
  apiChange<{ ticket: string }>('POST', '/api/communicate/listen-ticket');

function checked(v: Partial<VoiceLevel> | null): VoiceLevel {
  if (typeof v?.outputLevel !== 'number') throw new Error('no voice level');
  return {
    outputLevel: clamp(v.outputLevel, 0, 100),
    outputLevelOverrideEnabled: v.outputLevelOverrideEnabled === true,
  };
}
export const getVoiceLevel = async () =>
  checked(await apiGet<VoiceLevel>('/api/communicate/settings'));
export async function saveVoiceLevel(level: VoiceLevel): Promise<VoiceLevel> {
  const r = await apiRaw<VoiceLevel>('/api/communicate/settings', {
    method: 'POST',
    body: level,
  });
  if (!r.ok) throw new Error('not saved');
  return checked(r.data);
}

/** Answers once the message was on the screen, or could not be. */
export async function sendCarMessage(message: CarMessage) {
  const r = await apiRaw<{
    status: string;
    /** Shown as a toast, as the car was moving. */
    downgraded?: boolean;
    reason?: string;
  }>('/api/communicate/message', { method: 'POST', body: message });
  return { ...r.data, displayed: r.ok && r.data?.status === 'displayed' };
}
