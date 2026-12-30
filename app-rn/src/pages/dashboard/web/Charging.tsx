// Browser: the Dashboard's Charging card.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';
import Loop from '@components/motion/Loop';
import { CHARGING_DOT } from '@components/motion/motion';
import { ArrowRightIcon } from '@components/icons/lucide';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { Slack } from './CardGrid';
import { useDash } from './dashStore';
import { above, chargePower, duration, percent, sessionEnergy } from './format';
import { useDashSize } from './look';
import {
  Bar,
  CardHead,
  DashCard,
  Figure,
  Grip,
  ICON,
  Link,
  Rows,
} from './parts';

export default function Charging({ slim }: { slim: boolean }) {
  const t = usePageColors();
  const { slim: narrow } = useDashSize();
  const navigation = useNavigation();
  const c = useDash(s => s.status?.charging) ?? {};
  const state = c.fault
    ? 'fault'
    : c.charging
    ? 'charging'
    : c.full
    ? 'full'
    : c.plugged
    ? 'plugged'
    : 'idle';
  const left = c.charging ? above(c.timeToFullMin) : 0;
  const soc = finite(c.socPercent) ? c.socPercent : null;
  const facts = [
    ['soc', soc === null ? null : percent(soc)],
    ['power', c.charging ? chargePower(c) : null],
    ['session', sessionEnergy(c)],
  ] as const;
  const dot = {
    fault: t.bad,
    charging: t.tertiary,
    full: t.online,
    plugged: t.warning,
    idle: t.outline,
  }[state];
  return (
    <DashCard stretches>
      <CardHead
        kicker={tr('charge.kicker')}
        title={tr('charge.card_title')}
        start={
          <View style={[styles.icon, { backgroundColor: t.primarySoft }]}>
            <LineIcon icon={ICON.bolt} size={20} color={t.primary} />
          </View>
        }
        end={<Grip />}
      />
      <View style={[styles.state, { backgroundColor: t.primarySoft }]}>
        <Loop
          motion={state === 'charging' ? CHARGING_DOT : undefined}
          style={[styles.dot, { backgroundColor: dot }]}
        />
        <Text style={[styles.stateText, { color: t.primary }]}>
          {tr(`charge.state_${state}`)}
        </Text>
      </View>
      <Figure
        text={left ? duration(left) : '--'}
        style={[styles.big, { color: t.onSurface }]}
        unit={styles.bigUnit}
      />
      <Text style={[styles.sub, { color: t.onSurfaceVariant }]}>
        {tr('charge.metric_ttf')}
      </Text>
      <Bar
        percent={soc ?? 0}
        height={8}
        face={{ backgroundColor: t.primary }}
        style={styles.bar}
      />
      <Rows of={slim && narrow ? [2, 1] : [3]} gap={8}>
        {facts.map(([id, text]) => (
          <View key={id} style={[styles.fact, { backgroundColor: t.well }]}>
            <Text style={[styles.name, { color: t.onSurfaceVariant }]}>
              {tr(`charge.metric_${id}`)}
            </Text>
            <Figure
              text={text ?? '--'}
              style={[styles.value, { color: t.onSurface }]}
              unit={styles.valueUnit}
            />
          </View>
        ))}
      </Rows>
      <Slack />
      <Link
        label={tr('charge.open')}
        size={13}
        icon={ArrowRightIcon}
        onPress={() => navigation.navigate('charging' as never)}
        style={styles.more}
      />
    </DashCard>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 40,
    height: 40,
    marginEnd: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    minHeight: 28,
    marginBottom: 12,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  stateText: { fontSize: 12, fontWeight: '700' },
  dot: { width: 9, height: 9, borderRadius: 5 },
  big: { fontSize: 32, fontWeight: '700', lineHeight: 33.6 },
  bigUnit: { marginStart: 2, fontSize: 16, fontWeight: '600' },
  sub: { fontSize: 13, lineHeight: 21 },
  bar: { marginTop: 14, marginBottom: 16 },
  fact: { flex: 1, padding: 10, borderRadius: 12 },
  name: { marginBottom: 6, fontSize: 12, fontWeight: '500', lineHeight: 15.6 },
  value: { fontSize: 15, fontWeight: '600', lineHeight: 21 },
  valueUnit: { marginStart: 3, fontSize: 13 },
  more: { alignSelf: 'flex-start', minHeight: 44, paddingTop: 12 },
});
