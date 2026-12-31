// Shared: Advanced mode: the last 90 seconds, capturing a phone's signal, and the limits and times.
import React, { useCallback, useContext, useMemo } from 'react';
import { PageLookContext } from '@components/cards/changed';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Line, Path } from 'react-native-svg';
import { useShallow } from 'zustand/react/shallow';
import Chart, { type ChartPoint, type Plot } from '@components/charts/Chart';
import { areaPath, linePath } from '@components/charts/linePath';
import LineIcon from '@components/icons/LineIcon';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { Card, Hint, NumberField, Pair, useWidth } from './parts';
import {
  AWAY,
  controls,
  FAST_UNLOCK,
  NEAR,
  sameAddress,
  say,
  type TimingKey,
} from './proximityDraft';
import {
  capture,
  edit,
  editPhone,
  useProximity,
  type Sample,
} from './proximityStore';
import { liveView } from './view/live';
import { pausedByCar } from './view/phones';
import { signalText, type Live } from './view/common';
import { useProximityLive } from './useProximityLive';
import { AwayIcon, NearIcon } from '@components/icons/lineIcons';

const SPAN = 90000;

const thresholdsOf = ({ draft, viewAddress }: Live) => {
  const phone = draft.phones.find(p => sameAddress(p.address, viewAddress));
  const level = (text: string | undefined, fallback: number) =>
    text?.trim() && Number.isFinite(Number(text)) ? Number(text) : fallback;
  return {
    phone,
    near: level(phone?.near, NEAR),
    away: level(phone?.away, AWAY),
  };
};

function SignalChart({
  samples,
  near,
  away,
}: {
  samples: Sample[];
  near: number;
  away: number;
}) {
  const t = usePageColors();
  const { min, max } = useMemo(() => {
    const raws = samples.map(s => s.raw);
    return {
      min:
        Math.floor(Math.min(-45, away - 10, ...raws.map(r => r - 5)) / 5) * 5,
      max: Math.ceil(Math.max(5, near + 10, ...raws.map(r => r + 5)) / 5) * 5,
    };
  }, [samples, near, away]);
  const y = useCallback((v: number) => (v - min) / (max - min), [min, max]);
  const end = samples.length ? samples[samples.length - 1].time : 0;
  const points = useMemo<ChartPoint[]>(
    () =>
      samples.map(s => ({
        x: Math.max(0, 1 - (end - s.time) / SPAN),
        y: y(s.filtered),
        color: t.primary,
        lines: [
          `${say('legend_filtered')} ${signalText(s.filtered)}`,
          `${say('legend_raw')} ${signalText(s.raw)}`,
        ],
      })),
    [samples, end, y, t.primary],
  );
  const draw = useCallback(
    (p: Plot) => {
      const line = (of: (s: Sample) => number) =>
        samples.map((s, i) => ({ x: p.x(points[i].x), y: p.y(y(of(s))) }));
      const filtered = line(s => s.filtered);
      const limit = (value: number, stroke: string) => (
        <Line
          x1={p.x(0)}
          x2={p.x(1)}
          y1={p.y(y(value))}
          y2={p.y(y(value))}
          stroke={stroke}
          strokeDasharray="5 6"
          opacity={0.6}
        />
      );
      return (
        <>
          <Path
            d={areaPath(filtered, p.y(0))}
            fill={t.primary}
            opacity={0.12}
          />
          <Path
            d={linePath(line(s => s.raw))}
            fill="none"
            stroke={t.tertiary}
            strokeWidth={1.4}
            opacity={0.65}
          />
          <Path
            d={linePath(filtered)}
            fill="none"
            stroke={t.primary}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {limit(near, t.primary)}
          {limit(away, t.tertiary)}
        </>
      );
    },
    [samples, points, y, near, away, t.primary, t.tertiary],
  );
  return (
    <Chart
      height={190}
      label={say('chart_description')}
      ticks={[0, 1].map(at => ({ at, label: signalText(at ? max : min) }))}
      endTicks={[
        { at: y(near), label: signalText(near) },
        { at: y(away), label: signalText(away) },
      ]}
      axis={['', '', '']}
      points={points}
      draw={draw}
    />
  );
}

