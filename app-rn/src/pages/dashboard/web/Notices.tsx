// Browser: the AI summary and the module warnings; each shows only when there is something to say.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { FaultModule } from '@api/endpoints/moduleFaults';
import { ago } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import LineIcon from '@components/icons/LineIcon';
import { BotIcon, ChevronDownIcon } from '@components/icons/lucide';
import { Turn } from '@components/motion/Expand';
import { usePageColors } from '@theme/colors';
import { gradient, useTile } from '@theme/surface';
import { hint } from '@platform/hint';
import { type Press } from './look';
import { CardHead, DashCard, Link } from './parts';
import type { Insight } from './reads';

/** Four lines; a click shows it all. */
export function InsightCard({ insight }: { insight: Insight }) {
  const t = usePageColors();
  const tile = useTile('insight');
  const [open, setOpen] = useState(false);
  const age = ago(insight.createdAt);
  const model = insight.model?.trim();
  const soft = { color: t.onSurfaceVariant };
  return (
    <Pressable
      ref={hint(tr(`dashboard.ai_insight_${open ? 'collapse' : 'show_full'}`))}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)}
    >
      {({ hovered }: Press) => (
        <DashCard
          face={
            hovered
              ? {
                  ...tile,
                  boxShadow: `${t.tileShadow}, 0 0 0 1px ${t.tertiary}`,
                }
              : tile
          }
          style={styles.clip}
        >
          <View
            style={[
              styles.edge,
              gradient(`linear-gradient(180deg, ${t.primary}, ${t.tertiary})`),
            ]}
          />
          <View style={styles.head}>
            <View style={[styles.icon, { backgroundColor: t.tertiarySoft }]}>
              <LineIcon icon={BotIcon} size={22} color={t.tertiary} />
            </View>
            <Text style={[styles.kicker, soft]}>
              {tr('dashboard.ai_insight_kicker')}
            </Text>
            <Turn open={open}>
              <LineIcon
                icon={ChevronDownIcon}
                size={20}
                color={t.onSurfaceVariant}
              />
            </Turn>
          </View>
          <Text style={[styles.title, { color: t.onSurface }]}>
            {insight.title?.trim() || tr('dashboard.ai_insight_default_title')}
          </Text>
          <Text
            numberOfLines={open ? undefined : 4}
            style={[styles.text, soft]}
          >
            {insight.text}
          </Text>
          <Text style={[styles.age, soft]}>
            {model ? `${age} · ${model}` : age}
          </Text>
        </DashCard>
      )}
    </Pressable>
  );
}

function faultText(m: FaultModule): string {
  const readings = (m.readings ?? [])
    .filter(r => r?.status === 'warning')
    .map(r => r.label || r.id)
    .filter(Boolean)
    .join(', ');
  const name = m.name || m.id || '--';
  return readings ? `${name}: ${readings}` : name;
}

export function FaultsCard({ faults }: { faults: FaultModule[] }) {
  const t = usePageColors();
  const navigation = useNavigation();
  const count = faults.length;
  const text = [styles.fault, { color: t.onSurface }];
  return (
    <DashCard
      face={{
        borderWidth: 1,
        borderColor: t.warning,
        ...gradient(
          `linear-gradient(180deg, ${t.warningSoft}, transparent 150px)`,
        ),
      }}
    >
      <View aria-live="polite">
        <CardHead
          kicker={tr('moduleFaults.dashboard_kicker')}
          title={tr('moduleFaults.dashboard_title')}
          end={
            <View style={[styles.count, { backgroundColor: t.warningSoft }]}>
              <Text style={[styles.countText, { color: t.warning }]}>
                {count}
              </Text>
            </View>
          }
        />
        <Text style={text}>
          {tr('moduleFaults.dashboard_warning_count', { count })}
        </Text>
        <View role="list" style={styles.list}>
          {faults.map((m, i) => (
            <View key={m.id ?? i} role="listitem" style={styles.item}>
              <Text aria-hidden style={[text, styles.bullet]}>
                •
              </Text>
              <Text style={[text, styles.fill]}>{faultText(m)}</Text>
            </View>
          ))}
        </View>
      </View>
      <Link
        label={tr('moduleFaults.dashboard_details')}
        size={13}
        onPress={() => navigation.navigate('moduleFaults' as never)}
        style={styles.details}
      />
    </DashCard>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    width: 3,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: { flex: 1, fontSize: 12, fontWeight: '500' },
  title: { marginTop: 12, fontSize: 17, fontWeight: '600', lineHeight: 21.25 },
  text: { marginTop: 10, fontSize: 15, lineHeight: 23.25 },
  age: { marginTop: 10, fontSize: 12, lineHeight: 16.8 },
  count: {
    minWidth: 28,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 14,
    alignItems: 'center',
  },
  countText: { fontSize: 12, fontWeight: '700', lineHeight: 14.4 },
  fault: { fontSize: 13, lineHeight: 18.2 },
  list: { gap: 6, marginTop: 10 },
  item: { flexDirection: 'row' },
  bullet: { width: 19, paddingStart: 6 },
  details: { alignSelf: 'flex-start', marginTop: 14 },
});
