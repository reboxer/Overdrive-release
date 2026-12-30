// Browser: alerts on this phone: one switch and how many of them, then a test.
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { Severity } from '@api/endpoints/notification';
import { BellIcon } from '@components/icons/lucide';
import { BigQuestion } from '@components/rows/BigChoices';
import { BigCard, MainRow } from '@components/rows/BigRows';
import { tr } from '@i18n/useT';
import type { PushPermission } from '@platform/pushNotifications';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import {
  disable,
  enable,
  loadPush,
  setMinSeverity,
  usePush,
} from '../push/pushStore.web';

const STATE: Record<Exclude<PushPermission, 'granted'>, string> = {
  zrok_required: 'secure',
  unsupported_install: 'install',
  unsupported: 'unsupported',
  denied: 'blocked',
  default: 'off',
};

export default function TopCard() {
  const t = usePageColors();
  const { permission, me, minSeverity, loaded, busy } = usePush(
    useShallow(s => ({
      permission: s.permission,
      me: s.me,
      minSeverity: s.minSeverity,
      loaded: s.loaded,
      busy: s.busy,
    })),
  );
  const [turning, setTurning] = useState<boolean | null>(null);
  useEffect(() => {
    loadPush();
  }, []);

  // On only once the car knows this phone: if that failed, the switch can turn it on again.
  const state =
    !permission || (permission === 'granted' && !loaded)
      ? null
      : permission !== 'granted'
      ? STATE[permission]
      : me
      ? 'on'
      : 'off';
  const on = turning ?? state === 'on';
  const toggle = async (next: boolean) => {
    setTurning(next);
    await (next ? enable() : disable());
    setTurning(null);
  };
  const busyText = turning ? 'busy' : 'busy_off';
  return (
    <BigCard on={state === 'on'}>
      <MainRow
        icon={BellIcon}
        name={tr('notif.simple_phone_title')}
        state={
          turning !== null
            ? tr(`notif.simple_phone_${busyText}`)
            : state
            ? tr(`notif.simple_phone_${state}`)
            : ''
        }
        toggle={{
          value: on,
          disabled: busy || (state !== 'on' && state !== 'off'),
          onChange: toggle,
        }}
      />
      {state === 'on' && (
        <BigQuestion<Severity>
          title={tr('notif.simple_question')}
          options={[
            { value: 'info', label: tr('notif.simple_everything') },
            { value: 'warn', label: tr('notif.simple_important') },
          ]}
          value={minSeverity}
          onChange={setMinSeverity}
        />
      )}
      {state === 'on' && minSeverity === 'critical' && (
        <Text
          style={[
            styles.note,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.body },
          ]}
        >
          {tr('notif.simple_critical_note')}
        </Text>
      )}
    </BigCard>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: -8, paddingHorizontal: 20, paddingBottom: 16 },
});
