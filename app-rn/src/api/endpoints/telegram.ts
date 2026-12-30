// Shared: /api calls for the Telegram bot: its setup and which messages it sends.
import { apiChange, apiGet, apiPost } from '@api/client';

export type TelegramPref =
  | 'criticalAlerts'
  | 'connectivityUpdates'
  | 'motionText'
  | 'videoUploads'
  | 'splitLargeVideos'
  | 'tyreAlerts'
  | 'loginAlerts'
  | 'parkingMessages'
  | 'autoStartAccOff';

export interface TelegramStatus extends Partial<Record<TelegramPref, boolean>> {
  success?: boolean;
  /** A bot token is stored. */
  configured?: boolean;
  /** Someone sent the bot the PIN. */
  paired?: boolean;
  botUsername?: string;
  botFirstName?: string;
  ownerChatId?: number;
  ownerUsername?: string;
  ownerFirstName?: string;
  /** The Background services switch keeps the bot running, whatever autoStartAccOff says. */
  daemonAlwaysOn?: boolean;
  pendingPin?: string;
  pendingPinExpiresAt?: number;
}

export async function getTelegram(): Promise<TelegramStatus> {
  const r = await apiGet<TelegramStatus>('/api/telegram/status');
  if (!r?.success) throw new Error();
  return r;
}

export interface TelegramReply {
  success?: boolean;
  error?: string;
}

/** Only the fields sent change. */
export const saveTelegramPrefs = (
  change: Partial<Record<TelegramPref, boolean>>,
) => apiPost<TelegramReply>('/api/telegram/preferences', change);

export type SurvTelegramField =
  | 'telegramSendStartPing'
  | 'telegramNotices'
  | 'telegramAlerts'
  | 'telegramCritical';
export type SurvTelegram = Partial<Record<SurvTelegramField, boolean>>;

/** The parts of the surveillance settings that decide what Telegram gets. */
export async function getSurvTelegram(): Promise<SurvTelegram> {
  const r = await apiGet<{ success?: boolean; config?: SurvTelegram }>(
    '/api/surveillance/config',
  );
  if (!r?.success || !r.config) throw new Error();
  return r.config;
}

export const saveSurvTelegram = (change: SurvTelegram) =>
  apiPost<TelegramReply>('/api/surveillance/config', change);

/** Checks the token with Telegram, stores it and starts the bot. */
export const connectTelegram = (token: string) =>
  apiChange('POST', '/api/telegram/token', { token });

/** A one-time PIN the owner sends to the bot. */
export const newTelegramPin = () =>
  apiChange<{ pin: string; expiresAt: number }>('POST', '/api/telegram/pin');

export const unpairTelegram = () =>
  apiChange('POST', '/api/telegram/owner/clear');

/** Removes the token, the paired account and the preferences. */
export const clearTelegram = () => apiChange('POST', '/api/telegram/clear');
