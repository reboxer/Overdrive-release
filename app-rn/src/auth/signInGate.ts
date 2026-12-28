// Shared: whether the car wants a sign-in first. Pages then show the sign-in card in place of their content.
import { create } from 'zustand';
import { SignInRequired } from '@api/client';

export const useSignInGate = create<{ needed: boolean }>(() => ({
  needed: false,
}));

/** True when the page now asks to sign in, so the caller has nothing more to report. */
export function askedToSignIn(e: unknown): boolean {
  if (!(e instanceof SignInRequired)) return false;
  useSignInGate.setState({ needed: true });
  return true;
}

export const signedIn = () => useSignInGate.setState({ needed: false });
