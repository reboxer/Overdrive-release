// Shared: one month of days for the period calendars; days with something to list can carry a dot.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { ChevronLeftIcon, ChevronRightIcon } from '@components/icons/lucide';

/** The times of what the last N days hold. */
export type DayMarks = (days: number, signal: AbortSignal) => Promise<number[]>;

/** Which days can be picked, when not every past one can, and their dots. */
interface DayInfo {
  min: number;
  open: (day: number) => boolean;
  dot: (day: number) => 'plain' | 'alert' | null;
}

const DAY_MS = 86400000;
const GAP = 4;

/** Midnight at the start of a day, shifted by whole days (safe over clock changes). */
export function dayStart(ms: number, shift = 0): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + shift).getTime();
}

const monthStart = (ms: number, shift = 0) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth() + shift, 1).getTime();
};

const text = (ms: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(i18next.language, options).format(new Date(ms));

export default function MonthGrid({
  start,
  selected: chosen,
  from,
  to,
  marks,
  days,
  first,
  onPick,
}: {
  /** The month shown first holds this day. */
  start: number;
  selected: number[];
  /** The days between them are tinted. */
  from: number;
  to: number;
  marks?: DayMarks;
  days?: DayInfo;
  /** The days from this one on can be picked, not the past ones. */
  first?: number;
  onPick: (day: number) => void;
}) {
  const t = useWebTokens();
  const fs = sizes.fs;
  const [month, setMonth] = useState(() => monthStart(start));
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const today = dayStart(Date.now());
  const car = sizes.button.height > 48;
  const cell = car ? 56 : 48;

  useEffect(() => {
    if (!marks) return;
    const count = Math.ceil((Date.now() - month) / DAY_MS) + 1;
    if (count < 1) return;
    const abort = new AbortController();
    marks(count, abort.signal).then(
      times =>
        !abort.signal.aborted &&
        setMarked(new Set(times.map(ms => dayStart(ms)))),
      () => undefined,
    );
    return () => abort.abort();
  }, [month, marks]);

  // Whole weeks from the Sunday on or before the 1st.
  const sunday = dayStart(month, -new Date(month).getDay());
  const weeks = [0, 1, 2, 3, 4, 5]
    .map(w => [0, 1, 2, 3, 4, 5, 6].map(d => dayStart(sunday, w * 7 + d)))
    // Under this many marks, no room for weeks of another month.
    .filter(w => !days || w.some(ms => monthStart(ms) === month));
  const nav = (label: string, icon: LineArt, shift: number) => {
    const target = monthStart(month, shift);
    const off =
      (first !== undefined && target < monthStart(first)) ||
      (!!days && (target < monthStart(days.min) || target > monthStart(today)));
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => setMonth(m => monthStart(m, shift))}
        style={[
          styles.nav,
          {
            width: cell,
            height: cell,
            borderRadius: cell / 2,
            backgroundColor: t.cssWell,
          },
          off && styles.closed,
        ]}
      >
        <LineIcon icon={icon} size={20} color={t.onSurfaceVariant} />
      </Pressable>
    );
  };
  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: t.onSurface, fontSize: fs.title }]}
        >
          {text(month, { month: 'long', year: 'numeric' })}
        </Text>
        {nav(tr('notiflog.prev'), ChevronLeftIcon, -1)}
        {nav(tr('notiflog.next'), ChevronRightIcon, 1)}
      </View>
      <View style={styles.week}>
        {weeks[0].map(ms => (
          <Text
            key={ms}
            style={[
              styles.weekday,
              { color: t.onSurfaceVariant, fontSize: fs.caption },
            ]}
          >
            {text(ms, { weekday: 'short' })}
          </Text>
        ))}
      </View>
      {weeks.map(week => (
        <View key={week[0]} style={styles.week}>
          {week.map(ms => {
            const selected = chosen.includes(ms);
            const closed =
              first === undefined
                ? ms > today || (!!days && !days.open(ms))
                : ms < first;
            const mark = days?.dot(ms) ?? (marked.has(ms) ? 'marked' : null);
            const other = monthStart(ms) !== month;
            const ink = selected
              ? t.onPrimary
              : other || closed
              ? t.onSurfaceVariant
              : t.onSurface;
            const background = selected
              ? t.primary
              : ms >= from && ms <= to
              ? t.primarySoft
              : ms === today
              ? t.cssWell
              : 'transparent';
            return (
              <Pressable
                key={ms}
                accessibilityRole="button"
                accessibilityLabel={text(ms, { dateStyle: 'long' })}
                accessibilityState={{ selected, disabled: closed }}
                disabled={closed}
                onPress={() => onPick(ms)}
                style={[
                  styles.day,
                  { height: cell, backgroundColor: background },
                  other && styles.other,
                  closed && styles.closed,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    { color: ink, fontSize: fs.label },
                    (selected || ms === today) && styles.bold,
                  ]}
                >
                  {new Date(ms).getDate()}
                </Text>
                {mark && (
                  <View
                    style={[
                      styles.dot,
                      days && styles.dotLarge,
                      {
                        backgroundColor: selected
                          ? t.onPrimary
                          : mark === 'marked'
                          ? t.primary
                          : mark === 'alert'
                          ? t.warning
                          : t.onSurfaceVariant,
                      },
                    ]}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { alignSelf: 'center', width: '100%', maxWidth: 440 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  title: { flex: 1, fontWeight: '600' },
  nav: { alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
  weekday: {
    flex: 1,
    paddingVertical: 8,
    textAlign: 'center',
    fontWeight: '600',
  },
  day: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  dayText: { fontWeight: '500', fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  other: { opacity: 0.5 },
  closed: { opacity: 0.3 },
  dot: {
    position: 'absolute',
    bottom: 5,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  dotLarge: { bottom: 7, width: 6, height: 6, borderRadius: 3 },
});
