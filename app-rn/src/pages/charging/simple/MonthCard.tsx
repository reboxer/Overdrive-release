// Shared: one calendar month of charging: what it cost, where the money went, and the way to the months around it.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ChargingSession } from '@api/endpoints/charging';
import WButton from '@components/buttons/WButton';
import Skeleton from '@components/feedback/Skeleton';
import LineIcon from '@components/icons/LineIcon';
import { ChevronLeftIcon, ChevronRightIcon } from '@components/icons/lucide';
import { useCompact } from '@components/layout/layout';
import { Cell, DayCard, DayRow } from '@components/rows/DayRows';
import { monthName, timeOfDay } from '@i18n/dateText';
import { usePageColors } from '@theme/colors';
import { isRtl } from '@theme/sides';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';
import type { Charging } from '../useCharging';
import {
  lineOf,
  MONTH_LIMIT,
  monthFigures,
  monthStart,
  say,
  splitOf,
  sumOf,
} from './figures';

function Arrow({
  to,
  disabled,
  onPress,
}: {
  to: 'prev' | 'next';
  disabled: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const left = (to === 'prev') !== isRtl();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say(`${to}_month`)}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.arrow,
        { backgroundColor: pressed ? t.press : t.well },
        disabled && styles.off,
      ]}
    >
      <LineIcon
        icon={left ? ChevronLeftIcon : ChevronRightIcon}
        size={22}
        color={t.onSurface}
      />
    </Pressable>
  );
}

/** What the month came to; a charge counts in the month it began in, once it has ended. */
function Figures({
  data,
  month,
  pending,
  onPrice,
}: {
  data: Charging;
  month: number;
  pending: boolean;
  onPrice?: () => void;
}) {
  const t = usePageColors();
  const phone = useCompact();
  const { sessions, summary, units } = data;
  const tariffs = data.tariffs?.tariffs ?? [];
  const closed = sessions.filter(s => !s.inProgress);
  const sum = sumOf(closed, units.currency);
  const { cost, average, energy } = monthFigures(sum);
  const split =
    sum.money.size < 2 ? splitOf(closed, tariffs, units.currency) : [];
  const nothing = !sum.count && !cost;
  const muted = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const notes = [
    sum.unreadable && 'unreadable',
    sessions.length >= MONTH_LIMIT && 'capped',
    pending && 'current',
  ].filter((x): x is string => !!x);
  return (
    <>
      {nothing && !pending && (
        <Text style={[styles.none, { color: t.onSurfaceVariant }]}>
          {summary?.lifetimeSessions === 0
            ? say('first')
            : say('none', { month: monthName(month) })}
        </Text>
      )}
      {!nothing && (
        <View style={[styles.figures, phone && styles.wrap]}>
          {!cost && onPrice ? (
            <View style={styles.price}>
              <WButton secondary label={say('set_price')} onPress={onPrice} />
            </View>
          ) : (
            <Cell
              large
              whole={phone}
              figure={cost ?? { value: say('no_price'), label: say('cost') }}
            />
          )}
          {average && <Cell figure={average} />}
          <Cell figure={energy} />
        </View>
      )}
      {notes.map(key => (
        <Text key={key} style={[styles.note, muted]}>
          {say(key)}
        </Text>
      ))}
      {split.map(p => {
        const name = (
          <Text
            numberOfLines={1}
            style={[styles.bold, phone && styles.fill, { color: t.onSurface }]}
          >
            {p.name}
          </Text>
        );
        const what = (
          <Text
            style={[
              !phone && styles.fill,
              { color: t.onSurfaceVariant },
              { fontSize: phone ? sizes.fs.label : sizes.fs.body },
            ]}
          >
            {p.what}
          </Text>
        );
        return (
          <View key={p.id} style={[styles.part, { backgroundColor: t.well }]}>
            <View style={styles.across}>
              {name}
              {!phone && what}
              <Text style={[styles.bold, { color: t.onSurface }]}>
                {p.cost}
              </Text>
            </View>
            {phone && what}
          </View>
        );
      })}
    </>
  );
}

