// Car: the assistant's first page: which car this is (item_vehicle_setup_car.xml).
import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { tr } from '@i18n/useT';
import type { Car, HeadUnit } from '@platform/vehicleSetupNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { stockPicture } from '@features/carPicture/stockPicture';
import { modelLabel, say } from '../vehicleSetupText';
import { Page } from './parts';

/** null: the car isn't listed; undefined: nothing chosen yet. */
export type Picked = string | null | undefined;

function Tile({
  id,
  name,
  badge,
  checked,
  onPress,
}: {
  id: string | null;
  name: string;
  badge?: string;
  checked: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      onPress={onPress}
      android_ripple={t.ripple}
      style={[
        styles.tile,
        {
          backgroundColor: t.surfaceContainerHigh,
          borderColor: t.outlineVariant,
        },
      ]}
    >
      <Image
        source={stockPicture(id)}
        resizeMode="contain"
        style={styles.art}
      />
      <Text
        numberOfLines={1}
        style={[m3.labelLarge, styles.name, { color: t.onSurface }]}
      >
        {name}
      </Text>
      <Text style={[m3.labelSmall, styles.badge, { color: t.primary }]}>
        {badge ?? ''}
      </Text>
      {checked && (
        <View style={styles.check}>
          <Icon name="check_circle" color={t.primary} />
        </View>
      )}
    </Pressable>
  );
}

export default function PickCar({
  cars,
  unit,
  picked,
  onPick,
  onNext,
  onCancel,
}: {
  cars: Car[];
  /** undefined while it is being read; null when that failed. */
  unit: HeadUnit | null | undefined;
  picked: Picked;
  onPick: (id: string | null) => void;
  onNext: () => void;
  onCancel: () => void;
}) {
  const { width } = useWindowDimensions();
  const columns = width >= 900 ? 4 : width >= 560 ? 3 : 2;
  const cell = { width: `${100 / columns}%` as const };
  const hint = unit
    ? `${say('detected', {
        value: say(`platform_${unit.platform.toLowerCase()}`),
      })} · ${say('pick_subtitle')}`
    : say(unit === null ? 'pick_subtitle' : 'pick_checking');
  return (
    <Page
      title={say('pick_title')}
      subtitle={hint}
      leave={{ label: tr('common.action_cancel'), onPress: onCancel }}
      next={{
        label: say('next'),
        onPress: onNext,
        disabled: picked === undefined || !unit,
      }}
    >
      <View style={styles.grid}>
        {cars.map(car => (
          <View key={car.id} style={[styles.cell, cell]}>
            <Tile
              id={car.id}
              name={modelLabel(car.id, car.name)}
              badge={
                unit?.modelHint === car.id ? say('detected_badge') : undefined
              }
              checked={picked === car.id}
              onPress={() => onPick(car.id)}
            />
          </View>
        ))}
        <View style={[styles.cell, cell]}>
          <Tile
            id={null}
            name={say('not_listed')}
            badge={say('not_listed_badge')}
            checked={picked === null}
            onPress={() => onPick(null)}
          />
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { padding: 6 },
  tile: { padding: 12, borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  // Without a width, an imported picture takes its own.
  art: { width: '100%', height: 84 },
  name: { marginTop: 8, textAlign: 'center' },
  badge: { marginTop: 2, textAlign: 'center' },
  check: { position: 'absolute', top: 8, end: 8 },
});
