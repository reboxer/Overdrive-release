// Shared: the Driver Score gauge (trips.js renderScoreCircle).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PLACED } from '@theme/sides';
import type { DrivingDna } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import type { Units } from '@lib/tripFormat';
import { CRITERIA, criterionTip, valueOf } from './criteria';
import { GaugeTile, GaugePill, Ring } from './Gauge';
import { LightbulbIcon, StarIcon } from '@components/icons/lucide';
const STAR =
  '<path d="M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96z" fill="currentColor" stroke="none"/>';

type Tier = 'poor' | 'average' | 'good' | 'excellent';

const TIERS: { id: Tier; from: number; color: string; zone: string }[] = [
  { id: 'poor', from: 0, color: '#EF4444', zone: 'excellent_zone' },
  { id: 'average', from: 40, color: '#F59E0B', zone: 'average_zone' },
  { id: 'good', from: 60, color: '#00D4AA', zone: 'good_zone' },
  { id: 'excellent', from: 80, color: '#22C55E', zone: 'high_zone' },
];

const tierOf = (score: number) =>
  [...TIERS].reverse().find(x => score >= x.from) ?? TIERS[0];

export default function ScoreCard({
  dna,
  units,
  width,
}: {
  dna: DrivingDna | null;
  units: Units;
  width: number;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const score = Math.round(dna?.overall || 0);
  const tier = tierOf(score);
  const ink: Record<Tier, [string, string]> = {
    excellent: [t.primary, t.primarySoft],
    good: [t.tertiary, t.tertiarySoft],
    average: [t.onWarningSoft, t.warningSoft],
    poor: [t.bad, t.badSoft],
  };
  const scored = !!dna && score > 0;
  const name = tr(
    `trip.tier.${tier.id === 'poor' ? 'needs_improvement' : tier.id}`,
  );
  const weakest = scored
    ? CRITERIA.map(c => ({ c, value: valueOf(dna, c) })).reduce((a, b) =>
        b.value < a.value ? b : a,
      )
    : null;
  const small = { fontSize: fs.caption, lineHeight: fs.caption * 1.45 };
  const note = (
    <>
      <Text style={[styles.head, { color: t.onSurface, fontSize: fs.body }]}>
        {scored
          ? tr('trip.score_summary', { label: name, score })
          : tr('trip.card.driver_score')}
      </Text>
      <View style={styles.zones}>
        {TIERS.map(x => {
          const on = scored && x.id === tier.id;
          const [fg, bg] = on ? ink[x.id] : [t.onSurfaceVariant, t.wellStrong];
          return (
            <View key={x.id} style={[styles.zone, { backgroundColor: bg }]}>
              {on && (
                <View style={[styles.check, PLACED, { borderColor: fg }]} />
              )}
              <Text style={[styles.bold, { color: fg, fontSize: fs.caption }]}>
                {tr(`trip.score_descriptors.${x.zone}`)}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[small, { color: t.onSurfaceVariant }]}>
        {tr(scored ? `trip.tier_desc.${tier.id}` : 'trip.card.score_tooltip')}
      </Text>
      <View style={[styles.tip, { borderTopColor: t.hairline }]}>
        <LineIcon icon={LightbulbIcon} size={14} color={t.primary} />
        <Text style={[small, styles.flex, { color: t.primary }]}>
          {weakest
            ? tr('trip.weakest_tip', {
                area: tr(`trip.criteria.${weakest.c.text}.label`),
                val: weakest.value,
                tip: criterionTip(weakest.c, units),
              })
            : tr('trip.drive_more_for_tips')}
        </Text>
      </View>
    </>
  );
  return (
    <GaugeTile
      icon={StarIcon}
      title={tr('trip.card.driver_score')}
      tint={
        scored
          ? tier.id === 'good'
            ? [`${tier.color}14`, '#0EA5E90F']
            : [`${tier.color}1A`, `${tier.color}0A`]
          : undefined
      }
      note={note}
      width={width}
    >
      <Ring share={score / 100} color={tier.color} glow={8}>
        <LineIcon
          icon={STAR}
          size={20}
          color={scored ? tier.color : t.onSurfaceVariant}
        />
        <Text style={[styles.number, { color: t.onSurface }]}>
          {scored ? score : '--'}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
          /100
        </Text>
      </Ring>
      <GaugePill
        text={scored ? name : '--'}
        ink={scored ? ink[tier.id][0] : t.onSurfaceVariant}
        back={scored ? ink[tier.id][1] : t.wellStrong}
      />
    </GaugeTile>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '600' },
  number: {
    marginTop: 4,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  head: { marginBottom: 8, fontWeight: '600' },
  zones: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  zone: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  check: {
    width: 8,
    height: 4,
    marginBottom: 3,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    transform: [{ rotate: '-45deg' }],
  },
  tip: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
});
