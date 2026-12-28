// Shared: what automations may not do while the car is moving.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { GUARDS } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import InfoNote from '@components/feedback/InfoNote';
import WCard from '@components/cards/WCard';
import {
  switchGuard,
  useAutomations,
} from '@features/automations/automationsStore';
import { SwitchRow } from '@components/rows/controlRows';

const say = (key: string) => tr(`automation.safety_${key}`);
/** doorLocks → door_locks */
const textKey = (guard: string) =>
  guard.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);

export default function SafetyTab() {
  const { settings, failed, busy } = useAutomations(
    useShallow(s => ({ settings: s.settings, failed: s.failed, busy: s.busy })),
  );
  return (
    <WCard title={say('title')}>
      <InfoNote warning text={say('warning')} />
      {settings ? (
        GUARDS.map(g => (
          <SwitchRow
            key={g}
            name={say(textKey(g))}
            desc={[say(`${textKey(g)}_desc`)]}
            value={settings.guards[g]}
            disabled={busy}
            onChange={on => switchGuard(g, on)}
          />
        ))
      ) : (
        <InfoNote
          warning={failed.settings}
          text={say(failed.settings ? 'unavailable' : 'loading')}
        />
      )}
      <InfoNote text={say('always_on')} />
    </WCard>
  );
}
