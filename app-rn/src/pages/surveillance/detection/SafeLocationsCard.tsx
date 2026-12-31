// Shared: places where surveillance stays off.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import Note from '@components/feedback/Note';
import { showDialog } from '@components/dialog/dialog';
import Slider from '@components/forms/Slider';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import Toggle from '@components/forms/Toggle';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { showToast } from '@platform/toast';
import { tr } from '@i18n/useT';
import { clamp } from '@lib/values';
import SafeMap from '../SafeMap';
import {
  RADIUS_STEPS,
  radiusAt,
  radiusStep,
  safe,
  useSafe,
  type SafeZone,
} from '../survDetection';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import {
  PenLineIcon,
  ShieldCheckIcon,
  TrashIcon,
} from '@components/icons/lucide';

interface ZoneDraft {
  name: string;
  radius: number;
  /** Shows what is wrong with it. */
  tell?: (error: string) => void;
}

/** Fills in the draft the dialog's button saves. */
function ZoneForm({ draft }: { draft: ZoneDraft }) {
  const t = usePageColors();
  const [name, setName] = useState(draft.name);
  const [radius, setRadius] = useState(draft.radius);
  const [error, setError] = useState('');
  useEffect(() => {
    draft.tell = setError;
  }, [draft]);
  const label = [styles.label, { color: t.onSurfaceVariant }];
  return (
    <View>
      <Text style={label}>{tr('safe_loc.name_label')}</Text>
      <TextInputField
        value={name}
        maxLength={80}
        onChangeText={v => {
          setName(v);
          setError('');
          draft.name = v;
        }}
      />
      <Text style={[label, styles.radius]}>{tr('safe_loc.radius_label')}</Text>
      <Slider
        min={0}
        max={RADIUS_STEPS}
        value={radiusStep(radius)}
        label={`${radius}m`}
        ends={['15m', '5000m']}
        onChange={v => {
          setRadius(radiusAt(v));
          draft.radius = radiusAt(v);
        }}
      />
      {!!error && <Note spoken tone="bad" text={error} style={styles.error} />}
    </View>
  );
}

/** Adds a place where the car is, or changes one. */
async function askZone(radius: number, zone?: SafeZone): Promise<void> {
  const draft: ZoneDraft = {
    name: zone?.name ?? tr('safe_loc.default_name'),
    radius,
  };
  const pressed = await showDialog({
    title: tr(zone ? 'safe_loc.edit_title' : 'safe_loc.add_title'),
    content: <ZoneForm draft={draft} />,
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'ok',
        label: tr(zone ? 'common.save' : 'safe_loc.add_action'),
        primary: true,
        onPress: () => {
          if (draft.name.trim()) return true;
          draft.tell?.(tr('safe_loc.name_required'));
          return false;
        },
      },
    ],
  });
  if (pressed !== 'ok') return;
  const name = draft.name.trim();
  const metres = clamp(Math.round(draft.radius) || 150, 15, 5000);
  if (zone) safe.editZone(zone.id, name, metres);
  else safe.addZone(name, metres);
}

export function addHere() {
  const { gps, radius } = useSafe.getState();
  if (gps) askZone(radius);
  else showToast(tr('safe_loc.no_gps'), 'error');
}

function ZoneRow({ z, busy }: { z: SafeZone; busy: boolean }) {
  const t = usePageColors();
  return (
    <View
      style={[
        styles.zoneRow,
        { backgroundColor: t.well },
        !z.enabled && styles.zoneOff,
      ]}
    >
      <View
        style={[
          styles.dot,
          { backgroundColor: z.enabled ? t.online : t.onSurfaceVariant },
        ]}
      />
      <View style={styles.zoneInfo}>
        <Text
          numberOfLines={1}
          style={{
            color: t.onSurface,
            fontSize: sizes.fs.body,
            fontWeight: '600',
          }}
        >
          {z.name}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
          {`${z.radiusM}m`}
        </Text>
      </View>
      <Toggle
        value={z.enabled}
        disabled={busy}
        onChange={v => safe.toggleZone(z.id, v)}
        label={tr('safe_loc.toggle_zone', { name: z.name })}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr('common.edit')}: ${z.name}`}
        onPress={() => askZone(z.radiusM, z)}
        style={styles.iconBtn}
      >
        <LineIcon icon={PenLineIcon} size={22} color={t.onSurfaceVariant} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr('common.delete')}: ${z.name}`}
        onPress={() => safe.deleteZone(z.id)}
        style={styles.iconBtn}
      >
        <LineIcon icon={TrashIcon} size={22} color={t.bad} />
      </Pressable>
    </View>
  );
}

