// Shared: a charge's time, battery level and place, and the table of its numbers.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ChargingSession } from '@api/endpoints/charging';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { dist, money, type Units } from '@lib/tripFormat';
import {
  dateTime,
  degrees,
  energyText,
  isApproximate,
  isChargingNow,
  isPoisoned,
  kindLabel,
  kindOf,
  kw,
  livePowerOf,
  minutesText,
  peakOf,
  placeOf,
  socSpan,
  socText,
  stopText,
  tempOf,
} from '../chargingFormat';
import { useChargingLayout } from '../chargingLayout';
import { EstimateNote } from '../Notes';
import { pointOf } from '../settings/tariffMatch';
import { END } from '@theme/sides';
import ProgressBar from '@components/feedback/ProgressBar';
import { useTile } from '@theme/surface';
import { BatteryUprightIcon, OdometerIcon } from '@components/icons/lineIcons';
import {
  ActivityIcon,
  ClockIcon,
  MapPinIcon,
  PenLineIcon,
  Plug2Icon,
  RouteIcon,
  ThermometerIcon,
  UnplugIcon,
  WalletIcon,
  ZapIcon,
} from '@components/icons/lucide';

export function Overview({ session: s }: { session: ChargingSession }) {
  const t = usePageColors();
  const tile = useTile();
  const { overviewRow: row } = useChargingLayout();
  const fs = sizes.fs;
  const now = isChargingNow(s);
  const place = placeOf(s);
  const at = pointOf(s);
  const caption = { color: t.onSurfaceVariant, fontSize: fs.caption };
  const value = (text: string) => (
    <Text style={[styles.value, { color: t.onSurface, fontSize: fs.title }]}>
      {text}
    </Text>
  );
  const items = [
    {
      icon: ClockIcon,
      body: (
        <>
          <Text style={caption}>
            {tr(now ? 'charge.detail_time_so_far' : 'charge.detail_duration')}
          </Text>
          {value(minutesText(s.durationMinutes))}
          <Text style={[caption, styles.below]}>
            {`${tr('charge.detail_started')} ${dateTime(s.startTime)}`}
          </Text>
        </>
      ),
    },
    {
      icon: BatteryUprightIcon,
      body: (
        <>
          <View style={styles.between}>
            <Text style={caption}>{tr('charge.hero_soc')}</Text>
            <Text style={caption}>{socCaption(s)}</Text>
          </View>
          {value(socText(s.startSoc, s.endSoc) ?? '--')}
          <ProgressBar
            percent={socSpan(s).to}
            color={kindOf(s) === 'dc' ? t.tertiary : undefined}
            style={styles.track}
          />
        </>
      ),
    },
  ];
  if (place)
    items.push({
      icon: MapPinIcon,
      body: (
        <>
          <Text style={caption}>{tr('charge.detail_location')}</Text>
          <View style={[styles.between, styles.wrap]}>
            {value(place)}
            {at && (
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  openUrl(
                    `https://www.google.com/maps/search/?api=1&query=${at.lat},${at.lng}`,
                  )
                }
                style={[
                  styles.map,
                  {
                    minHeight: sizes.button.height > 48 ? 56 : 44,
                    backgroundColor: t.well,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.bold,
                    { color: t.primary, fontSize: fs.label },
                  ]}
                >
                  {tr('charge.view_on_map')}
                </Text>
              </Pressable>
            )}
          </View>
        </>
      ),
    });
  return (
    <View style={[styles.panel, tile, row && styles.row]}>
      {items.map((x, i) => (
        <View
          key={i}
          style={[
            styles.item,
            row && styles.flex,
            { borderColor: t.hairline },
            i > 0 && (row ? styles.lineStart : styles.lineTop),
          ]}
        >
          <View style={[styles.icon, { backgroundColor: t.well }]}>
            <LineIcon icon={x.icon} size={20} color={t.onSurfaceVariant} />
          </View>
          <View style={styles.flex}>{x.body}</View>
        </View>
      ))}
    </View>
  );
}

export const socCaption = (s: ChargingSession) =>
  tr(
    isChargingNow(s) ? 'charge.detail_start_now' : 'charge.detail_start_end',
  ).replace('->', '→');

