// Shared: formatting the SD card.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { storage } from '../store/storage';
import { useStorage } from '../store/state';
import { CheckRow, fs } from './parts';
import { SdCardSlimIcon } from '@components/icons/lineIcons';

export function SdFormatCard() {
  const t = usePageColors();
  const { sd, known } = useStorage(
    useShallow(s => ({
      sd: s.sd,
      known: s.loaded.settings || s.loaded.trips,
    })),
  );
  if (!known) return null;
  const locked = !sd.eligible || sd.checking || sd.polling;
  return (
    <WCard icon={SdCardSlimIcon} title={tr('storage.sd_format_title')}>
      <SettingRow
        name={tr('storage.sd_format_name')}
        desc={[tr('storage.sd_format_desc'), tr('storage.sd_format_mmc_only')]}
        last
      />
      <InfoNote warning text={tr('storage.sd_format_warning')} />
      <View style={styles.gap12}>
        <CheckRow
          label={tr('storage.sd_format_stop_dvr')}
          value={sd.stopDvr}
          disabled={locked}
          onChange={storage.setStopDvr}
        />
      </View>
      <View style={styles.gap12}>
        <WButton
          danger
          full
          label={tr('storage.sd_format_button')}
          disabled={locked}
          onPress={() => storage.formatSd()}
        />
      </View>
      {!!sd.eligibility && (
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.note,
            { color: t.onSurfaceVariant, fontSize: fs().label },
          ]}
        >
          {sd.eligibility}
        </Text>
      )}
      {sd.retryable && !sd.checking && !sd.polling && (
        <View style={styles.gap8}>
          <WButton
            secondary
            label={tr('storage.sd_format_check_again')}
            onPress={storage.retrySdFormat}
          />
        </View>
      )}
      {!!sd.status && (
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.note,
            { color: t.onSurfaceVariant, fontSize: fs().label },
          ]}
        >
          {sd.status}
        </Text>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  gap8: { marginTop: 8, alignSelf: 'flex-start' },
  gap12: { marginTop: 12 },
  note: { marginTop: 8 },
});