export function ChartCard() {
  const t = usePageColors();
  const live = useProximityLive();
  const samples = useProximity(s => s.samples);
  if (!live) return null;
  const { near, away } = thresholdsOf(live);
  const on = !!live.status.config?.enabled;
  const legend = (key: string, color: string) => (
    <View style={styles.legend}>
      <View style={[styles.stroke, { backgroundColor: color }]} />
      <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
        {say(key)}
      </Text>
    </View>
  );
  return (
    <Card
      eyebrow="eyebrow_timeline"
      title={say('chart_title')}
      end={
        <View style={styles.legends}>
          {legend('legend_raw', t.tertiary)}
          {legend('legend_filtered', t.primary)}
        </View>
      }
    >
      <View style={styles.chart}>
        {samples.length ? (
          <SignalChart samples={samples} near={near} away={away} />
        ) : (
          <Text style={[styles.empty, { color: t.outline }]}>
            {say(
              !on
                ? 'chart_enable'
                : pausedByCar(live)
                ? 'phone_vehicle_on_title'
                : 'chart_waiting',
            )}
          </Text>
        )}
      </View>
      <View style={styles.footer}>
        <Text style={[styles.small, { color: t.outline }]}>
          {on
            ? say('chart_readings', { count: samples.length })
            : say('keyfob_monitoring_off')}
        </Text>
        <Text style={[styles.small, { color: t.outline }]}>
          {say('chart_footer')}
        </Text>
      </View>
    </Card>
  );
}

function CalibrationCard({ live }: { live: Live }) {
  const { onePage: own } = useContext(PageLookContext);
  const t = usePageColors();
  const { saving, capturing, captured, captures } = useProximity(
    useShallow(s => ({
      saving: s.saving,
      capturing: s.capturing,
      captured: s.captured,
      captures: s.captures[live.viewAddress],
    })),
  );
  const ready = liveView(live).canCapture && !saving && !capturing;
  const button = (side: 'near' | 'away') => {
    const c = captures?.[side];
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
        disabled={!ready}
        onPress={() => capture(side)}
        style={({ pressed }) => [
          styles.capture,
          {
            backgroundColor: pressed ? t.well : t.card,
            borderColor: pressed ? t.primary : t.outlineVariant,
          },
          !ready && styles.disabled,
        ]}
      >
        <LineIcon
          icon={side === 'near' ? NearIcon : AwayIcon}
          size={24}
          color={side === 'near' ? t.primary : t.tertiary}
          strokeWidth={1.7}
        />
        <Text style={[styles.strong, { color: t.onSurface }]}>
          {say(`capture_${side}`)}
        </Text>
        <Text style={[styles.small, { color: t.outline }]}>
          {c
            ? say('capture_value', {
                value: signalText(c.value),
                count: c.sampleCount,
              })
            : say('capture_none')}
        </Text>
      </Pressable>
    );
  };
  return (
    <Card eyebrow="eyebrow_calibration" title={say('calibration_title')}>
      <Text style={[styles.copy, { color: t.onSurfaceVariant }]}>
        {say('calibration_copy')}
      </Text>
      <View style={styles.captures}>
        {button('near')}
        {button('away')}
      </View>
      <Hint
        text={say(
          !live.status.config?.advancedMode
            ? own
              ? 'calibration_save_own'
              : 'calibration_save_advanced'
            : captured
            ? `capture_added_${captured}`
            : 'calibration_detail',
        )}
      />
    </Card>
  );
}

