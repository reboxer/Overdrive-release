// Shared: getting lost trips back.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { storage } from '../store/storage';
import { useStorage } from '../store/state';
import { fs } from './parts';
import { RotateCcwIcon } from '@components/icons/lucide';

export function RecoverCard() {
  const t = usePageColors();
  const r = useStorage(s => s.recover);
  return (
    <WCard icon={RotateCcwIcon} title={tr('trip.recover.title')}>
      <SettingRow
        name={tr('trip.recover.action')}
        desc={tr('trip.recover.desc')}
        last
        control={
          <WButton
            secondary
            label={
              r.running
                ? tr('trip.recover.scanning')
                : tr('trip.recover.button')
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
