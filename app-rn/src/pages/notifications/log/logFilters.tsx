// Shared: the log's filter chips and the dialogs they open.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import i18next from '@i18n';
import { shortDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import MonthGrid, { dayStart } from '@components/calendar/MonthGrid';
import BtnGroup from '@components/buttons/BtnGroup';
import FilterChip from './FilterChip';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import {
  NO_FILTERS,
  setFilters,
  useNotifLog,
  type NotifLogState,
} from './notifLogStore';
import {
  CalendarDaysIcon,
  RotateCcwIcon,
  TagIcon,
  TriangleExclamationPointIcon,
} from '@components/icons/lucide';

const DAYS: Record<number, string> = {
  0: 'filter_all',
  7: 'filter_7d',
  30: 'filter_30d',
};
const GROUPS: Record<string, string> = {
  '': 'cat_all',
  surveillance: 'cat_surveillance',
  'vehicle.charging': 'cat_charging',
  'vehicle.security': 'cat_security',
  'vehicle.health': 'cat_vehicle',
};
const SEVERITIES: Record<string, string> = {
  '': 'sev_all',
  critical: 'sev_critical',
  warn: 'sev_warn',
  info: 'sev_info',
};

const longDate = (ms: number) =>
  new Intl.DateTimeFormat(i18next.language, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ms));

async function pickFrom(
  title: string,
  options: Record<string, string>,
  current: string,
  apply: (value: string) => void,
) {
  // An empty id would read as dismissed.
  const id = await showDialog({
    title,
    items: Object.entries(options).map(([value, text]) => ({
      id: value || 'all',
      label: tr(`notiflog.${text}`),
    })),
    selectedItem: current || 'all',
    actions: [{ id: 'cancel', label: tr('common.cancel') }],
  });
  if (id !== null && id !== 'cancel') apply(id === 'all' ? '' : id);
}

/** Presets apply at once; two taps on the calendar and Apply make a range. */
function DateSheet({ days, range }: Pick<NotifLogState, 'days' | 'range'>) {
  const t = useWebTokens();
  const { close } = useDialogControl();
  const [from, setFrom] = useState(range ? range.from : null);
  const [to, setTo] = useState(range ? dayStart(range.to) : null);
  const pick = (day: number) => {
    if (from === null || to !== null) {
      setFrom(day);
      setTo(null);
    } else {
      setFrom(Math.min(from, day));
      setTo(Math.max(from, day));
    }
  };
  const done = (change: Pick<NotifLogState, 'days' | 'range'>) => {
    close('done');
    setFilters(change);
  };
  const line = [styles.line, { backgroundColor: t.hairline }];
  return (
    <View style={styles.sheet}>
      <BtnGroup
        options={Object.entries(DAYS).map(([value, text]) => ({
          value: Number(value),
          label: tr(`notiflog.${text}`),
        }))}
        value={from === null ? days : null}
        onChange={d => done({ days: d, range: null })}
      />
      <View style={styles.divider}>
        <View style={line} />
        <Text
          style={[
            styles.dividerText,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
          ]}
        >
          {tr('notiflog.filter_custom').toUpperCase()}
        </Text>
        <View style={line} />
      </View>
      <Text
        style={[
          styles.summary,
          { color: t.onSurface, fontSize: sizes.fs.label },
        ]}
      >
        {from === null
          ? tr('notiflog.range_pick')
          : `${longDate(from)}  –  ${to === null ? '…' : longDate(to)}`}
      </Text>
      <MonthGrid
        start={from ?? Date.now()}
        selected={[from, to].filter((d): d is number => d !== null)}
        from={from ?? 0}
        to={to ?? from ?? 0}
        onPick={pick}
      />
      <WButton
        full
        label={tr('notiflog.range_apply')}
        disabled={from === null}
        onPress={() =>
          from !== null &&
          done({ days: 0, range: { from, to: dayStart(to ?? from, 1) - 1 } })
        }
      />
    </View>
  );
}

export default function LogFilters() {
  const { days, range, group, severity } = useNotifLog(
    useShallow(s => ({
      days: s.days,
      range: s.range,
      group: s.group,
      severity: s.severity,
    })),
  );
  const openDates = () =>
    showDialog({
      title: tr('notiflog.filter_date'),
      content: <DateSheet days={days} range={range} />,
      actions: [{ id: 'close', label: tr('common.close') }],
    });
  const text = (key: string) => tr(`notiflog.${key}`);
  return (
    <View style={styles.row}>
      <FilterChip
        icon={CalendarDaysIcon}
        hint={text('filter_date')}
        label={
          range
            ? `${shortDay(range.from)} – ${shortDay(range.to)}`
            : text(DAYS[days])
        }
        active={!!range || days > 0}
        onPress={openDates}
      />
      <FilterChip
        icon={TagIcon}
        hint={text('filter_category')}
        label={text(group ? GROUPS[group] : 'filter_category')}
        active={!!group}
        onPress={() =>
          pickFrom(text('filter_category'), GROUPS, group, v =>
            setFilters({ group: v }),
          )
        }
      />
      <FilterChip
        icon={TriangleExclamationPointIcon}
        hint={text('filter_severity')}
        label={text(severity ? SEVERITIES[severity] : 'filter_severity')}
        active={!!severity}
        onPress={() =>
          pickFrom(text('filter_severity'), SEVERITIES, severity, v =>
            setFilters({ severity: v }),
          )
        }
      />
      {(range || days > 0 || group || severity) && (
        <FilterChip
          icon={RotateCcwIcon}
          hint={text('reset_filters')}
          onPress={() => setFilters(NO_FILTERS)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheet: { gap: 16, alignSelf: 'center', width: '100%', maxWidth: 440 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1 },
  dividerText: { fontWeight: '700', letterSpacing: 0.5 },
  summary: { textAlign: 'center', fontWeight: '600' },
});
