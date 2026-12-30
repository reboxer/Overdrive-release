// Shared: Maintenance: what has to be done to the car again after some distance or time, and the form that adds more.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  maintenanceApi,
  type Maintenance,
  type NewReminder,
} from '@api/endpoints/maintenance';
import { put } from '@api/queries';
import { numberFormat } from '@i18n/formats';
import { tr } from '@i18n/useT';
import { useRead } from '@hooks/useRead';
import { dayFromIso, isoDay } from '@lib/day';
import { KM_TO_MI } from '@lib/units';
import { showToast } from '@platform/toast';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';
import AutoGrid from '@components/cards/AutoGrid';
import WCard from '@components/cards/WCard';
import LoadFailed from '@components/feedback/LoadFailed';
import DateField from '@components/forms/DateField';
import FormField, { FormGroup } from '@components/forms/FormField';
import TabbedPage from '@components/layout/TabbedPage';
import { SettingDesc } from '@components/rows/SettingRow';
import ReminderRow from './ReminderRow';

const KEY = ['maintenance'];
/** Due at noon: a day later or earlier elsewhere would be wrong. */
const NOON_MS = 12 * 3600e3;

type Send = () => Promise<Maintenance>;

function AddCard({
  mi,
  odometerKm,
  busy,
  onAdd,
}: {
  mi: boolean;
  odometerKm: number;
  busy: boolean;
  onAdd: (item: NewReminder) => Promise<boolean>;
}) {
  const unit = mi ? 'mi' : 'km';
  const [name, setName] = useState('');
  const [distance, setDistance] = useState('');
  const [months, setMonths] = useState('');
  // Today's distance until something else is typed.
  const [lastTyped, setLast] = useState<string | null>(null);
  const [date, setDate] = useState(() => isoDay(Date.now()));
  const here = Math.round(mi ? odometerKm * KM_TO_MI : odometerKm);
  const last = lastTyped ?? (odometerKm >= 0 ? String(here) : '');

  const km = (text: string, none: number) => {
    const n = parseFloat(text);
    return isNaN(n) ? none : Math.round(mi ? n / KM_TO_MI : n);
  };
  const add = async () => {
    const day = dayFromIso(date);
    const added = await onAdd({
      name: name.trim(),
      intervalKm: km(distance, 0),
      intervalMonths: parseInt(months, 10) || 0,
      lastDoneKm: km(last, -1),
      lastDoneMs: day === null ? 0 : day + NOON_MS,
    });
    if (added) setName('');
  };
  return (
    <WCard title={tr('maintenance.add_title')} fold="never">
      <AutoGrid min={200} gap={12}>
        <FormField
          label={tr('maintenance.name')}
          value={name}
          maxLength={80}
          onChangeText={setName}
        />
        <FormField
          label={tr(`maintenance.interval_${unit}`)}
          value={distance}
          keyboardType="numeric"
          onChangeText={setDistance}
        />
        <FormField
          label={tr('maintenance.interval_months')}
          value={months}
          keyboardType="numeric"
          onChangeText={setMonths}
        />
        <FormField
          label={tr(`maintenance.last_done_${unit}`)}
          value={last}
          keyboardType="numeric"
          onChangeText={setLast}
        />
        <FormGroup label={tr('maintenance.last_done_date')}>
          <DateField
            stretch
            label={tr('maintenance.last_done_date')}
            value={date}
            onChange={setDate}
          />
        </FormGroup>
      </AutoGrid>
      <View style={styles.hint}>
        <SettingDesc text={tr('maintenance.hint')} />
      </View>
      <View style={styles.start}>
        <WButton label={tr('maintenance.add')} disabled={busy} onPress={add} />
      </View>
    </WCard>
  );
}

export default function MaintenanceScreen() {
  const t = usePageColors();
  const { data, failed, again } = useRead(KEY, maintenanceApi.read);
  const [busy, setBusy] = useState(false);

  /** True when the car took it. */
  const change = async (send: Send): Promise<boolean> => {
    setBusy(true);
    try {
      await put(KEY, await send());
      return true;
    } catch (e) {
      showToast((e as Error).message || tr('common.error'), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const items = data?.items ?? [];
  const mi = data?.distanceUnit === 'mi';
  const distance = (km: number) =>
    `${numberFormat({}).format(Math.round(mi ? km * KM_TO_MI : km))} ${
      mi ? 'mi' : 'km'
    }`;
  return (
    <TabbedPage>
      {failed && <LoadFailed onRetry={again} />}
      {data && (
        <>
          <WCard>
            {items.length === 0 && (
              <Text
                style={[
                  styles.empty,
                  { color: t.onSurfaceVariant, fontSize: sizes.fs.body },
                ]}
              >
                {tr('maintenance.empty')}
              </Text>
            )}
            {items.map((item, i) => (
              <ReminderRow
                key={item.id}
                item={item}
                first={i === 0}
                busy={busy}
                distance={distance}
                onDone={() => change(() => maintenanceApi.done(item.id))}
                onRemove={() =>
                  change(() =>
                    maintenanceApi.save(items.filter(x => x.id !== item.id)),
                  )
                }
              />
            ))}
          </WCard>
          <AddCard
            mi={mi}
            odometerKm={data.odometerKm}
            busy={busy}
            onAdd={item => change(() => maintenanceApi.save([...items, item]))}
          />
        </>
      )}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  empty: { lineHeight: 24 },
  hint: { marginTop: 14 },
  start: { flexDirection: 'row', marginTop: 14 },
});
