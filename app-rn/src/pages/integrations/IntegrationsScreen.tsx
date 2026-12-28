// Shared: the hub for connected services (IntegrationsFragment): one card each, with whether it is set up.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  integrationsSetUp,
  type IntegrationId,
} from '@api/endpoints/integrations';
import { tr } from '@i18n/useT';
import { useSpot } from '@hooks/spots';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { useRead } from '@hooks/useRead';
import { usePageWidth } from '@components/layout/pageSize';

type IconName = React.ComponentProps<typeof Icon>['name'];

const CARDS: {
  id: IntegrationId;
  route: string;
  icon: IconName;
  title: string;
}[] = [
  { id: 'telegram', route: 'telegram', icon: 'telegram', title: 'telegram' },
  { id: 'abrp', route: 'abrp', icon: 'route', title: 'abrp' },
  { id: 'mqtt', route: 'mqtt', icon: 'mqtt', title: 'mqtt' },
  { id: 'byd_cloud', route: 'bydCloud', icon: 'cloud', title: 'byd_cloud' },
  {
    id: 'safekeep',
    route: 'safeKeep',
    icon: 'backup_export',
    title: 'safekeep',
  },
];
const GAP = 12;

function Pill({
  on,
  text,
  spot,
}: {
  on: boolean;
  text: string;
  spot?: string;
}) {
  const t = useTheme();
  const ref = useSpot(spot);
  return (
    <View
      ref={ref}
      style={[
        styles.pill,
        { backgroundColor: on ? `${t.primary}29` : t.surfaceContainerHigh },
      ]}
    >
      <View
        style={[
          styles.dot,
          { backgroundColor: on ? t.primary : t.onSurfaceVariant },
        ]}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.pillText,
          { color: on ? t.onPrimaryContainer : t.onSurfaceVariant },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

export default function IntegrationsScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useTheme();
  const navigation = useNavigation();
  const cloudSpot = useSpot('integrations.byd_cloud');
  const width = usePageWidth();
  const { data: setUp } = useRead(['integrations'], integrationsSetUp, {
    every: 3000,
  });

  const columns = width >= 900 ? 3 : width >= 600 ? 2 : 1;
  const rows = [];
  for (let i = 0; i < CARDS.length; i += columns)
    rows.push(CARDS.slice(i, i + columns));
  const count = setUp && Object.values(setUp).filter(Boolean).length;
  const status = (id: IntegrationId) =>
    !setUp ? 'unknown' : setUp[id] ? 'configured' : 'not_set_up';
  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: t.background }]}
      contentContainerStyle={styles.page}
    >
      {header}
      <View style={styles.body}>
        <View style={styles.head}>
          <Text style={[styles.subtitle, { color: t.onSurfaceVariant }]}>
            {tr('integrations.hero_subtitle')}
          </Text>
          <Pill
            spot="integrations.status"
            on={count === CARDS.length}
            text={
              count === null
                ? tr('dashboard.metric_value_pending')
                : tr('integrations.hero_connected_count', {
                    connected: count,
                    total: CARDS.length,
                  })
            }
          />
        </View>
        {rows.map(row => (
          <View key={row[0].id} style={styles.row}>
            {row.map(c => (
              <Pressable
                key={c.id}
                ref={c.id === 'byd_cloud' ? cloudSpot : undefined}
                accessibilityRole="button"
                onPress={() => navigation.navigate(c.route as never)}
                android_ripple={{ color: t.outlineVariant }}
                style={[styles.card, { backgroundColor: t.surfaceContainer }]}
              >
                <View style={styles.cardHead}>
                  <View
                    style={[
                      styles.tile,
                      { backgroundColor: t.surfaceContainerHigh },
                    ]}
                  >
                    <Icon name={c.icon} size={26} color={t.primary} />
                  </View>
                  <Pill
                    on={!!setUp?.[c.id]}
                    text={tr(`integrations.status_${status(c.id)}`)}
                  />
                </View>
                <Text style={[styles.title, { color: t.onSurface }]}>
                  {tr(`integrations.nav_page_${c.title}`)}
                </Text>
                <Text
                  style={[
                    m3.bodyMedium,
                    styles.desc,
                    { color: t.onSurfaceVariant },
                  ]}
                >
                  {tr(`integrations.${c.id}_desc`)}
                </Text>
                <View
                  style={[
                    styles.configure,
                    { backgroundColor: t.web.tabActiveBg },
                  ]}
                >
                  <Text style={[m3.labelLarge, { color: t.web.tabActiveText }]}>
                    {tr('integrations.configure_button')}
                  </Text>
                </View>
              </Pressable>
            ))}
            {Array.from({ length: columns - row.length }, (_, i) => (
              <View key={i} style={[styles.card, styles.blank]} />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 24 },
  body: { gap: GAP, paddingTop: 16, paddingHorizontal: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 40 },
  subtitle: { flex: 1, fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', gap: GAP },
  card: {
    flex: 1,
    minWidth: 0,
    padding: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  blank: { height: 0, paddingVertical: 0 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  dot: { width: 8, height: 8, marginEnd: 6, borderRadius: 4 },
  pillText: {
    flexShrink: 1,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    ...medium,
  },
  title: { marginTop: 12, fontSize: 20, lineHeight: 28, ...medium },
  desc: { flexGrow: 1, marginTop: 8 },
  configure: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    marginTop: 14,
    paddingHorizontal: 16,
    borderRadius: 22,
  },
});
