// The day pill's calendar: days with footage can be picked and carry a dot, amber when they had alerts; in the
// browser also an exact time that day.
import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MonthGrid, { dayStart } from '@components/calendar/MonthGrid';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import TimePicker from '@components/forms/TimePicker';
import { tr } from '@i18n/useT';
import { dayFromIso, isoDay } from '@lib/day';
import { useTimelineColours } from './look';
import { useView, type Session } from './session';

const timeOf = (key: string) => dayFromIso(key) ?? dayStart(Date.now());

function Calendar({ session }: { session: Session }) {
  const t = useTimelineColours();
  const { close } = useDialogControl();
  const { day, today, list } = useView(session, v => ({
    day: v.day,
    today: v.today,
    list: v.days,
  }));
  const days = useMemo(() => {
    const at = (ms: number) => list?.get(isoDay(ms));
    const held = (ms: number) =>
      Number(at(ms)?.footageMs) > 0 || Number(at(ms)?.events) > 0;
    return {
      min: timeOf(session.firstDay),
      max: timeOf(today),
      open: (ms: number) => !list || held(ms),
      dot: (ms: number) =>
        Number(at(ms)?.alerts) > 0
          ? ('alert' as const)
          : held(ms)
          ? ('plain' as const)
          : null,
    };
  }, [list, session, today]);
  const [time, setTime] = useState(() => {
    const { h, mi, s } = session.zone.parts(session.t);
    return { h, mi, s };
  });
  return (
    <View>
      <MonthGrid
        start={timeOf(day)}
        selected={[timeOf(day)]}
        days={days}
        onPick={ms => close(isoDay(ms))}
      />
      <View style={styles.legend}>
        <View style={[styles.dot, { backgroundColor: t.warning }]} />
        <Text style={[styles.text, { color: t.textSoft }]}>
          {tr('tlview.filterAlerts')}
        </Text>
      </View>
      {Platform.OS === 'web' && (
        <View style={styles.time}>
          <TimePicker
            everyMinute
            hour={time.h}
            min={time.mi}
            sec={time.s}
            label={tr('tlview.ariaDate')}
            onChange={(h, mi, s) => {
              setTime({ h, mi, s });
              session.goToTime(day, h, mi, s);
            }}
          />
        </View>
      )}
    </View>
  );
}

export async function pickDay(session: Session): Promise<void> {
  session.refreshDays();
  const day = await showDialog({
    content: <Calendar session={session} />,
    actions: [{ id: 'close', label: tr('common.close') }],
  });
  if (day && day !== 'close') session.goToDay(day);
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingStart: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 15 },
  time: { alignItems: 'center', marginTop: 12 },
});
