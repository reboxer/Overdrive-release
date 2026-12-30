// Browser: the session from signing in with the access code. Kept like the classic pages keep it, so both take the same
// one: in localStorage, and in a cookie for what the browser reads itself (videos, pictures, downloads).
import { create } from 'zustand';
import { tr } from '@i18n/useT';
import { forgetAnswers } from './keptAnswers.web';

const KEY = 'byd_jwt';
const COOKIE = 'byd_session';
const YEAR_S = 365 * 86400;
/** Without storage (some private windows) the session lasts for this page only. */
let kept: string | null = null;

/** The car wants a sign-in: its page lies over everything else (app/PinGate). */
export const useSignIn = create<{ needed: boolean }>(() => ({ needed: false }));

const fromCookie = () =>
  document.cookie
    .split('; ')
    .find(c => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1) || null;

/** Some tunnels drop it, so it is set again now and then. */
export function setCookie(jwt: string | null): void {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE}=${jwt ?? ''}; path=/; max-age=${
    jwt ? YEAR_S : 0
  }; SameSite=Lax${secure}`;
}

export async function getSession(): Promise<string | null> {
  try {
    return localStorage.getItem(KEY) ?? kept ?? fromCookie();
  } catch {
    return kept ?? fromCookie();
  }
}

export function setSession(jwt: string | null): void {
  kept = null;
  setCookie(jwt);
  if (!jwt) forgetAnswers();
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
