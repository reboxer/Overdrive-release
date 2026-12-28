// Browser: sign-in with the car's access code (/auth/status, /auth/token).
import { setSession } from '@platform/auth';
import { apiGet, apiPost } from '@api/client';
import { tr } from '@i18n/useT';

interface AuthStatus {
  deviceId?: string;
}

interface TokenReply {
  success: boolean;
  jwt?: string;
  error?: string;
}

/** Signs in like the web login page: the token is "<deviceId>-<access code>". */
export async function signIn(accessCode: string): Promise<void> {
  const status = await apiGet<AuthStatus>('/auth/status');
  if (!status.deviceId || status.deviceId === 'unknown') {
    throw new Error(tr('login.device_id_missing'));
  }
  const reply = await apiPost<TokenReply>('/auth/token', {
    token: `${status.deviceId}-${accessCode.trim()}`,
  });
  if (!reply.success || !reply.jwt) {
    throw new Error(reply.error || tr('login.invalid_code'));
  }
  setSession(reply.jwt);
}
