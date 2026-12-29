// Browser: sign-in with the car's access code (/auth/status, /auth/token).
import { setSession } from '@platform/auth';
import { apiGet, apiRaw } from '@api/client';
import { queries } from '@api/queries';
import { tr } from '@i18n/useT';

/** Which car this is, null when it doesn't know yet. */
export async function getDeviceId(): Promise<string | null> {
  const { deviceId } = await apiGet<{ deviceId?: string }>('/auth/status');
  return deviceId && deviceId !== 'unknown' ? deviceId : null;
}

/** Null once signed in, else why not. The token is "<deviceId>-<access code>". */
export async function signIn(
  deviceId: string,
  accessCode: string,
): Promise<string | null> {
  const { data } = await apiRaw<{
    success?: boolean;
    jwt?: string;
    error?: string;
  }>('/auth/token', {
    method: 'POST',
    body: { token: `${deviceId}-${accessCode}` },
  });
  if (!data?.success || !data.jwt)
    return data?.error || tr('login.invalid_code');
  setSession(data.jwt);
  // What failed or got old meanwhile.
  queries.invalidateQueries();
  return null;
}
