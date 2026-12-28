// Shared: whether SafeKeep is on, and whether a storage needs a look (#skBadge).
import React from 'react';
import StatusBadge from '@components/feedback/StatusBadge';
import { sk } from './safeKeepText';
import { useSafeKeep } from './safeKeepStore';

export default function SafeKeepBadge() {
  const s = useSafeKeep(state => state.status);
  const bad = s.destinations?.some(
    d => d.state === 'needs_auth' || d.state === 'quota_full',
  );
  if (!s.enabled)
    return <StatusBadge state="inactive" text={sk('badge_off')} />;
  return (
    <StatusBadge
      state={bad ? 'errored' : 'active'}
      text={sk(bad ? 'badge_attention' : 'badge_on')}
    />
  );
}
