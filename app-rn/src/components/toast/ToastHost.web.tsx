// Browser: on the body, above open dialogs and full screen pictures, and above the phone's bottom menu.
import React from 'react';
import { createPortal } from 'react-dom';
import { useWebLayout } from '@hooks/useWebLayout';
import { useToastArea } from './toastArea';
import ToastStack from './ToastStack';

export default function ToastHost() {
  const lift = useToastArea(s => s.lift);
  const bottom = useWebLayout() === 'phone' ? 92 : 24;
  return createPortal(
    <ToastStack start={0} bottom={bottom + lift} />,
    document.body,
  );
}
