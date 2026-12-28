// Browser: what opens under the timeline's day and filter buttons.
import React, { createElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import DropMenu from '@components/buttons/DropMenu';
import { tr } from '@i18n/useT';
import { useWebTokens } from '@theme/webTokens';
import { two } from '@lib/values';
import { FILTERS, type FilterKey } from './momentData';
import { DAYS_BACK, useView, type Session } from './session';
import { addDays, DAY, dayText, parseKey, weekday } from './zone';
import { useColorScheme } from '@theme/scheme';

type Trigger = (open: () => void) => React.ReactNode;

function Popover({
  width,
  trigger,
  children,
}: {
  width: number;
  trigger: Trigger;
  children: (close: () => void) => React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <DropMenu
      width={width}
      trigger={trigger}
      style={[
        styles.card,
        { backgroundColor: t.tile, borderColor: t.cardBorder },
      ]}
    >
      {children}
    </DropMenu>
  );
}

function Days({ session, close }: { session: Session; close: () => void }) {
  const t = useWebTokens();
  const light = useColorScheme() === 'light';
  const day = useView(session, v => v.day);
  const today = useView(session, v => v.today);
  const days = useView(session, v => v.days);
  const p = session.zone.parts(session.playhead);
  const first = session.zone.dayKey(
    Math.min(session.minMs, session.now() - (DAYS_BACK - 1) * DAY),
  );
  const [typed] = React.useState(() => ({
    date: day,
    time: `${two(p.h)}:${two(p.mi)}:${two(p.s)}`,
  }));
  const input = (type: 'date' | 'time', more: object) =>
    createElement('input', {
      type,
      defaultValue: typed[type],
      'aria-label': tr('tlview.ariaDate'),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        typed[type] = e.target.value;
        if (!parseKey(typed.date)) return;
        const [h, mi, s] = typed.time.split(':').map(Number);
        if (typed.time) session.goToTime(typed.date, h, mi, s || 0);
        else session.goToDay(typed.date);
      },
      style: {
        flex: '1 1 0',
        minWidth: 0,
        height: 44,
        boxSizing: 'border-box',
        padding: '0 10px',
        borderRadius: 12,
        border: `1px solid ${t.cardBorder}`,
        background: t.cssWell,
        color: t.onSurface,
        font: 'inherit',
        fontSize: 16,
        colorScheme: light ? 'light' : 'dark',
      },
      ...more,
    });
  return (
    <>
      <View style={styles.week}>
        {[6, 5, 4, 3, 2, 1, 0].map(back => {
          const key = addDays(today, -back);
          const info = days?.get(key);
          const has = Number(info?.footageMs) > 0 || Number(info?.events) > 0;
          const on = key === day;
          const { near, date } = dayText(key, today);
          const color = on
            ? t.onSecondaryContainer
            : days && !has
            ? t.outline
            : t.onSurface;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={[near, date].filter(Boolean).join(', ')}
              onPress={() => {
                close();
                session.goToDay(key);
              }}
              style={[
                styles.day,
                on && { backgroundColor: t.secondaryContainer },
              ]}
            >
              <Text style={[styles.weekday, { color }]}>{weekday(key)}</Text>
              <Text style={[styles.date, { color }]}>{parseKey(key)!.d}</Text>
              <View
                style={[
                  styles.dot,
                  has && {
                    backgroundColor:
                      Number(info?.alerts) > 0 ? t.warning : color,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.inputs}>
        {input('date', { min: first, max: today })}
        {input('time', { step: 1 })}
      </View>
    </>
  );
}

/** Any day this week, or a date and time. */
export function DayPopover({
  session,
  trigger,
  children,
}: {
  session: Session;
  trigger: Trigger;
  children?: React.ReactNode;
}) {
  return (
    <Popover width={344} trigger={trigger}>
      {close => (
        <>
          <Days session={session} close={close} />
          {children}
        </>
      )}
    </Popover>
  );
}

export const filterText = (key: FilterKey) =>
  tr(`tlview.filter${key[0].toUpperCase()}${key.slice(1)}`);
export const FILTER_KEYS = Object.keys(FILTERS) as FilterKey[];

export function FilterPopover({
  session,
  trigger,
}: {
  session: Session;
  trigger: Trigger;
}) {
  const t = useWebTokens();
  const filter = useView(session, v => v.filter);
  return (
    <Popover width={200} trigger={trigger}>
      {close =>
        FILTER_KEYS.map(key => (
          <Pressable
            key={key}
            accessibilityRole="menuitem"
            accessibilityState={{ selected: key === filter }}
            onPress={() => {
              session.setFilter(key);
              close();
            }}
            style={[
              styles.option,
              key === filter && { backgroundColor: t.secondaryContainer },
            ]}
          >
            <Text
              style={[
                styles.optionText,
                {
                  color: key === filter ? t.onSecondaryContainer : t.onSurface,
                },
              ]}
            >
              {filterText(key)}
            </Text>
          </Pressable>
        ))
      }
    </Popover>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 18 },
  week: { flexDirection: 'row', gap: 4 },
  day: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 60,
    borderRadius: 12,
  },
  weekday: { fontSize: 11 },
  date: { marginTop: 2, fontSize: 16, fontWeight: '600' },
  dot: { width: 5, height: 5, marginTop: 3, borderRadius: 3 },
  inputs: { flexDirection: 'row', gap: 8, marginTop: 10 },
  option: {
    height: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  optionText: { fontSize: 15 },
});
