// Shared: whether Muse may connect at all, and whether it may control the car.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { museApi, type MuseStatus } from '@api/endpoints/muse';
import { showToast } from '@platform/toast';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import InfoNote from '@components/feedback/InfoNote';
import { ShieldIcon } from '@components/icons/lucide';
import { SwitchRow } from '@components/rows/controlRows';
import { canControl, say, tokensOf } from '@features/muse/museText';
import { attempt, showStatus } from '@features/muse/useMuse';

type Which = 'enabled' | 'allowControl';
const DONE: Record<Which, string> = {
  enabled: 'enabled',
  allowControl: 'control',
};

export default function AccessCard({
  status,
  toTokens,
}: {
  status: MuseStatus | null;
  toTokens: () => void;
}) {
  const [busy, setBusy] = useState<Which | null>(null);
  const { enabled = false, allowControl = false, lockOn } = status ?? {};
  const tokens = tokensOf(status);

  const set = async (which: Which, on: boolean) => {
    setBusy(which);
    const saved = await attempt(
      () =>
        museApi.save(
          which === 'enabled' ? { enabled: on } : { allowControl: on },
        ),
      'save_failed',
    );
    if (saved) {
      await showStatus(s => ({ ...s, [which]: on, ...saved }));
      showToast(say(`${DONE[which]}_${on ? 'on' : 'off'}`), 'success');
    }
    setBusy(null);
  };
  return (
    <WCard icon={ShieldIcon} title={say('access_title')}>
      <SwitchRow
        name={say('enabled_name')}
        desc={say('enabled_desc')}
        value={busy === 'enabled' ? !enabled : enabled}
        disabled={!status || busy !== null}
        onChange={on => set('enabled', on)}
      />
      <SwitchRow
        last
        name={say('control_name')}
        desc={[
          say('control_desc'),
          status && !enabled && !allowControl && say('control_off_hint'),
        ]}
        value={busy === 'allowControl' ? !allowControl : allowControl}
        // With Muse switched off it can still be turned off, never on.
        disabled={!status || busy !== null || (!enabled && !allowControl)}
        onChange={on => set('allowControl', on)}
      />
      {allowControl && !tokens.some(canControl) && (
        <>
          <InfoNote
            warning
            text={say(
              tokens.length ? 'no_control_token' : 'no_control_token_none',
            )}
          />
          <View style={styles.start}>
            <WButton
              secondary
              label={say('no_control_token_link')}
              onPress={toTokens}
            />
          </View>
        </>
      )}
      {lockOn && <InfoNote text={say('lock_note')} />}
    </WCard>
  );
}

const styles = StyleSheet.create({
  start: { flexDirection: 'row', marginTop: 10 },
});
