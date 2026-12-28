// Shared: getting lost trips back.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useWebTokens } from '@theme/webTokens';
import { tr } from '@i18n/useT';
import { trOr } from '@lib/storageFormat';
import { storage } from '../store/storage';
import { useStorage } from '../store/state';
import { ICON, fs } from './parts';

export function RecoverCard() {
  const t = useWebTokens();
  const r = useStorage(s => s.recover);
  return (
    <WCard icon={ICON.recover} title={tr('trip.recover.title')}>
      <SettingRow
        name={tr('trip.recover.action')}
        desc={tr('trip.recover.desc')}
        last
        control={
          <WButton
            secondary
            label={
              r.running
                ? trOr('trip.recover.scanning', null, 'Scanning…')
                : trOr('trip.recover.button', null, 'Scan & Recover Trips')
            }
            disabled={r.running}
            onPress={() => storage.recoverTrips()}
          />
        }
      />
      {!!r.result && (
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.recoverResult,
            { color: t.onSurfaceVariant, fontSize: fs().label },
          ]}
        >
          {r.result}
        </Text>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  recoverResult: { marginBottom: 12 },
});
