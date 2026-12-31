// Shared: one charge in the list (charging.js _renderSessionCards).
import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import CardDelete from '@components/buttons/CardDelete';
import type { ChargingSession } from '@api/endpoints/charging';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { dist, money, type Units } from '@lib/tripFormat';
import ProgressBar from '@components/feedback/ProgressBar';
import {
  Readings,
  SessionFrame,
  type Reading,
} from '@features/sessions/SessionFrame';
import Pill from '@components/feedback/Pill';
import {
  energyText,
  isApproximate,
  isChargingNow,
  kindLabel,
  kindOf,
  kindTone,
  kw,
  livePowerOf,
  minutesText,
  peakOf,
  placeOf,
  socSpan,
  socText,
} from '../chargingFormat';
import type { ChargingLayout } from '../chargingLayoutTypes';
import { QualityNote } from '../Notes';
import { LIVE_DOT } from '@components/motion/motion';
import { DcChargeIcon, OdometerIcon } from '@components/icons/lineIcons';
import {
  BatteryIcon,
  CalendarIcon,
  ChevronRightIcon,
  ClockIcon,
  MapPinIcon,
  Plug2Icon,
  WalletIcon,
  ZapIcon,
} from '@components/icons/lucide';

/** Where it was, else what it cost, else how far the car had gone. */
function context(s: ChargingSession, cost: string, units: Units): Reading {
  const place = placeOf(s);
  if (place)
    return {
      icon: MapPinIcon,
      value: place,
      label: tr('charge.detail_location'),
    };
  if (cost)
    return { icon: WalletIcon, value: cost, label: tr('charge.detail_cost') };
  const odometer = s.startOdometerKm ?? 0;
  return {
    icon: odometer > 0 ? OdometerIcon : WalletIcon,
    value: odometer > 0 ? dist(odometer, units) : '--',
    label: tr('charge.detail_odometer'),
  };
}

const sinceCharge = ({ kmSinceLastCharge: km }: ChargingSession, u: Units) =>
  km != null && km >= 0
    ? tr('charge.since_last_charge', { distance: dist(km, u) })
    : undefined;

const KIND_ICON = {
  dc: DcChargeIcon,
  fast: ZapIcon,
  slow: Plug2Icon,
  unk: ZapIcon,
};

export function LiveBadge() {
  const t = usePageColors();
  return (
    <Pill
      text={tr('charge.in_progress')}
      ink={t.primary}
      back={t.primarySoft}
      dot={t.primary}
      beat={LIVE_DOT}
      style={styles.chip}
    />
  );
}

interface Props {
  session: ChargingSession;
  units: Units;
  layout: ChargingLayout;
  onOpen: (id: ChargingSession['id']) => void;
  onDelete: (id: ChargingSession['id']) => void;
}

