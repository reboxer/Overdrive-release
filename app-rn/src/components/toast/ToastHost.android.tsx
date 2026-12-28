// Car: over the page and its dialogs, beside the rail. Native code sends its messages here too (core/AppToasts.kt).
import React, { useEffect } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { words, type AppText } from '@i18n/appText';
import { showToast } from '@platform/toast';
import { useToastArea } from './toastArea';
import type { ToastKind } from './ToastDot';
import ToastStack from './ToastStack';

const hearNative = () => {
  const sub = DeviceEventEmitter.addListener(
    'OverDriveToast',
    ({ text, kind }: { text: AppText; kind: ToastKind }) =>
      showToast(words(text), kind),
  );
  return () => sub.remove();
};

export default function ToastHost() {
  const { start, lift } = useToastArea(
    useShallow(s => ({ start: s.start, lift: s.lift })),
  );
  useEffect(hearNative, []);
  return <ToastStack start={start} bottom={24 + lift} />;
}
