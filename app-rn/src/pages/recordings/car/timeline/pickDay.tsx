// Car: the date pill's calendar: days with footage can be picked and carry a dot, amber when they had alerts.
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import MonthGrid, { dayStart } from '@components/calendar/MonthGrid';
import { dayFromIso, isoDay } from '@lib/day';
import { timeline, useTimeline } from './native';

const timeOf = (key: string) => dayFromIso(key) ?? dayStart(Date.now());

function Calendar() {
  const t = useTheme();
  const { close } = useDialogControl();
  const day = timeOf(useTimeline(s => s.day));
  const list = useTimeline(s => s.days);
  const days = useMemo(() => {
    const footage = new Set(list?.footage);
    const alerts = new Set(list?.alerts);
    const min = list ? timeOf(list.min) : 0;
    return {
      min,
      open: (ms: number) =>
        ms >= min && (!list?.known || footage.has(isoDay(ms))),
      dot: (ms: number) =>
        alerts.has(isoDay(ms))
          ? ('alert' as const)
          : footage.has(isoDay(ms))
          ? ('plain' as const)
          : null,
    };
  }, [list]);
  const legend = (color: string, name: string) => (
    <View style={styles.legend}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
        {tr(name)}
      </Text>
    </View>
  );
  return (
    <View>
      <MonthGrid
        start={day}
        selected={[day]}
        from={day}
        to={day}
        days={days}
        onPick={ms => close(isoDay(ms))}
      />
      <View style={styles.legends}>
        {legend(t.onSurfaceVariant, 'recordings.timeline_day_legend_footage')}
        {legend(t.statusWarning, 'recordings.timeline_filter_alerts')}
      </View>
    </View>
  );
}

export async function pickTimelineDay(): Promise<void> {
  timeline.refreshDays();
  const day = await showDialog({
    content: <Calendar />,
    actions: [{ id: 'close', label: tr('common.action_cancel') }],
  });
  if (day && day !== 'close') timeline.pickDay(day);
}

const styles = StyleSheet.create({
  legends: { flexDirection: 'row', gap: 16, marginTop: 8, paddingStart: 8 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 15 },
});
