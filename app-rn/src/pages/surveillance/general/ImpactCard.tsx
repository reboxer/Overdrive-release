// Shared: noticing a knock on the car.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import { deterrent } from '../survGeneral';
import { useSurv } from '../survStore';
import { type GeneralLink, LinkText, CloudWarning } from './parts';
import { LoaderIcon } from '@components/icons/lucide';

export function ImpactCard({ onOpen }: { onOpen: (l: GeneralLink) => void }) {
  const t = usePageColors();
  const { c, status } = useSurv(
    useShallow(s => ({ c: s.config, status: s.impactStatus })),
  );
  const on = c.impactDetection === true;
  const action = c.impactDeterrentAction || 'silent';
  return (
    <WCard icon={LoaderIcon} title={tr('surveillance.impact_title')}>
      <SwitchRow
        last
        mark="impactDetection"
        name={tr('surveillance.impact_enable')}
        desc={tr('surveillance.impact_enable_desc')}
        value={on}
        onChange={v => deterrent.setImpact('impactDetection', v)}
      />
      <View style={styles.indent}>
        <SettingDesc text={tr('surveillance.impact_delivery_desc')} />
        <View style={styles.links}>
          <LinkText
            text={tr('surveillance.impact_recordings_link')}
            onPress={() => onOpen('recordings')}
          />
          <Text style={{ color: t.onSurfaceVariant }}> · </Text>
          <LinkText
            text={tr('surveillance.impact_history_link')}
            onPress={() => onOpen('notifications')}
          />
        </View>
      </View>
      <SettingRow
        name={tr('surveillance.impact_sensor_status')}
        desc={[status]}
      />
      {on && (
        <>
          <SelectRow
            mark="impactSensitivity"
            name={tr('surveillance.impact_sensitivity')}
            desc={tr('surveillance.impact_sensitivity_desc')}
            value={c.impactSensitivity || 'medium'}
            onChange={v => deterrent.setImpact('impactSensitivity', v)}
            options={[
              {
                value: 'low',
                label: tr('surveillance.impact_sensitivity_low'),
              },
              {
                value: 'medium',
                label: tr('surveillance.impact_sensitivity_medium'),
              },
              {
                value: 'high',
                label: tr('surveillance.impact_sensitivity_high'),
              },
            ]}
          />
          <SelectRow
            last
            mark="impactDeterrentAction"
            name={tr('surveillance.impact_deterrent')}
            desc={tr('surveillance.impact_deterrent_desc')}
            value={action}
            onChange={v => deterrent.setImpact('impactDeterrentAction', v)}
            options={[
              {
                value: 'silent',
                label: tr('surveillance.impact_deterrent_off'),
              },
              {
                value: 'flash_lights',
                label: tr('surveillance.impact_deterrent_flash'),
              },
              {
                value: 'find_car',
                label: tr('surveillance.impact_deterrent_horn'),
              },
            ]}
          />
          {action !== 'silent' && !c.bydCloudEnabled && (
            <CloudWarning
              text={tr('surveillance.impact_deterrent_warning')}
              link={tr('surveillance.impact_deterrent_warning_link')}
              onOpen={() => onOpen('bydCloud')}
            />
          )}
        </>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  indent: { paddingStart: 16, paddingBottom: 12 },
  links: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
});