function SessionCard({
  session: s,
  units,
  layout: L,
  onOpen,
  onDelete,
}: Props) {
  const t = usePageColors();
  const fs = sizes.fs;
  const kind = kindOf(s);
  const tone = kindTone(kind, t);
  const live = livePowerOf(s);
  const power = live || peakOf(s);
  const guessedPower = live > 0 && s.isEstimated === true;
  const guessedEnergy = isApproximate(s);
  const energy = energyText(s);
  const cost =
    (s.cost ?? 0) > 0
      ? `${guessedEnergy ? '~' : ''}${money(s.cost!, units.currency)}`
      : '';
  const span = socSpan(s);
  const cells: Reading[] = [
    {
      icon: CalendarIcon,
      value: timeOfDay(s.startTime) || '--',
      label: tr('charge.start_time'),
    },
    {
      icon: ClockIcon,
      value: minutesText(s.durationMinutes),
      label: tr('charge.duration'),
    },
    {
      icon: OdometerIcon,
      value: (s.rangeGained ?? 0) > 0 ? dist(s.rangeGained!, units) : '--',
      label: tr('charge.summary_range_gained'),
    },
    { ...context(s, cost, units), note: sinceCharge(s, units) },
  ];
  const chip = { fontSize: L.smallFs, lineHeight: L.smallFs * 1.3 };
  const note = (text: string, ink?: string, back?: string) => (
    <Pill text={text} ink={ink} back={back} style={styles.note} />
  );

  return (
    <SessionFrame
      layout={L}
      role="button"
      label={`${kindLabel(s)}, ${energy}`}
      onPress={() => onOpen(s.id)}
      end={hovered => (
        <>
          <LineIcon
            icon={ChevronRightIcon}
            size={20}
            color={t.onSurfaceVariant}
          />
          {!s.inProgress && (
            <CardDelete
              label={tr('charge.delete_session_title')}
              size={L.actionWidth}
              cardHovered={hovered}
              onPress={() => onDelete(s.id)}
            />
          )}
        </>
      )}
    >
      <View style={L.wide && styles.primary}>
        <View style={styles.wrap}>
          <View style={[styles.chip, { backgroundColor: tone.back }]}>
            <LineIcon icon={KIND_ICON[kind]} size={14} color={tone.ink} />
            <Text style={[styles.kind, chip, { color: tone.ink }]}>
              {kindLabel(s).toUpperCase()}
            </Text>
          </View>
          {power > 0 && (
            <View style={[styles.chip, { backgroundColor: t.wellStrong }]}>
              <Text style={[styles.strong, chip, { color: t.onSurface }]}>
                {`${guessedPower ? '≈' : ''}${kw(power)}`}
              </Text>
            </View>
          )}
        </View>
        <View style={[styles.wrap, styles.energyRow]}>
          <Text
            style={[
              styles.energy,
              {
                color: t.onSurface,
                fontSize: fs.headline,
                lineHeight: Math.ceil(fs.headline * 1.2),
              },
            ]}
          >
            {energy}
          </Text>
          {cost !== '' && (
            <Text
              style={[
                styles.strong,
                { color: t.onSurfaceVariant, fontSize: fs.body },
              ]}
            >
              {cost}
            </Text>
          )}
          {isChargingNow(s) && <LiveBadge />}
        </View>
        <View style={styles.socRow}>
          <LineIcon icon={BatteryIcon} size={16} color={t.onSurfaceVariant} />
          <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
            {socText(s.startSoc, s.endSoc) ?? '--'}
          </Text>
          <ProgressBar
            from={span.from}
            percent={span.to}
            color={kind === 'dc' ? t.tertiary : undefined}
            style={styles.track}
          />
        </View>
        {(guessedPower || guessedEnergy) &&
          note(
            tr(
              `charge.${
                guessedPower && guessedEnergy
                  ? 'power_energy_estimated'
                  : guessedPower
                  ? 'power_estimated'
                  : 'energy_estimated'
              }`,
            ),
          )}
        {s.calibration?.qualified === true &&
          note(tr('charge.lfp_candidate_badge'), t.primary, t.primarySoft)}
        {s.powerDataQuality === 'poisoned' && (
          <View style={styles.quality}>
            <QualityNote session={s} short />
          </View>
        )}
      </View>
      <View style={[styles.metrics, L.wide && styles.metricsWide]}>
        <Readings
          items={cells}
          columns={2}
          gap={L.colGap}
          iconGap={L.iconGap}
          font={L.metricValueFs}
          small={L.smallFs}
        />
      </View>
    </SessionFrame>
  );
}

export default memo(SessionCard);

const styles = StyleSheet.create({
  primary: { flex: 1.4, flexBasis: 0 },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  kind: { fontWeight: '800', letterSpacing: 0.3 },
  strong: { fontWeight: '600' },
  energyRow: { marginTop: 8, columnGap: 10 },
  energy: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  socRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  track: {
    flex: 1,
    maxWidth: 200,
  },
  note: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  metrics: { rowGap: 12 },
  metricsWide: { flex: 2, flexBasis: 0 },
  quality: { marginTop: 8 },
});
