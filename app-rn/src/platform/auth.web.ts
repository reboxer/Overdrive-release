// Browser: the session from signing in with the access code, kept in localStorage like the web pages' session.
import { create } from 'zustand';
import { tr } from '@i18n/useT';

const KEY = 'overdrive_rn_session';
/** Without storage (some private windows) the session lasts for this page only. */
let kept: string | null = null;

/** The car wants a sign-in: its page lies over everything else (app/PinGate). */
export const useSignIn = create<{ needed: boolean }>(() => ({ needed: false }));

export async function getSession(): Promise<string | null> {
  try {
    return localStorage.getItem(KEY) ?? kept;
  } catch {
    return kept;
  }
}

export function setSession(jwt: string | null): void {
  kept = null;
  try {
    if (jwt) localStorage.setItem(KEY, jwt);
    else localStorage.removeItem(KEY);
  } catch {
    kept = jwt;
  }
  if (jwt) useSignIn.setState({ needed: false });
}

/**
 * The car refused this session. A read waits for the user to sign in and then goes on; a change fails, or it would be
 * made whenever somebody signs in.
 */
export async function renewSession(
  refused: string | null,
  reading: boolean,
  signal?: AbortSignal | null,
): Promise<string | null> {
  const now = await getSession();
  // Signed in while this was on its way.
  if (now && now !== refused) return now;
  setSession(null);
  useSignIn.setState({ needed: true });
  if (!reading) throw new Error(tr('login.car_title'));
  await new Promise<void>((done, fail) => {
    const leave = () => {
      stop();
      fail(new DOMException('Aborted', 'AbortError'));
    };
    const stop = useSignIn.subscribe(s => {
      if (s.needed) return;
      stop();
      signal?.removeEventListener('abort', leave);
      done();
    });
    if (signal?.aborted) leave();
    signal?.addEventListener('abort', leave, { once: true });
  });
  return getSession();
}
