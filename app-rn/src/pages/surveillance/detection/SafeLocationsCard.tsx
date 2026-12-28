// Shared: places where surveillance stays off.
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import Slider from '@components/forms/Slider';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import Toggle from '@components/forms/Toggle';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useWebTokens } from '@theme/webTokens';
import { tr } from '@i18n/useT';
import { clamp } from '@lib/values';
import SafeMap from '../SafeMap';
import { safe, useSafe, type SafeZone } from '../survDetection';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import { ICON } from './parts';

function ZoneDialog({
  zone,
  radius,
  onClose,
}: {
  zone: SafeZone | null;
  radius: number;
  onClose: () => void;
}) {
  const t = useWebTokens();
  const [name, setName] = useState(
    zone ? zone.name : tr('safe_loc.default_name'),
  );
  const [r, setR] = useState(zone ? zone.radiusM : radius);
  const [error, setError] = useState('');
  const fs = sizes.fs;
  const submit = () => {
    const clean = name.trim();
    if (!clean) {
      setError(tr('safe_loc.name_required'));
      return;
    }
    const radiusM = clamp(Math.round(r) || 150, 15, 500);
    onClose();
    if (zone) safe.editZone(zone.id, clean, radiusM);
    else safe.addZone(clean, radiusM);
  };
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable
          style={[
            styles.dialog,
            { backgroundColor: t.hero, borderColor: t.cardBorder },
          ]}
          onPress={() => {}}
        >
          <Text
            style={[
              styles.dialogTitle,
              { color: t.onSurface, fontSize: fs.body * 1.15 },
            ]}
          >
            {zone ? tr('safe_loc.edit_title') : tr('safe_loc.add_title')}
          </Text>
          <Text style={[styles.label, { color: t.onSurfaceVariant }]}>
            {tr('safe_loc.name_label')}
          </Text>
          <TextInputField
            value={name}
            maxLength={80}
            onChangeText={v => {
              setName(v);
              if (error) setError('');
            }}
          />
          <View style={styles.radiusHead}>
            <Text style={[styles.label, { color: t.onSurfaceVariant }]}>
              {tr('safe_loc.radius_label')}
            </Text>
          </View>
          <Slider
            min={15}
            max={500}
            step={5}
            value={r}
            label={`${r}m`}
            ends={['15m', '500m']}
            onChange={setR}
          />
          {!!error && (
            <Text
              accessibilityRole="alert"
              style={{ color: t.bad, fontSize: fs.label, marginTop: 8 }}
            >
              {error}
            </Text>
          )}
          <View style={styles.dialogActions}>
            <WButton secondary label={tr('common.cancel')} onPress={onClose} />
            <WButton
              label={zone ? tr('common.save') : tr('safe_loc.add_action')}
              onPress={submit}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ZoneRow({ z, busy }: { z: SafeZone; busy: boolean }) {
  const t = useWebTokens();
  const [editing, setEditing] = useState(false);
  return (
    <View
      style={[
        styles.zoneRow,
        { backgroundColor: t.cssWell },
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
        onPress={() => setEditing(true)}
        style={styles.iconBtn}
      >
        <LineIcon icon={ICON.edit} size={22} color={t.onSurfaceVariant} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr('common.delete')}: ${z.name}`}
        onPress={() => safe.deleteZone(z.id)}
        style={styles.iconBtn}
      >
        <LineIcon icon={ICON.trash} size={22} color={t.bad} />
      </Pressable>
      {editing && (
        <ZoneDialog
          zone={z}
          radius={z.radiusM}
          onClose={() => setEditing(false)}
        />
      )}
    </View>
  );
}

export function SafeLocationsCard() {
  const t = useWebTokens();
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
  const [adding, setAdding] = useState(false);
  const statusColor =
    s.statusKind === 'safe'
      ? t.online
      : s.statusKind === 'outside'
      ? t.warning
      : t.onSurfaceVariant;
  return (
    <WCard
      icon={ICON.shield}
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
          <View style={[styles.statusBox, { backgroundColor: t.cssWell }]}>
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
            min={15}
            max={500}
            step={5}
            value={s.radius}
            label={`${s.radius}m`}
            onChange={v => safe.setRadius(v)}
          />
          <View style={styles.addBtn}>
            <WButton
              full
              label={tr('surveillance.add_zone')}
              disabled={!s.gps}
              onPress={() => setAdding(true)}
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
          {adding && (
            <ZoneDialog
              zone={null}
              radius={s.radius}
              onClose={() => setAdding(false)}
            />
          )}
        </>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
  },
  dialogTitle: { fontWeight: '600', marginBottom: 16 },
  label: { fontWeight: '600', marginBottom: 6 },
  radiusHead: { marginTop: 16 },
  dialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 24,
  },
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
