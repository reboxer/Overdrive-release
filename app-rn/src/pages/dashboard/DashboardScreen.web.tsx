// Browser: the Dashboard (index.html): the car at a glance, then cards the user can put in another order.
// The car's own Dashboard is another page: DashboardScreen.android.tsx.
import React, { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import ThemeButton from '@app/web/ThemeButton';
import TabbedPage from '@components/layout/TabbedPage';
import { useRead } from '@hooks/useRead';
import { StyleSheet, Text, View } from 'react-native';
import { usePageColors } from '@theme/colors';
import { useCompact } from '@components/layout/layout';
import { usePageWidth } from '@components/layout/pageSize';
import CardGrid from './web/CardGrid';
import Charging from './web/Charging';
import Commands from './web/Commands';
import { useCarState, useCarStatus, useDash } from './web/dashStore';
import { num } from './web/format';
import type { Units } from './web/format';
import Hero from './web/Hero';
import Info from './web/Info';
import Location, { MAP_ROOM } from './web/Location';
import { FaultsCard, InsightCard } from './web/Notices';
import { carRange, learnedRange } from './web/range';
import { readDrain, readFaults, readInsight, readSafeKeep } from './web/reads';
import SafeKeep from './web/SafeKeep';
import { useCardOrder, type CardId } from './web/useCardOrder';
import { useDashSize } from './web/look';
import type { Cell } from './web/pack';

const SPANS: Record<CardId, number> = {
  commands: 2,
  charging: 1,
  location: 2,
  info: 2,
  // The whole row.
  safekeep: 4,
};

type Id = CardId | 'hero' | 'insight';

function useSlowReads() {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const ai = useDash(s => s.status?.genAiDashboardEnabled === true);
  const { data: insight } = useRead(
    ['insight', lang],
    () => readInsight(lang),
    { every: 300000, off: !ai },
  );
  const { data: drain } = useRead(['drain'], readDrain, { every: 60000 });
  // Faults stay as they were while the car doesn't answer.
  const { data: faults } = useRead(['faults'], readFaults, { every: 60000 });
  const { data: safeKeep, failed } = useRead(
    ['dashboard', 'safeKeep'],
    readSafeKeep,
    {
      every: (now, s) =>
        s.failed || !now
          ? 60000
          : now.enabled && now.state === 'uploading'
          ? 3000
          : 15000,
    },
  );
  return {
    insight: ai ? insight : null,
    drain,
    faults: faults ?? [],
    safeKeep: safeKeep?.enabled ? { status: failed ? null : safeKeep } : null,
  };
}

function Cards() {
  const { t: tr } = useTranslation();
  const t = usePageColors();
  const { status, reply } = useDash(
    useShallow(s => ({
      status: s.status,
      reply: s.learned,
    })),
  );
  useCarStatus();
  useCarState();
  const { insight, drain, faults, safeKeep } = useSlowReads();
  const [order, setOrder] = useCardOrder();
  const { phone, cols, gap } = useDashSize();
  const compact = useCompact();
  const phoneWide = usePageWidth() < 768;

  const units: Units = {
    mi: status?.distanceUnit === 'mi',
    pressure: status?.pressureUnit ?? 'psi',
  };
  const { own, learned } = useMemo(() => {
    const range = carRange(status);
    return { own: range, learned: learnedRange(range, reply) };
  }, [status, reply]);

  const fixed: Cell<Id>[] = [{ id: 'hero', span: 2, rows: cols === 4 ? 2 : 1 }];
  if (insight)
    fixed.push({
      id: 'insight',
      span: 1,
      at: { col: cols - 1, row: phone ? 3 : cols === 2 ? 2 : 0 },
    });
  const shown = order.filter(id => id !== 'safekeep' || safeKeep);
  const cards = shown.map(id => ({
    id,
    // Without the summary beside it, it takes that room too.
    span: Math.min(cols, id === 'charging' && !insight ? 2 : SPANS[id]),
    min: id === 'location' && !phone ? MAP_ROOM : undefined,
  }));
  const card = (id: Id) => {
    switch (id) {
      case 'hero':
        return <Hero units={units} own={own} learned={learned} />;
      case 'insight':
        return (
          insight && (
            <InsightCard
              key={insight.id ?? insight.createdAt}
              insight={insight}
            />
          )
        );
      case 'commands':
        return <Commands />;
      case 'charging':
        return <Charging slim={!!insight} />;
      case 'location':
        return <Location />;
      case 'info':
        return <Info units={units} own={own} learned={learned} />;
      case 'safekeep':
        return safeKeep && <SafeKeep {...safeKeep} />;
    }
  };

  return (
    <View style={[styles.page, phoneWide && styles.wide]}>
      <View style={[styles.top, compact && styles.topCompact]}>
        <View style={styles.titles}>
          {!compact && (
            <>
              <Text
                role="heading"
                aria-level={1}
                style={[styles.title, { color: t.onSurface }]}
              >
                {tr('dashboard.heading')}
              </Text>
              <Text style={[styles.subtitle, { color: t.onSurfaceVariant }]}>
                {tr('dashboard.subtitle')}
              </Text>
            </>
          )}
          {drain && (
            <Text
              style={[
                styles.drain,
                compact && styles.drainCompact,
                { color: t.onSurface },
              ]}
            >
              {tr(`dashboard.parked_drain${drain.kwh === null ? '' : '_kwh'}`, {
                soc: `${num(drain.soc, 1)}%`,
                kwh: num(drain.kwh ?? 0, 1),
              })}
            </Text>
          )}
        </View>
        {!compact && <ThemeButton />}
      </View>
      {faults.length > 0 && (
        <View style={{ marginBottom: phone ? 12 : 16 }}>
          <FaultsCard faults={faults} />
        </View>
      )}
      <CardGrid<Id>
        cols={cols}
        gap={gap}
        fixed={fixed}
        cards={cards}
        // A card that isn't shown keeps the end.
        onOrder={next =>
          setOrder([
            ...(next as CardId[]),
            ...order.filter(id => !shown.includes(id)),
          ])
        }
        render={card}
      />
    </View>
  );
}

export default function DashboardScreen() {
  return (
    <TabbedPage>
      <Cards />
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1392 },
  // The page's own margins are wider than this page's on a phone.
  wide: { width: 'auto', marginHorizontal: -8 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    marginTop: 8,
    marginBottom: 20,
  },
  topCompact: { marginTop: 0, marginBottom: 0 },
  titles: { flexShrink: 1 },
  title: { fontSize: 32, fontWeight: '700', lineHeight: 36.8 },
  subtitle: { marginTop: 4, fontSize: 13, lineHeight: 18.2 },
  drain: { marginTop: 8, fontSize: 13, fontWeight: '600', lineHeight: 18.2 },
  drainCompact: { marginTop: 0, marginBottom: 12 },
});
