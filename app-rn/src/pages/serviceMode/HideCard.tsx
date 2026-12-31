// Shared: hiding OverDrive itself for the visit, and what goes on working meanwhile.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Keep } from '@api/endpoints/serviceMode';
import WCard from '@components/cards/WCard';
import InfoNote from '@components/feedback/InfoNote';
import { SwitchRow } from '@components/rows/controlRows';
import ExitKeys from './ExitKeys';
import { changeHide, useHide } from './hideStore';
import { say } from './texts';
import { EyeOffIcon } from '@components/icons/lucide';

const KEPT: (keyof Keep)[] = ['dashcam', 'cabin_audio', 'alerts'];
const SEEN = ['settings', 'recordings', 'notifications'];

export default function HideCard() {
  const { on, keep } = useHide(useShallow(s => ({ on: s.on, keep: s.keep })));
  return (
    <WCard icon={EyeOffIcon} title={say('hide_title')}>
      <SwitchRow
        name={say('hide_toggle')}
        desc={say('hide_desc')}
        last={!on}
        value={on}
        onChange={value => changeHide({ on: value })}
      />
      {on && (
        <>
          {KEPT.map(k => (
            <SwitchRow
              key={k}
              name={say(`hide_keep_${k}`)}
              desc={say(`hide_keep_${k}_desc`)}
              value={keep[k]}
              onChange={value => changeHide({ keep: { [k]: value } })}
            />
          ))}
          <ExitKeys />
          <InfoNote
            text={[
              say('hide_still_visible'),
              ...SEEN.map(k => `• ${say(`hide_still_${k}`)}`),
            ].join('\n')}
          />
        </>
      )}
    </WCard>
  );
}
