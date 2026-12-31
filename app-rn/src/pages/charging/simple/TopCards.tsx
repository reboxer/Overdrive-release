// Shared: what leads the one-page Charging: what stops it, the charge under way, and the battery in one line.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  saveChargingConfig,
  type ChargingSession,
  type LiveCharge,
} from '@api/endpoints/charging';
import ProgressBar from '@components/feedback/ProgressBar';
import LineIcon from '@components/icons/LineIcon';
import { ChevronRightIcon } from '@components/icons/lucide';
import { useCompact } from '@components/layout/layout';
import { BigCard, FixRow } from '@components/rows/BigRows';
import { Cell } from '@components/rows/DayRows';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';
import type { Charging } from '../useCharging';
import { batteryFacts, nowFigures, say } from './figures';

/** What stops the page, with the button that helps. */
export function Stopped({ data, live }: { data: Charging; live: LiveCharge }) {
  const [saving, setSaving] = useState(false);
  const { failed, status, config } = data;
  if (!failed && config?.enabled !== false) return null;
  const enable = async () => {
    setSaving(true);
    const ok = await saveChargingConfig({ enabled: true });
    setSaving(false);
    if (!ok) return showToast(say('turn_on_failed'), 'error');
    data.patchConfig({ enabled: true });
    data.retry();
  };
  const key = failed
    ? status === 'ready'
      ? 'refresh_failed'
      : 'load_failed'
    : live.charging
    ? 'off_live'
    : 'off';
  return (
    <BigCard>
      <View style={styles.stopped}>
        <FixRow
          text={say(key)}
          button={failed ? tr('common.retry') : say('turn_on')}
          disabled={saving}
          onPress={failed ? data.retry : enable}
        />
      </View>
    </BigCard>
  );
}

/** It opens once the car has its record. */
export function NowCard({
  data,
  live,
  open,
  onOpen,
}: {
  data: Charging;
  live: LiveCharge;
  open?: ChargingSession;
  onOpen: (id: ChargingSession['id']) => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  const phone = useCompact();
  const now = nowFigures(live, open, data.tariffs?.tariffs ?? [], data.units);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!open}
      onPress={() => open && onOpen(open.id)}
      style={({ pressed }) => [
        styles.now,
        tile,
        pressed && { backgroundColor: t.press },
      ]}
    >
      <View style={styles.head}>
        <View style={styles.fill}>
          <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
            {now.where}
          </Text>
          <Text style={[styles.title, { color: t.onSurface }]}>
            {now.title}
          </Text>
        </View>
        {open && (
          <LineIcon
            icon={ChevronRightIcon}
            size={22}
            color={t.onSurfaceVariant}
          />
        )}
      </View>
      {now.cells.length > 0 && (
        <View style={[styles.cells, phone && styles.wrap]}>
          {now.cells.map(value => (
            <Cell key={value} figure={{ value }} />
          ))}
        </View>
      )}
    </Pressable>
  );
}

export function BatteryLine({
  data,
  live,
}: {
  data: Charging;
  live: LiveCharge;
}) {
  const t = usePageColors();
  const tile = useTile();
  const { percent, state, more } = batteryFacts(
    live,
    data.config?.isPhev === true,
    data.units,
  );
  if (percent === null && !state && !more.length) return null;
  const fontSize = sizes.fs.body;
  const ink = { fault: t.bad, plugged: t.warning, full: t.onSurface };
  return (
    <View style={[styles.battery, tile]}>
      {percent !== null && (
        <View style={styles.level}>
          <Text style={[styles.percent, { color: t.onSurface }]}>
            {`${percent}%`}
          </Text>
          <ProgressBar percent={percent} height={10} style={styles.bar} />
        </View>
      )}
      {state && (
        <Text style={[styles.state, { color: ink[state], fontSize }]}>
          {say(state)}
        </Text>
      )}
      {more.map(text => (
        <Text key={text} style={{ color: t.onSurfaceVariant, fontSize }}>
          {text}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stopped: { marginTop: 16 },
  now: { borderRadius: 20, paddingVertical: 12, paddingHorizontal: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  fill: { flex: 1, minWidth: 0 },
  title: { marginTop: 2, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  cells: { flexDirection: 'row', marginHorizontal: -8 },
  wrap: { flexWrap: 'wrap' },
  battery: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    columnGap: 18,
    rowGap: 8,
    minHeight: 56,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  level: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  percent: { fontSize: 20, fontWeight: '700' },
  bar: { width: 120 },
  state: { fontWeight: '600' },
});
