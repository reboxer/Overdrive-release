// Shared: whether SafeKeep is on, and whether a storage needs a look (#skBadge).
import React from 'react';
import StatusBadge from '@components/feedback/StatusBadge';
import { needsLook, sk } from '@features/safeKeep/safeKeepText';
import { useSafeKeep } from './safeKeepStore';

export default function SafeKeepBadge() {
  const s = useSafeKeep(state => state.status);
  const bad = s.destinations?.some(needsLook);
  if (!s.enabled)
    return <StatusBadge state="inactive" text={sk('badge_off')} />;
  return (
    <StatusBadge
      state={bad ? 'errored' : 'active'}
      text={sk(bad ? 'badge_attention' : 'badge_on')}
    />
  );
}
