// Shared: pausing the automatic actions in chosen safe locations (.ra-safe-zones).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import Checkbox from '@components/forms/Checkbox';
import { usePageColors } from '@theme/colors';
import { Hint, Pair, Rule, useWidth } from './parts';
import { controls, say, zonesNeeded } from './proximityDraft';
import { edit, toggleZone, useProximity } from './proximityStore';
import { zoneView } from './view/zones';
import { useProximityLive } from './useProximityLive';

function ZoneStatus() {
  const t = usePageColors();
  const live = useProximityLive(true);
  if (!live) return null;
  const { state, title, detail } = zoneView(live);
  const color =
    state === 'outside' ? t.primary : state === 'unknown' ? t.bad : t.onSurface;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.status,
        { backgroundColor: t.card, borderColor: t.outlineVariant },
      ]}
    >
      <Text style={[styles.name, { color }]}>{title}</Text>
      <Hint text={detail} />
    </View>
  );
}

export default function SafeZones() {
  const t = usePageColors();
  const { phone } = useWidth();
  const navigation = useNavigation();
  const live = useProximityLive();
  const { saving, zones, failed, missing } = useProximity(
    useShallow(s => ({
      saving: s.saving,
      zones: s.zones,
      failed: s.zonesFailed,
      missing: s.zonesMissing,
    })),
  );
  if (!live) return null;
  const { draft, status } = live;
  const can = controls(draft, status, saving);
  // A chosen location that was deleted stays listed, so it can be taken off.
  const rows = [
    ...(zones ?? []).map(z => ({
      id: z.id,
      gone: false,
      name: z.name || z.id,
      detail: z.radiusM
        ? `${Math.round(z.radiusM)} m ${say('safe_zones_radius')}`
        : say('safe_zones_saved'),
    })),
    ...draft.zoneIds
      .filter(id => !zones?.some(z => z.id === id))
      .map(id => ({
        id,
        gone: !!zones,
        name: zones ? `${say('safe_zones_missing')} · ${id}` : id,
        detail: say(zones ? 'safe_zones_missing_detail' : 'safe_zones_saved'),
      })),
  ];
  const unchosen = zonesNeeded(draft) && !draft.zoneIds.length;
  return (
    <View style={[styles.section, { borderTopColor: t.outlineVariant }]}>
      <View style={[styles.heading, phone && styles.headingPhone]}>
        <View style={styles.headingText}>
          <Text style={[styles.title, { color: t.onSurface }]}>
            {say('safe_zones_title')}
          </Text>
          <Hint text={say('safe_zones_copy')} />
        </View>
        <Text
          accessibilityRole="link"
          onPress={() =>
            navigation.navigate(
              ...(['surveillance', { tab: 'detection' }] as never),
            )
          }
          style={[styles.link, { color: t.primary }]}
        >
          {say('safe_zones_manage')}
        </Text>
      </View>
      <Pair>
        <Rule
          title={say('safe_zones_unlock')}
          desc={say('safe_zones_unlock_desc')}
          mark="unlockOutsideZones"
          value={draft.unlockOutsideZones}
          disabled={!can.unlockOutsideZones}
          onChange={v => edit({ unlockOutsideZones: v })}
        />
        <Rule
          title={say('safe_zones_bluetooth')}
          desc={say('safe_zones_bluetooth_desc')}
          mark="bluetoothOffInZones"
          value={draft.bluetoothOffInZones}
          disabled={!can.action}
          onChange={v => edit({ bluetoothOffInZones: v })}
        />
      </Pair>
      <Pair>
        <Rule
          title={say('safe_zones_lock')}
          desc={say('safe_zones_lock_desc')}
          mark="lockOutsideZones"
          value={draft.lockOutsideZones}
          disabled={!can.lockOutsideZones}
          onChange={v => edit({ lockOutsideZones: v })}
        />
        <View />
      </Pair>
      <View
        style={[
          styles.list,
          { borderColor: missing ? t.bad : t.outlineVariant },
        ]}
      >
        <Text style={[styles.legend, { color: t.onSurfaceVariant }]}>
          {say('safe_zones_selected')}
        </Text>
        {rows.map(z => {
          const on = draft.zoneIds.includes(z.id);
          return (
            <Pressable
              key={z.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: saving }}
              accessibilityLabel={tr('common.label_value', {
                label: say(
                  z.gone
                    ? 'safe_zones_missing_label'
                    : 'safe_zones_select_label',
                ),
                value: z.gone ? z.id : z.name,
              })}
              disabled={saving}
              onPress={() => toggleZone(z.id)}
              style={styles.zone}
            >
              <Checkbox checked={on} />
              <View style={styles.zoneText}>
                <Text
                  style={[styles.name, { color: z.gone ? t.bad : t.onSurface }]}
                >
                  {z.name}
                </Text>
                <Text
                  style={[styles.tiny, { color: z.gone ? t.bad : t.outline }]}
                >
                  {z.detail}
                </Text>
              </View>
            </Pressable>
          );
        })}
        {!rows.length && (
          <Hint
            text={say(
              failed
                ? 'safe_zones_load_failed'
                : zones
                ? 'safe_zones_empty'
                : 'safe_zones_loading',
            )}
          />
        )}
      </View>
      <Hint
        alert={missing}
        text={say(
          missing
            ? 'safe_zones_choose_required'
            : failed
            ? 'safe_zones_load_failed'
            : unchosen
            ? 'safe_zones_choose_required'
            : 'safe_zones_independent',
        )}
      />
      <ZoneStatus />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 14, paddingTop: 16, borderTopWidth: 1 },
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  headingPhone: { flexDirection: 'column', gap: 8 },
  headingText: { flexShrink: 1, gap: 6 },
  title: { fontSize: 12, fontWeight: '500' },
  link: { fontSize: 10, paddingVertical: 4 },
  list: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
  legend: { marginBottom: 4, fontSize: 10 },
  zone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
  },
  zoneText: { flex: 1, gap: 3 },
  name: { fontSize: 11, fontWeight: '500' },
  tiny: { fontSize: 9, lineHeight: 13.5 },
  status: {
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
});
