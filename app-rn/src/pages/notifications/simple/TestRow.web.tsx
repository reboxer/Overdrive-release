// Browser: sends this phone a test alert, once it gets them.
import React from 'react';
import { CircleCheckBigIcon } from '@components/icons/lucide';
import { BigRow } from '@components/rows/BigRows';
import { tr } from '@i18n/useT';
import { sendTest, usePush } from '../push/pushStore.web';

export default function TestRow() {
  const live = usePush(s => s.permission === 'granted' && !!s.me);
  if (!live) return null;
  return (
    <BigRow
      action
      icon={CircleCheckBigIcon}
      name={tr('notif.simple_test')}
      onPress={sendTest}
    />
  );
}