export function SafeLocationsCard() {
  const t = usePageColors();
  const s = useSafe(
    useShallow(s => ({
      statusKind: s.statusKind,
      enabled: s.enabled,
      ready: s.ready,
      pending: s.pending,
      statusText: s.statusText,
      gpsText: s.gpsText,
      radius: s.radius,
      gps: s.gps,
      zones: s.zones,
      zonePending: s.zonePending,
    })),
  );
  const statusColor =
    s.statusKind === 'safe'
      ? t.online
      : s.statusKind === 'outside'
      ? t.warning
      : t.onSurfaceVariant;
  return (
    <WCard
      icon={ShieldCheckIcon}
      title={tr('surveillance.safe_locations')}
      headerEnd={
        <StatusBadge
          state={s.enabled ? 'active' : 'inactive'}
          text={s.enabled ? tr('status.on') : tr('status.off')}
        />
      }
    >
      <SwitchRow
        last={!s.enabled}
        name={tr('surveillance.safe_disable')}
        desc={tr('surveillance.safe_desc')}
        value={s.enabled}
        disabled={!s.ready || s.pending}
        onChange={v => safe.toggleFeature(v)}
      />
      {s.enabled && (
        <>
          <View style={[styles.statusBox, { backgroundColor: t.well }]}>
            <View style={styles.statusLine}>
              <Text style={[styles.statusKey, { color: t.onSurfaceVariant }]}>
                {tr('surveillance.status_label')}
              </Text>
              <Text
                style={{
                  color: statusColor,
                  fontSize: sizes.fs.label,
                  fontWeight: '600',
                  flexShrink: 1,
                }}
              >
                {s.statusText}
              </Text>
            </View>
            <View style={styles.statusLine}>
              <Text style={[styles.statusKey, { color: t.onSurfaceVariant }]}>
                {tr('surveillance.gps_label')}
              </Text>
              <Text
                style={{
                  color: t.onSurface,
                  fontSize: sizes.fs.label,
                  flexShrink: 1,
                }}
              >
                {s.gpsText}
              </Text>
            </View>
          </View>
          <SafeMap />
          <SliderRow
            name={tr('surveillance.zone_radius')}
            min={0}
            max={RADIUS_STEPS}
            value={radiusStep(s.radius)}
            label={`${s.radius}m`}
            ends={['15m', '5000m']}
            onChange={v => safe.setRadius(radiusAt(v))}
          />
          <View style={styles.addBtn}>
            <WButton
              full
              label={tr('surveillance.add_zone')}
              disabled={!s.gps}
              onPress={addHere}
            />
          </View>
          <Text
            style={[
              styles.listTitle,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {tr('safe_loc.saved_zones')}
          </Text>
          {s.zones.length === 0 ? (
            <Text
              style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}
            >
              {tr('safe_loc.no_zones_yet')}
            </Text>
          ) : (
            <View style={styles.zoneList}>
              {s.zones.map(z => (
                <ZoneRow key={z.id} z={z} busy={!!s.zonePending[z.id]} />
              ))}
            </View>
          )}
        </>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  label: { fontWeight: '600', marginBottom: 6 },
  radius: { marginTop: 16 },
  error: { marginTop: 8 },
  statusBox: { borderRadius: 14, padding: 16, gap: 8, marginVertical: 8 },
  statusLine: { flexDirection: 'row', gap: 12, alignItems: 'baseline' },
  statusKey: { fontWeight: '600', minWidth: 70 },
  addBtn: { marginVertical: 8 },
  listTitle: { fontWeight: '600', marginTop: 16, marginBottom: 8 },
  zoneList: { gap: 8, marginBottom: 8 },
  zoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  zoneOff: { opacity: 0.6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  zoneInfo: { flex: 1, minWidth: 0 },
  iconBtn: { padding: 10 },
});