export default function MonthCard({
  data,
  month,
  older,
  pending,
  onMonth,
  onPrice,
}: {
  data: Charging;
  /** Its first moment. */
  month: number;
  /** There is a charge before it, as far as is known. */
  older: boolean;
  /** The charge under way began in it. */
  pending: boolean;
  onMonth: (month: number) => void;
  /** Goes to the price; only while none is set. */
  onPrice?: () => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  const { status, summary } = data;
  return (
    <View style={[styles.card, tile]}>
      <View style={styles.head}>
        <Arrow
          to="prev"
          disabled={!older || summary?.lifetimeSessions === 0}
          onPress={() => onMonth(monthStart(month, -1))}
        />
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[styles.name, { color: t.onSurface }]}
        >
          {monthName(month)}
        </Text>
        <Arrow
          to="next"
          disabled={month >= monthStart()}
          onPress={() => onMonth(monthStart(month, 1))}
        />
      </View>
      {status === 'ready' ? (
        <Figures
          data={data}
          month={month}
          pending={pending}
          onPrice={onPrice}
        />
      ) : (
        status === 'loading' && (
          <Skeleton style={[styles.waiting, { backgroundColor: t.well }]} />
        )
      )}
    </View>
  );
}

function ChargeRow({
  session,
  data,
  first,
  onOpen,
}: {
  session: ChargingSession;
  data: Charging;
  first: boolean;
  onOpen: (id: ChargingSession['id']) => void;
}) {
  const t = usePageColors();
  const phone = useCompact();
  const x = lineOf(session, data.tariffs?.tariffs ?? [], data.units);
  const what = (
    <Text
      numberOfLines={phone ? undefined : 1}
      style={[
        !phone && styles.fill,
        {
          color: t.onSurfaceVariant,
          fontSize: phone ? 14 : sizes.fs.body,
        },
      ]}
    >
      {x.what}
    </Text>
  );
  return (
    <DayRow
      time={timeOfDay(session.startTime)}
      first={first}
      onPress={() => onOpen(session.id)}
    >
      <View style={styles.across}>
        <Text
          numberOfLines={1}
          style={[
            styles.bold,
            phone ? styles.fill : styles.place,
            { color: t.onSurface },
          ]}
        >
          {x.place}
        </Text>
        {!phone && what}
        <Text
          style={
            x.priced
              ? [styles.cost, { color: t.onSurface }]
              : { color: t.onSurfaceVariant, fontSize: sizes.fs.body }
          }
        >
          {x.cost}
        </Text>
      </View>
      {phone && what}
    </DayRow>
  );
}

/** One day's charges. */
export function DayCharges({
  day,
  sessions,
  data,
  onOpen,
}: {
  day: string;
  sessions: ChargingSession[];
  data: Charging;
  onOpen: (id: ChargingSession['id']) => void;
}) {
  return (
    <DayCard day={day}>
      {sessions.map((s, i) => (
        <ChargeRow
          key={s.id}
          session={s}
          data={data}
          first={i === 0}
          onOpen={onOpen}
        />
      ))}
    </DayCard>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  head: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '600' },
  arrow: {
    width: 56,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.35 },
  figures: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginHorizontal: -8,
  },
  wrap: { flexWrap: 'wrap' },
  price: { flexGrow: 1, alignItems: 'flex-start', padding: 8 },
  none: {
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
    fontSize: sizes.fs.body,
  },
  note: { marginTop: 2 },
  part: {
    marginTop: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  across: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  fill: { flex: 1, minWidth: 0 },
  bold: { flexShrink: 1, fontSize: sizes.fs.body, fontWeight: '700' },
  place: { width: 240, flexShrink: 0 },
  cost: { fontSize: 18, fontWeight: '700' },
  waiting: { height: 88, marginTop: 10, borderRadius: 14, opacity: 0.6 },
});