export function Metrics({
  session: s,
  units,
  onEditCost,
}: {
  session: ChargingSession;
  units: Units;
  onEditCost: () => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  const { twoCols } = useChargingLayout();
  const fs = sizes.fs;
  const now = isChargingNow(s);
  const live = livePowerOf(s);
  const guessedPower = live > 0 && s.isEstimated === true;
  const guessedEnergy = isApproximate(s);
  const mark = guessedEnergy ? '~' : '';
  const temp = tempOf(s);
  const priced = (s.cost ?? -1) >= 0;
  const rate = s.electricityRate;
  const perKwh = (v: number) =>
    `${money(v, units.currency)}${tr('charge.per_kwh')}`;
  const unmeasured = tr('charge.not_measured');
  const average =
    !isPoisoned(s) && (s.avgPower ?? 0) > 0 ? kw(s.avgPower!) : unmeasured;

  interface Line {
    icon: LineArt;
    label: string;
    value: string;
    note?: string;
    edit?: boolean;
  }
  const columns: Line[][] = [
    [
      {
        icon: BatteryUprightIcon,
        label: tr('charge.detail_energy_added'),
        value: energyText(s),
      },
      {
        icon: ActivityIcon,
        label: tr(
          now ? 'charge.detail_current_power' : 'charge.detail_avg_power',
        ),
        value: now
          ? live > 0
            ? `${guessedPower ? '≈' : ''}${kw(live)}`
            : '--'
          : average,
      },
      {
        icon: ZapIcon,
        label: tr('charge.detail_peak_power'),
        value: peakOf(s) > 0 ? kw(peakOf(s)) : unmeasured,
      },
      {
        icon: MapPinIcon,
        label: tr('charge.detail_range_gained'),
        value:
          (s.rangeGained ?? 0) > 0 ? mark + dist(s.rangeGained!, units) : '--',
      },
      {
        icon: OdometerIcon,
        label: tr('charge.detail_odometer'),
        value:
          (s.startOdometerKm ?? 0) > 0 ? dist(s.startOdometerKm!, units) : '--',
      },
      {
        icon: RouteIcon,
        label: tr('charge.detail_since_last_charge'),
        value:
          (s.kmSinceLastCharge ?? -1) >= 0
            ? dist(s.kmSinceLastCharge!, units)
            : '--',
      },
    ],
    [
      {
        icon: WalletIcon,
        label: tr('charge.detail_cost'),
        value: priced ? mark + money(s.cost!, units.currency) : '--',
        note:
          priced && rate != null && rate >= 0 && !s.tariffLabel
            ? `(${perKwh(rate)})`
            : undefined,
        edit: true,
      },
      { icon: Plug2Icon, label: tr('charge.detail_type'), value: kindLabel(s) },
      {
        icon: ThermometerIcon,
        label: tr('charge.detail_temp'),
        value: temp === null ? '--' : degrees(temp),
      },
      {
        icon: ClockIcon,
        label: tr('charge.detail_time_to_full'),
        value:
          now && (s.timeToFullMin ?? 0) > 0
            ? minutesText(s.timeToFullMin)
            : '--',
      },
    ],
  ];
  if (s.tariffLabel)
    columns[1].push({
      icon: MapPinIcon,
      label: tr('charge.detail_tariff'),
      value: [s.tariffLabel, (rate ?? 0) > 0 && perKwh(rate!)]
        .filter(Boolean)
        .join(' · '),
    });

  const stop = stopText(s);
  if (stop)
    columns[1].push({
      icon: UnplugIcon,
      label: tr('charge.detail_how_it_ended'),
      value: stop,
    });

  const head = [
    styles.headText,
    { color: t.onSurfaceVariant, fontSize: fs.caption },
  ];
  return (
    <View style={[styles.panel, tile]}>
      <View style={twoCols && styles.row}>
        {columns.map((lines, c) => (
          <View
            key={c}
            style={[
              twoCols && styles.flex,
              { borderColor: t.hairline },
              twoCols && c > 0 && styles.lineStart,
            ]}
          >
            {(twoCols || c === 0) && (
              <View style={styles.head}>
                <Text style={head}>{tr('charge.detail_metric')}</Text>
                <Text style={head}>{tr('charge.detail_value')}</Text>
              </View>
            )}
            {lines.map(x => (
              <Pressable
                key={x.label}
                disabled={!x.edit}
                accessibilityRole={x.edit ? 'button' : undefined}
                accessibilityLabel={
                  x.edit
                    ? `${tr('charge.edit_cost')}, ${x.value}`
                    : `${x.label}, ${x.value}`
                }
                onPress={x.edit ? onEditCost : undefined}
                style={[
                  styles.line,
                  styles.lineTop,
                  {
                    borderColor: t.hairline,
                    minHeight: sizes.button.height > 48 ? 56 : 52,
                  },
                ]}
              >
                <LineIcon icon={x.icon} size={18} color={t.onSurfaceVariant} />
                <Text
                  style={[
                    styles.name,
                    { color: t.onSurfaceVariant, fontSize: fs.label },
                  ]}
                >
                  {x.label}
                </Text>
                <Text
                  style={[
                    styles.number,
                    { color: t.onSurface, fontSize: fs.body },
                  ]}
                >
                  {x.value}
                  {x.note && (
                    <Text
                      style={[
                        styles.note,
                        { color: t.onSurfaceVariant, fontSize: fs.label },
                      ]}
                    >
                      {` ${x.note}`}
                    </Text>
                  )}
                </Text>
                {x.edit && (
                  <LineIcon icon={PenLineIcon} size={16} color={t.primary} />
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </View>
      {(guessedPower || guessedEnergy) && (
        <View style={styles.estimate}>
          <EstimateNote />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  flex: { flex: 1, minWidth: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  lineTop: { borderTopWidth: 1 },
  lineStart: { borderStartWidth: 1 },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  value: {
    flexShrink: 1,
    marginTop: 2,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  below: { marginTop: 2 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  wrap: { flexWrap: 'wrap' },
  track: { marginTop: 8 },
  map: {
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  bold: { fontWeight: '600' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 20,
  },
  headText: {
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  name: { flex: 1 },
  number: {
    flexShrink: 1,
    maxWidth: '65%',
    fontWeight: '600',
    textAlign: END,
    fontVariant: ['tabular-nums'],
  },
  note: { fontWeight: '400' },
  estimate: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
});
