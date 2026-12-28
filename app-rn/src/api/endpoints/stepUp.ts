// Shared: /api calls for the Face ID or fingerprint lock on remote actions.
import { apiRaw } from '@api/client';

const API = '/api/stepup';

export const STEP_UP_ACTIONS = [
  'unlock',
  'trunkOpen',
  'powerOff',
  'powerOn',
] as const;
export type StepUpAction = (typeof STEP_UP_ACTIONS)[number];

export interface StepUpPhone {
  id: string;
  label?: string;
  rpId?: string;
  createdAt?: number;
  lastUsedAt?: number;
}
export interface StepUpStatus {
  enabled: boolean;
  actions: Partial<Record<StepUpAction, boolean>>;
  credentials: StepUpPhone[];
  caller: {
    inCar?: boolean;
    lan?: boolean;
    remote?: boolean;
    canPair?: boolean;
    canRegister?: boolean;
  };
  remoteAdbOn?: boolean;
  remoteViewActive?: boolean;
}
interface Pairing {
  pairingId?: string;
  state?: string;
  code?: string;
  expiresAt?: number;
}
/** What the browser's passkey prompt is given, still in the car's text form. */
interface Registration {
  registrationId?: string;
  publicKey?: Record<string, unknown>;
}

/** status 0: the car didn't answer. */
export interface StepUpReply<T> {
  ok: boolean;
  status: number;
  data:
    | (Partial<T> & { code?: string; error?: string; message?: string })
    | null;
}

async function call<T>(
  path: string,
  method: 'GET' | 'POST' | 'DELETE' = 'GET',
  body?: object,
): Promise<StepUpReply<T>> {
  try {
    const { ok, status, data } = await apiRaw<
      StepUpReply<T>['data'] & { success?: boolean }
    >(API + path, { method, body });
    return { ok: ok && !!data && data.success !== false, status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

export const getStepUp = () => call<StepUpStatus>('/status');
export const saveStepUp = (change: {
  enabled?: boolean;
  actions?: StepUpStatus['actions'];
}) => call<StepUpStatus>('/settings', 'POST', change);
export const removePhone = (id: string) =>
  call<StepUpStatus>(`/credentials/${encodeURIComponent(id)}`, 'DELETE');

export const startPairing = () => call<Pairing>('/pairing/start', 'POST', {});
export const readPairing = (id: string) =>
  call<Pairing>(`/pairing/${encodeURIComponent(id)}`);
export const endPairing = (id: string) =>
  call<object>(`/pairing/${encodeURIComponent(id)}`, 'DELETE');

export const startRegistration = (body: {
  code: string;
  rpId: string;
  label: string;
}) => call<Registration>('/register/options', 'POST', body);
export const finishRegistration = (body: object) =>
  call<StepUpStatus>('/register/finish', 'POST', body);
