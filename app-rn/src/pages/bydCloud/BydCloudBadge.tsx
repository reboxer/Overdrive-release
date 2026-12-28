// Shared: whether the BYD account is linked (#bydCloudBadge).
import React from 'react';
import { tr } from '@i18n/useT';
import StatusBadge from '@components/feedback/StatusBadge';
import { useCloudStatus } from './bydCloudStore';

export default function BydCloudBadge() {
  const s = useCloudStatus().data;
  const signedOut = !!s?.verified && !!s.signedOutElsewhere;
  return (
    <StatusBadge
      state={s?.verified && !signedOut ? 'active' : 'inactive'}
      text={
        signedOut
          ? tr('byd_cloud.badge_signed_out')
          : tr(
              `surveillance.byd_badge_${
                s?.verified ? 'connected' : s?.configured ? 'saved' : 'not_set'
              }`,
            )
      }
    />
  );
}
