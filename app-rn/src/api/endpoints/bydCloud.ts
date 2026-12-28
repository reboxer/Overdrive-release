// Shared: /api calls for the BYD account. The car never returns the password or the PIN.
import { apiChange, apiGet } from '@api/client';

export interface CloudPush {
  connected?: boolean;
  /** Seconds since the last one; -1 before the first. */
  lastMessageAge?: number;
  lockState?: string;
  socPercent?: number;
  chargingState?: string;
  cloudDataMerge?: boolean;
}

export interface BydCloudStatus {
  configured?: boolean;
  verified?: boolean;
  /** The BYD app signed in with this account, which ends OverDrive's session. */
  signedOutElsewhere?: boolean;
  username?: string;
  vin?: string;
  countryCode?: string;
  region?: string;
  cloudPush?: CloudPush;
}

export interface BydCloudAccount {
  username: string;
  region: string;
  countryCode: string;
  language: string;
  /** Left out, the stored ones stay. */
  password?: string;
  controlPin?: string;
}

export async function getBydCloud(): Promise<BydCloudStatus> {
  const r = await apiGet<{ success?: boolean; status?: BydCloudStatus }>(
    '/api/bydcloud/status',
  );
  if (!r?.success || !r.status) throw new Error();
  return r.status;
}

/** Signs in with BYD, which can take most of a minute. */
export const setUpBydCloud = (account: BydCloudAccount, signal: AbortSignal) =>
  apiChange<{ vin: string }>('POST', '/api/bydcloud/setup', account, signal);

/** Flashes the car's lights through the cloud. */
export const testBydCloud = (signal: AbortSignal) =>
  apiChange('POST', '/api/bydcloud/test', { action: 'flash_lights' }, signal);

export const signInBydCloudAgain = () =>
  apiChange<{ message: string }>('POST', '/api/bydcloud/signin-again');

export const setCloudDataMerge = (cloudDataMerge: boolean) =>
  apiChange('POST', '/api/bydcloud/settings', { cloudDataMerge });

export const clearBydCloud = () => apiChange('POST', '/api/bydcloud/clear');
