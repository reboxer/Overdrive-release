// Browser: the car's access code instead of its PIN. Nothing of the app is loaded before there is a
// session. When it ends later, the sign-in lies over the app, so that everything is where it was afterwards.
import React, { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import { apiGet } from '@api/client';
import { getSession, setCookie, useSignIn } from '@platform/auth';
import SignInPage from './web/SignInPage';

/** At the sign-in's own address: where it was opened from, always a page of this car. */
function signInFor(): string | null {
  const { pathname, search, origin } = window.location;
  // .html: only while the classic pages exist (navigation/webLink.ts).
  if (!/^\/login(\.html)?$/.test(pathname)) return null;
  const to = new URL(
    new URLSearchParams(search).get('redirect') ?? '/',
    origin,
  );
  return to.origin === origin && !to.pathname.startsWith('/login')
    ? to.pathname + to.search + to.hash
    : '/';
}

export default function PinGate({ children }: { children: React.ReactNode }) {
  const needed = useSignIn(s => s.needed);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const after = signInFor();
    const open = () =>
      after ? window.location.replace(after) : setOpened(true);
    // Without a session the car is asked first: this waits until the user has signed in. A car that can't be reached
    // is for the pages to say.
    getSession().then(jwt => {
      if (jwt) setCookie(jwt);
      if (jwt && !after) open();
      else apiGet('/status').then(open, open);
    });
  }, []);
  if (!opened) return needed ? <SignInPage /> : null;
  return (
    <>
      {children}
      {/* Over open dialogs and menus too, which are outside the page. */}
      {needed && (
        <Modal visible transparent>
          <SignInPage />
        </Modal>
      )}
    </>
  );
}
