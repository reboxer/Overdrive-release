// Browser: the car's access code instead of its PIN (login.html). Nothing of the app is loaded before there is a
// session. When it ends later, the sign-in lies over the app, so that everything is where it was afterwards.
import React, { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import { apiGet } from '@api/client';
import { getSession, useSignIn } from '@platform/auth';
import SignInPage from './web/SignInPage';

export default function PinGate({ children }: { children: React.ReactNode }) {
  const needed = useSignIn(s => s.needed);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const open = () => setOpened(true);
    // Without a session the car is asked first: this waits until the user has signed in. A car that can't be reached
    // is for the pages to say.
    getSession().then(jwt =>
      jwt ? open() : apiGet('/status').then(open, open),
    );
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
