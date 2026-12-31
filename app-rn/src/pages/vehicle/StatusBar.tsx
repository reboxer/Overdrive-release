// Shared: over the car: locked or not, how it is drawn, and the BYD account.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { showDialog } from '@components/dialog/dialog';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import Popover from '@components/buttons/Popover';
import { askColor } from './ColorDialog';
import MenuButton from './MenuButton';
import {
  INTERIORS,
  PAINTS,
  pickColor,
  pickInterior,
  pickModel,
  setThreeD,
  useModel,
} from './stores/modelStore';
import { SURROUND } from './stores/surround';
import { askForCloud, useVehicle } from './stores/vehicleStore';
import { SeatSideIcon } from '@components/icons/lineIcons';
import {
  BoxIcon,
  ChevronDownIcon,
  GlobeIcon,
  PlusIcon,
} from '@components/icons/lucide';

const say = (key: string) => tr(`vehicle.${key}`);
const car = sizes.button.height > 48;
const HEIGHT = car ? 56 : 48;
const SWATCH = car ? 36 : 32;

function Pill({
  dot,
  partial,
  text,
  onPress,
}: {
  dot: string;
  /** Only the driver's door is known. */
  partial?: boolean;
  text: string;
  onPress?: () => void;
}) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.pill, { backgroundColor: t.tileRaised }]}
    >
      <View
        style={[
          styles.dot,
          partial
            ? { borderWidth: 2, borderColor: dot }
            : { backgroundColor: dot },
        ]}
      />
      <Text
        numberOfLines={1}
        style={[styles.text, styles.shrink, { color: t.onSurface }]}
      >
        {text}
      </Text>
    </Pressable>
  );
}

function LockPill() {
  const t = usePageColors();
  const { locked, lockScope } = useVehicle(
    useShallow(s => ({ locked: s.locked, lockScope: s.lockScope })),
  );
  const whole = lockScope === 'vehicle';
  const word = locked ? 'locked' : 'unlocked';
  return (
    <Pill
      dot={locked === null ? t.outline : locked ? t.online : t.warning}
      partial={locked !== null && !whole}
      text={say(
        locked === null
          ? 'tyre_no_data'
          : lockScope === 'driver_door'
          ? `driver_door_${word}`
          : word,
      )}
    />
  );
}

function CloudPill() {
  const t = usePageColors();
  const cloud = useVehicle(s => s.cloud);
  return (
    <Pill
      dot={
        {
          connected: t.online,
          not_configured: t.outline,
          unavailable: t.bad,
          checking: t.warning,
        }[cloud]
      }
      text={say(cloud === 'checking' ? 'checking' : `cloud_${cloud}`)}
      onPress={cloud === 'not_configured' ? askForCloud : undefined}
    />
  );
}

