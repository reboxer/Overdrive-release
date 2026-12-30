// Browser: Face ID or fingerprint through the browser's passkeys, in the car's text form (auth.js).
import { tr } from '@i18n/useT';
import {
  closeDialog,
  showDialog,
  subscribeDialogs,
} from '@components/dialog/dialog';
import type { CanConfirm, NewPasskey, StepUpRequest } from './passkeyTypes';

type Json = Record<string, any>;

const encode = (data: ArrayBuffer | string): string => {
  const bytes =
    typeof data === 'string'
      ? new TextEncoder().encode(data)
      : new Uint8Array(data);
  let text = '';
  bytes.forEach(b => (text += String.fromCharCode(b)));
  return btoa(text)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/[=]+$/, '');
};
const decode = (text: string): ArrayBuffer => {
  const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0)).buffer;
};
const decodeIds = (list: unknown) =>
  Array.isArray(list)
    ? list.map(
        (c: Json) =>
          ({ ...c, id: decode(c.id) } as PublicKeyCredentialDescriptor),
      )
    : undefined;

export const canConfirm: CanConfirm = Object.assign(
  () =>
    !!window.PublicKeyCredential &&
    typeof navigator.credentials?.get === 'function',
  { secure: window.isSecureContext },
);

const TITLES = [
  'unlock',
  'trunkOpen',
  'powerOff',
  'powerOn',
  'run',
  'config',
  'settings',
  'screenControl',
  'keyInject',
  'backup',
  'muse',
];
/** Their titles are general, so the car's own words say what it is. */
const DESCRIBED = [
  'run',
  'config',
  'settings',
  'screenControl',
  'keyInject',
  'cabinAudio',
  'storage',
  'muse',
];
/** The car keeps its question for two minutes. */
const LAPSE_MS = 115000;

async function ask(gate: string, description: string): Promise<boolean> {
  let key = 0;
  const open = showDialog({
    title: tr(`stepup.confirm_${TITLES.includes(gate) ? gate : 'generic'}`),
    message: DESCRIBED.includes(gate) && description ? description : undefined,
    actions: [
      { id: 'cancel', label: tr('stepup.cancel') },
      { id: 'ok', label: tr('stepup.confirm_button'), primary: true },
    ],
  });
  subscribeDialogs(all => (key = key || all[all.length - 1]?.key || 0))();
  const lapse = setTimeout(() => closeDialog(key, null), LAPSE_MS);
  const id = await open;
  clearTimeout(lapse);
  return id === 'ok';
}

/** The signed answer for the car, or null when it was cancelled. The prompt needs the tap on the dialog's button. */
export async function confirmWithPasskey(
  info: StepUpRequest,
): Promise<string | null> {
  if (!(await ask(info.gate ?? '', (info.description ?? '').trim())))
    return null;
  const pk = info.publicKey as Json;
  const cred = (await navigator.credentials.get({
    publicKey: {
      ...pk,
      challenge: decode(pk.challenge),
      allowCredentials: decodeIds(pk.allowCredentials),
    },
  })) as PublicKeyCredential;
  const r = cred.response as AuthenticatorAssertionResponse;
  return encode(
    JSON.stringify({
      challengeId: info.challengeId,
      id: encode(cred.rawId),
      clientDataJSON: encode(r.clientDataJSON),
      authenticatorData: encode(r.authenticatorData),
      signature: encode(r.signature),
      userHandle: r.userHandle ? encode(r.userHandle) : '',
    }),
  );
}

export const HOST = window.location.hostname;
export const phoneName = () =>
  /iPhone|iPad|Android/.exec(navigator.userAgent)?.[0] ?? '';

export function canCreate(): boolean {
  const made = window.AuthenticatorAttestationResponse?.prototype;
  return (
    !!window.PublicKeyCredential &&
    typeof navigator.credentials?.create === 'function' &&
    typeof made?.getPublicKey === 'function' &&
    typeof made.getAuthenticatorData === 'function' &&
    typeof made.getPublicKeyAlgorithm === 'function'
  );
}

/** Must be called straight from a tap: the browser's prompt needs one. */
export async function createPasskey(
  options: Record<string, unknown>,
): Promise<NewPasskey> {
  const pk = options as Json;
  const cred = (await navigator.credentials.create({
    publicKey: {
      ...pk,
      challenge: decode(pk.challenge),
      user: { ...pk.user, id: decode(pk.user.id) },
      excludeCredentials: decodeIds(pk.excludeCredentials),
    } as PublicKeyCredentialCreationOptions,
  })) as PublicKeyCredential;
  const r = cred.response as AuthenticatorAttestationResponse;
  const publicKey = r.getPublicKey();
  if (!publicKey) throw new DOMException('No key', 'NotSupportedError');
  return {
    id: encode(cred.rawId),
    clientDataJSON: encode(r.clientDataJSON),
    authenticatorData: encode(r.getAuthenticatorData()),
    publicKey: encode(publicKey),
    publicKeyAlgorithm: r.getPublicKeyAlgorithm(),
  };
}
