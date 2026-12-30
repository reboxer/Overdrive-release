// Browser: on the body, above open dialogs and full screen pictures, and above the phone's bottom menu.
import React from 'react';
import { createPortal } from 'react-dom';
import { useWebLayout } from '@hooks/useWebLayout';
import { useShallow } from 'zustand/react/shallow';
import { useToastArea } from './toastArea';
import ToastStack from './ToastStack';

export default function ToastHost() {
  const { lift, top } = useToastArea(
    useShallow(s => ({ lift: s.lift, top: s.top })),
  );
  const bottom = useWebLayout() === 'phone' ? 92 : 24;
  return createPortal(
    <ToastStack start={0} bottom={bottom + lift} top={top} />,
    document.body,
  );
}
