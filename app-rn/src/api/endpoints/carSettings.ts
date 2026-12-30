import { apiGet } from '../client';

interface CarSettingsReply {
  /** null: never set in the car. */
  clock24h?: boolean | null;
  screenshotPrivacyMode?: boolean;
}

export const getCarSettings = (signal?: AbortSignal) =>
  apiGet<CarSettingsReply>('/status', signal);
