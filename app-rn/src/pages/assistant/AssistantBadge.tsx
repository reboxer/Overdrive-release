// Shared: whether the Assistant can be used (#genAiBadge).
import React from 'react';
import StatusBadge from '@components/feedback/StatusBadge';
import { gt } from './assistantText';
import { useGenAi } from './genAiStore';

export default function AssistantBadge() {
  const { enabled, configured } = useGenAi(s => s.status) ?? {};
  return (
    <StatusBadge
      state={enabled && configured ? 'active' : 'inactive'}
      text={gt(!enabled ? 'off' : configured ? 'ready' : 'setup')}
    />
  );
}