function LimitsCard({ live }: { live: Live }) {
  const t = usePageColors();
  const saving = useProximity(s => s.saving);
  const { draft, status } = live;
  const { phone } = thresholdsOf(live);
  const can = controls(draft, status, saving);
  const limit = (side: 'near' | 'away') => (
    <View style={styles.limit}>
      <View style={styles.limitText}>
        <Text style={[styles.strong, { color: t.onSurface }]}>
          {say(`${side}_threshold`)}
        </Text>
        <Text style={[styles.small, { color: t.outline }]}>
          {say(`${side}_threshold_hint`)}
        </Text>
      </View>
      <TextInputField
        width={96}
        value={phone?.[side] ?? String(side === 'near' ? NEAR : AWAY)}
        disabled={saving || !phone}
        onChangeText={text =>
          phone && editPhone(phone.address, { [side]: text })
        }
      />
      <Text style={[styles.tiny, { color: t.outline }]}>RSSI</Text>
    </View>
  );
  const time = (key: TimingKey, label: string, enabled = can.any) => (
    <NumberField
      label={say(label)}
      unit={say('seconds_unit')}
      value={draft[key]}
      disabled={!enabled}
      onChange={text => edit({ [key]: text })}
    />
  );
  return (
    <Card eyebrow="eyebrow_boundaries" title={say('threshold_title')}>
      {limit('near')}
      {limit('away')}
      <View style={styles.scale}>
        <Text style={[styles.tiny, { color: t.tertiary }]}>
          {say('state_away_title')}
        </Text>
        <View style={[styles.bar, { backgroundColor: t.tertiary }]} />
        <Text style={[styles.tiny, { color: t.outline }]}>
          {say('hold_current_state')}
        </Text>
        <View style={[styles.bar, { backgroundColor: t.primary }]} />
        <Text style={[styles.tiny, { color: t.primary }]}>
          {say('chart_near_label')}
        </Text>
      </View>
      <Hint text={say('gap_hint')} />
      <View style={styles.times}>
        <Pair>
          {time('nearWindow', 'unlock_filter_window')}
          {time('nearDwell', 'unlock_confirmation')}
        </Pair>
        <View style={styles.start}>
          <WButton
            secondary
            label={say('fast_unlock_defaults')}
            disabled={!can.action}
            onPress={() => edit(FAST_UNLOCK)}
          />
        </View>
        <Hint text={say('unlock_confirmation_hint')} />
        <Pair>
          {time('window', 'departure_filter_window')}
          {time('dwell', 'lock_confirmation')}
        </Pair>
        {time('cooldown', 'action_cooldown', can.action)}
        <Hint text={say('timing_defaults_hint')} />
        <Pair>
          {time('relockGrace', 'relock_grace', can.action)}
          {time('postLockQuiet', 'post_lock_quiet', can.action)}
        </Pair>
        <Hint text={say('grace_quiet_hint')} />
      </View>
    </Card>
  );
}

export function SignalSettings() {
  const { stacked } = useWidth();
  const live = useProximityLive(true);
  if (!live) return null;
  return (
    <View style={[styles.settings, !stacked && styles.side]}>
      <View style={!stacked && styles.column}>
        <CalibrationCard live={live} />
      </View>
      <View style={!stacked && styles.column}>
        <LimitsCard live={live} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: 10, lineHeight: 15 },
  tiny: { fontSize: 9 },
  strong: { fontSize: 12, fontWeight: '500' },
  legends: { flexDirection: 'row', gap: 16 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stroke: { width: 12, height: 2 },
  chart: { minHeight: 190, marginTop: 14, justifyContent: 'center' },
  empty: { fontSize: 12, textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  settings: { gap: 16 },
  side: { flexDirection: 'row' },
  column: { flex: 1, flexBasis: 0, minWidth: 0 },
  copy: { marginTop: 16, fontSize: 12, lineHeight: 19.2 },
  captures: { flexDirection: 'row', gap: 12, marginVertical: 18 },
  capture: {
    flex: 1,
    gap: 10,
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  disabled: { opacity: 0.55 },
  limit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  limitText: { flex: 1, gap: 5 },
  scale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 22,
    marginBottom: 6,
  },
  bar: { flex: 1, height: 2, opacity: 0.6 },
  times: { gap: 16, marginTop: 18 },
  start: { alignItems: 'flex-start' },
});