function Swatches() {
  const t = usePageColors();
  const { color, interior } = useModel(
    useShallow(s => ({
      color: s.color,
      interior: s.interior,
    })),
  );
  const known = PAINTS.some(p => p.hex === color.toUpperCase());
  const ring = (on: boolean) => [
    styles.ring,
    { borderColor: on ? t.primary : 'transparent' },
  ];
  return (
    <View style={[styles.group, { backgroundColor: t.tileRaised }]}>
      {PAINTS.map(p => (
        <Pressable
          key={p.hex}
          accessibilityRole="button"
          accessibilityLabel={say(p.key)}
          accessibilityState={{ selected: p.hex === color.toUpperCase() }}
          onPress={() => pickColor(p.hex)}
          style={ring(p.hex === color.toUpperCase())}
        >
          <View
            style={[
              styles.swatch,
              { backgroundColor: p.hex, borderColor: t.outlineVariant },
            ]}
          />
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={say('color_custom')}
        onPress={async () => {
          const hex = await askColor(
            say('color_custom'),
            color,
            PAINTS.map(p => ({ hex: p.hex, name: say(p.key) })),
          );
          if (hex) pickColor(hex);
        }}
        style={ring(!known)}
      >
        <View
          style={[
            styles.swatch,
            styles.dashed,
            { borderColor: t.outline },
            !known && { backgroundColor: color },
          ]}
        >
          <LineIcon icon={PlusIcon} size={16} color={t.onSurfaceVariant} />
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={say('interior_title')}
        onPress={async () => {
          const id = await showDialog({
            title: say('interior_title'),
            message: say('interior_hint'),
            items: INTERIORS.map(i => ({
              id: i.hex || 'own',
              label: say(i.key),
              swatch: i.hex,
            })),
            selectedItem: interior.toUpperCase() || 'own',
            actions: [{ id: 'close', label: tr('common.close') }],
          });
          if (id && id !== 'close') pickInterior(id === 'own' ? '' : id);
        }}
        style={ring(false)}
      >
        <View
          style={[
            styles.swatch,
            { borderColor: t.outline },
            !!interior && { backgroundColor: interior },
          ]}
        >
          <LineIcon
            icon={SeatSideIcon}
            size={16}
            color={interior ? '#FFFFFF' : t.onSurfaceVariant}
          />
        </View>
      </Pressable>
    </View>
  );
}

function ModelMenu() {
  const t = usePageColors();
  const { models, id, stale } = useModel(
    useShallow(s => ({
      models: s.models,
      id: s.shown?.id ?? s.selected?.modelId,
      stale: s.stale,
    })),
  );
  if (!models.length) return null;
  return (
    <Popover
      label={say('model_picker_title')}
      style={[
        styles.chip,
        { backgroundColor: t.tileRaised, borderColor: 'transparent' },
      ]}
      trigger={
        <>
          <Text
            numberOfLines={1}
            style={[styles.text, styles.model, { color: t.onSurface }]}
          >
            {models.find(m => m.id === id)?.name ?? id}
          </Text>
          {stale && (
            <View style={[styles.dot, { backgroundColor: t.warning }]} />
          )}
          <LineIcon
            icon={ChevronDownIcon}
            size={16}
            color={t.onSurfaceVariant}
          />
        </>
      }
    >
      {close =>
        models.map(m => (
          <Pressable
            key={m.id}
            accessibilityRole="menuitem"
            accessibilityState={{ selected: m.id === id }}
            onPress={() => {
              close();
              pickModel(m.id);
            }}
            style={[
              styles.option,
              m.id === id && { backgroundColor: t.secondaryContainer },
            ]}
          >
            <Text
              style={[
                styles.text,
                { color: m.id === id ? t.onSecondaryContainer : t.onSurface },
              ]}
            >
              {m.name}
            </Text>
          </Pressable>
        ))
      }
    </Popover>
  );
}

function Chip({
  icon,
  text,
  label,
  on,
  onPress,
}: {
  icon: LineArt;
  text: string;
  label: string;
  on?: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const color = on ? t.onPrimary : t.onSurface;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[
        styles.pill,
        styles.chip,
        { backgroundColor: on ? t.primary : t.tileRaised },
      ]}
    >
      <LineIcon icon={icon} size={18} color={color} />
      <Text style={[styles.text, { color }]}>{text}</Text>
    </Pressable>
  );
}

export default function StatusBar({
  narrow,
  surround,
  onSurround,
}: {
  narrow: boolean;
  surround: boolean;
  onSurround: () => void;
}) {
  const threeD = useModel(s => s.threeD);
  const middle = (
    <View style={[styles.middle, narrow && styles.row]}>
      {threeD && <Swatches />}
      {threeD && <ModelMenu />}
      {threeD && SURROUND && (
        <Chip
          icon={GlobeIcon}
          text={say('view_mode_3d')}
          label={say('surround_view_toggle')}
          on={surround}
          onPress={onSurround}
        />
      )}
      <Chip
        icon={BoxIcon}
        text={say(threeD ? 'view_mode_lite' : 'view_mode_3d')}
        label={say(threeD ? 'view_mode_lite' : 'view_mode_3d')}
        onPress={() => setThreeD(!threeD)}
      />
    </View>
  );
  return (
    <View style={styles.bar} pointerEvents="box-none">
      <View style={styles.line} pointerEvents="box-none">
        <View style={styles.side} pointerEvents="box-none">
          <MenuButton />
          <LockPill />
        </View>
        {!narrow && middle}
        <View style={[styles.side, styles.end]} pointerEvents="box-none">
          <CloudPill />
        </View>
      </View>
      {narrow && middle}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 10, left: 10, right: 10, gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  end: { justifyContent: 'flex-end' },
  middle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row: { flexWrap: 'wrap', justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: HEIGHT,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexShrink: 1,
  },
  chip: { height: HEIGHT, paddingHorizontal: 14, flexShrink: 0 },
  text: { fontSize: sizes.fs.label, fontWeight: '600' },
  shrink: { flexShrink: 1 },
  model: { maxWidth: 120 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    height: HEIGHT,
    paddingHorizontal: 6,
    borderRadius: 999,
  },
  ring: { padding: 2, borderWidth: 2, borderRadius: 12 },
  swatch: {
    width: SWATCH - 6,
    height: SWATCH - 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashed: { borderStyle: 'dashed' },
  option: {
    minHeight: car ? 56 : 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 12,
  },
});
