// Shared: Proximity's master switch and what it is doing (.ra-master).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import LineIcon from '@components/icons/LineIcon';
import Toggle from '@components/forms/Toggle';
import { useWidth } from './parts';
import { say } from './proximityDraft';
import { useProximity } from './proximityStore';
import { liveView } from './view/live';
import { useProximityLive } from './useProximityLive';
import { PowerIcon } from '@components/icons/lucide';

export default function MasterCard({
  onChange,
}: {
  onChange: (on: boolean) => void;
}) {
  const theme = useTheme();
  const t = theme.page;
  const { phone } = useWidth();
  const live = useProximityLive(true);
  const saving = useProximity(s => s.saving);
  const on = !!live?.status.config?.enabled;
  const cleaning = !on && live?.status.runtime?.cleanupPending;
  return (
    <View
      style={[
        styles.card,
        phone && styles.cardPhone,
        { backgroundColor: t.card, borderColor: t.outlineVariant },
      ]}
    >
      {!phone && (
        <View style={[styles.icon, { backgroundColor: t.wellStrong }]}>
          <LineIcon
            icon={PowerIcon}
            size={25}
            color={t.onSurfaceVariant}
            strokeWidth={1.7}
          />
        </View>
      )}
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              phone && styles.titlePhone,
              { color: t.onSurface },
            ]}
          >
            {say('master_title')}
          </Text>
          <Text
            style={[
              styles.badge,
              on
                ? {
                    color: theme.onPrimaryContainer,
                    backgroundColor: theme.primaryContainer,
                    borderColor: 'transparent',
                  }
                : { color: t.onSurfaceVariant, borderColor: t.outlineVariant },
            ]}
          >
            {say(
              on
                ? 'state_enabled'
                : cleaning
                ? 'state_cleanup_pending'
                : 'state_disabled',
            )}
          </Text>
        </View>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.desc, { color: t.onSurfaceVariant }]}
        >
          {live ? liveView(live).master : say('master_initial_detail')}
        </Text>
      </View>
      <Toggle
        size="big"
        label={say('master_toggle_aria')}
        value={on}
        disabled={!live || saving}
        onChange={onChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 22,
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 1,
  },
  cardPhone: {
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 6,
  },
  title: { fontSize: 19, fontWeight: '600', lineHeight: 28.5 },
  titlePhone: { fontSize: 16, lineHeight: 24 },
  badge: {
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 15,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  desc: { marginTop: 6, fontSize: 12, lineHeight: 19.2 },
});
