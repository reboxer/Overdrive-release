// Shared: /api/voice calls: the hands-free voice assistant.
import { apiRaw } from '@api/client';

const API = '/api/voice';

export type VoiceMode = 'local' | 'hybrid' | 'genai';

interface TrainedVoice {
  id: string;
  name?: string;
  trainedAt?: number;
  music?: boolean;
  /** false: trained before the car could tell voices apart. */
  match?: boolean;
}

export interface VoiceConfig {
  enabled: boolean;
  mode: VoiceMode;
  sensitivity: 'low' | 'normal' | 'high';
  /** 0: off. */
  followUpSeconds: number;
  endOfSpeechPatience?: 'quick' | 'normal' | 'relaxed';
  audioChannel: 'media' | 'navigation' | 'voice';
  commandLanguage?: string;
  speaksAs?: 'unspecified' | 'male' | 'female';
  micSource?: string;
  shareVehicleState?: boolean;
  shareLocationWithAi?: boolean;
  wakeWord?: boolean;
  pauseMediaWhileListening?: boolean;
  resumeMediaAfterListening?: boolean;
  realtimeDirectFallback?: boolean;
  personalWake?: {
    trained?: boolean;
    maxVoices?: number;
    voices?: TrainedVoice[];
  };
}

export interface VoiceStatus {
  config?: VoiceConfig;
  genai?: { ready?: boolean; reason?: string };
  runtime?: {
    state?: string;
    wakeModelPresent?: boolean;
    localEnginePresent?: boolean;
    lastWakeAt?: number;
    counters?: {
      wakes?: number;
      localHits?: number;
      cloudTurns?: number;
      failures?: number;
    };
    engine?: { maxLagMs?: number; lagMs?: number; dropsPerMin?: number };
    echo?: { state?: string; erleDb?: number; belowNoise?: boolean };
    message?: string;
    enroll?: {
      id: string;
      state?: 'recording' | 'processing' | 'saved' | 'failed';
      take?: number;
      takes?: number;
      reason?: string;
    };
  };
}

export class VoiceError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const { ok, data } = await apiRaw<T & { success?: boolean; code?: string }>(
    path,
    { method: body === undefined ? 'GET' : 'POST', body },
  );
  if (!ok || !data || data.success === false)
    throw new VoiceError(data?.code ?? '');
  return data;
}

export const getVoiceStatus = () => call<VoiceStatus>(`${API}/status`);

/** Returns the whole configuration. */
export const saveVoice = (patch: Partial<VoiceConfig>) =>
  call<VoiceConfig>(`${API}/config`, patch);

/** Starts a training on the car; its progress comes with the status, under the same id. */
export const trainVoice = (music: boolean, name: string) =>
  call<{ id?: string }>(`${API}/enroll`, { action: 'start', music, name });

export const forgetVoice = (voice: string) =>
  call(`${API}/enroll`, { action: 'forget', voice });

export const forgetAllVoices = () => call(`${API}/enroll`, { action: 'clear' });
