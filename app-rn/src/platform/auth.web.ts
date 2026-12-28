// Browser: the session token from sign-in, kept in localStorage like the web pages' session.
const KEY = 'overdrive_rn_session';

/** A browser signs in with the access code. */
export const OWN_SESSION = false;

export async function getSession(): Promise<string | null> {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** The car refused the session: drop it, so the page asks to sign in. */
export async function renewSession(): Promise<string | null> {
  setSession(null);
  return null;
}

export function setSession(jwt: string | null): void {
  try {
    if (jwt) localStorage.setItem(KEY, jwt);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the session lasts for this page only.
  }
}
