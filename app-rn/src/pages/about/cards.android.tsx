// Car: About's cards with values from the car. Each reads its own part of the store, so a change redraws only its card.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { APP } from '@platform/vehicleInfo';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import Card from '@components/cards/Card';
import InfoRows from './InfoRows';
import SegmentedButtons from '@components/buttons/SegmentedButtons';
import M3SwitchRow from '@components/forms/M3SwitchRow';
import {
  setAuto,
  setChannel,
  toggleVin,
  useAbout,
  useUpdateSettings,
} from './aboutStore';
import { useVehicleInfo } from './useVehicleInfo';

/** Android string names, as the classic screen. */
const CHANNEL_DESC = {
  alpha: 'about.settings_update_channel_alpha_desc',
  braveheart: 'about.settings_update_channel_braveheart_desc',
};

const vehicleText = () => ({
  labels: {
    firmware: tr('about.vehicle_firmware_label'),
    dsp: tr('about.vehicle_dsp_label'),
    mcu: tr('about.vehicle_mcu_label'),
    android: tr('about.vehicle_android_label'),
    securityPatch: tr('about.vehicle_security_patch_label'),
    headUnit: tr('about.vehicle_head_unit_label'),
  },
  loading: tr('about.settings_about_vehicle_loading'),
  unavailable: tr('about.settings_about_vehicle_unavailable'),
});

function vinRow(vin: { vin: string; masked: string } | null, shown: boolean) {
  const row = {
    label: tr('about.vehicle_vin_label'),
    hint: tr('about.vehicle_vin_hint'),
  };
  if (!vin)
    return { ...row, value: tr('about.settings_about_vehicle_unavailable') };
  const does = `about.vehicle_vin_${shown ? 'hide' : 'show'}`;
  return {
    ...row,
    value: shown ? vin.vin : vin.masked,
    spoken: shown ? undefined : tr('about.vehicle_vin_hidden_a11y'),
    action: {
      label: tr(does),
      spoken: tr(`${does}_a11y`),
      onPress: toggleVin,
    },
  };
}

export function AppCard() {
  const t = useTheme();
  const sub = { color: t.onSurfaceVariant };
  const version = useAbout(s => s.version);
  return (
    <Card padded style={styles.identity}>
      <View style={styles.brand}>
        <Icon name="sidebar_logo" size={32} color={t.primary} />
        <Text style={[m3.titleLarge, styles.brandName, { color: t.onSurface }]}>
          OverDrive
        </Text>
      </View>
      <View style={[styles.pair, styles.first]}>
        <Text style={[m3.bodyMedium, styles.grow, sub]}>
          {tr('about.version_label')}
        </Text>
        <Text style={[m3.bodyMedium, { color: t.onSurface }]}>{version}</Text>
      </View>
      <View style={[styles.pair, styles.second]}>
        <Text style={[m3.bodyMedium, styles.grow, sub]}>
          {tr('about.package_label')}
        </Text>
        <Text style={[m3.bodyMedium, { color: t.onSurface }]}>{APP.build}</Text>
      </View>
    </Card>
  );
}

export function VehicleCard() {
  const t = useTheme();
  const sub = { color: t.onSurfaceVariant };
  const vehicle = useVehicleInfo(vehicleText());
  const { vin, vinShown } = useAbout(
    useShallow(s => ({ vin: s.vin, vinShown: s.vinShown })),
  );
  return (
    <Card padded style={styles.gap}>
      <View style={styles.brand}>
        <Icon name="directions_car" size={24} color={t.primary} />
        <View style={styles.headCopy}>
          <Text style={[m3.titleMedium, { color: t.onSurface }]}>
            {tr('about.settings_about_vehicle_title')}
          </Text>
          <Text style={[m3.bodySmall, styles.headSub, sub]}>
            {tr('about.vehicle_subtitle')}
          </Text>
        </View>
      </View>
      <View style={[styles.divider, { backgroundColor: t.outlineVariant }]} />
      <InfoRows rows={[...vehicle.rows, vinRow(vin, vinShown)]} />
    </Card>
  );
}

export function UpdateCard() {
  const t = useTheme();
  const sub = { color: t.onSurfaceVariant };
  const { channel = null, auto = null } = useUpdateSettings() ?? {};
  const savingAuto = useAbout(s => s.savingAuto);
  return (
    <Card padded style={styles.gap}>
      <Text style={[m3.titleMedium, { color: t.onSurface }]}>
        {tr('about.settings_update_channel_title')}
      </Text>
      <View style={styles.toggle}>
        <SegmentedButtons
          options={[
            {
              key: 'alpha',
              label: tr('about.settings_update_channel_alpha'),
            },
            {
              key: 'braveheart',
              label: tr('about.settings_update_channel_braveheart'),
            },
          ]}
          value={channel}
          disabled={!channel}
          onChange={setChannel}
        />
      </View>
      <Text style={[m3.bodySmall, styles.channelDesc, sub]}>
        {tr(CHANNEL_DESC[channel ?? 'alpha'])}
      </Text>
      <View style={styles.switch}>
        <M3SwitchRow
          label={tr('about.settings_auto_update_title')}
          value={auto === true}
          disabled={auto === null || savingAuto}
          onChange={setAuto}
        />
      </View>
      <Text style={[m3.bodySmall, styles.autoDesc, sub]}>
        {tr('about.settings_auto_update_desc')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  identity: { marginBottom: 20 },
  gap: { marginBottom: 12 },
  brand: { flexDirection: 'row', alignItems: 'center' },
  brandName: { marginStart: 16 },
  grow: { flex: 1 },
  pair: { flexDirection: 'row' },
  first: { marginTop: 20 },
  second: { marginTop: 6 },
  headCopy: { flex: 1, marginStart: 16 },
  headSub: { marginTop: 2 },
  divider: { height: 1, marginTop: 16 },
  toggle: { marginTop: 12 },
  channelDesc: { marginTop: 10 },
  switch: { marginTop: 16 },
  autoDesc: { marginTop: 4 },
});
