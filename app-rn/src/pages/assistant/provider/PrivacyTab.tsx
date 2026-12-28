// Shared: the Privacy tab: what is kept and sent, local routine learning, and removing the key.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { gt } from '../assistantText';
import { forgetChat } from '../chat/chatStore';
import {
  clearProvider,
  resetRoutines,
  saveRoutineLearning,
  toggleLearnRoutines,
  useGenAi,
} from '../genAiStore';
import { Actions, Facts } from '../parts';
import { ShieldIcon } from '@components/icons/lucide';

export default function PrivacyTab() {
  const t = useWebTokens();
  const { status, learnRoutines, routinesBusy, saving } = useGenAi(
    useShallow(s => ({
      status: s.status,
      learnRoutines: s.learnRoutines,
      routinesBusy: s.routinesBusy,
      saving: s.saving,
    })),
  );
  const fs = sizes.fs.label;
  return (
    <WCard icon={ShieldIcon} title={gt('privacy_title')}>
      {[1, 2, 3, 4, 5, 6].map(n => (
        <View
          key={n}
          style={[
            styles.point,
            n > 1 && { borderTopWidth: 1, borderTopColor: t.hairline },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: t.primary }]} />
          <Text
            style={[
              styles.text,
              {
                color: t.onSurfaceVariant,
                fontSize: fs,
                lineHeight: fs * 1.5,
              },
            ]}
          >
            {gt(`privacy_${n}`)}
          </Text>
        </View>
      ))}
      <SwitchRow
        last
        name={gt('routine_learn_title')}
        desc={gt('routine_learn_desc')}
        value={learnRoutines}
        disabled={!status || !!routinesBusy}
        onChange={toggleLearnRoutines}
      />
      <Facts
        items={[
          [
            gt('runtime_parked'),
            status
              ? gt(
                  status.availableWhileParked
                    ? 'parked_on_off'
                    : 'parked_on_only',
                )
              : '—',
          ],
          [
            gt('runtime_transport'),
            !status
              ? '—'
              : status.transportActive
              ? status.lastNetworkRoute || gt('active')
              : gt('transport_idle'),
          ],
          [
            gt('runtime_proxy'),
            status
              ? gt(status.proxyExpected ? 'proxy_fail_closed' : 'proxy_direct')
              : '—',
          ],
          [gt('runtime_active'), String(status?.activeRequests ?? 0)],
        ]}
      />
      <Actions>
        <WButton
          label={gt(
            routinesBusy === 'save' ? 'saving' : 'routine_save_setting',
          )}
          disabled={!status || !!routinesBusy}
          onPress={saveRoutineLearning}
        />
        <WButton
          secondary
          label={gt(
            routinesBusy === 'reset'
              ? 'routine_resetting'
              : 'routine_reset_btn',
          )}
          disabled={!status || !!routinesBusy}
          onPress={resetRoutines}
        />
        <WButton
          danger
          label={gt('clear')}
          disabled={!status || saving}
          onPress={async () => {
            if (await clearProvider()) forgetChat();
          }}
        />
      </Actions>
    </WCard>
  );
}

const styles = StyleSheet.create({
  point: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  text: { flex: 1 },
});
