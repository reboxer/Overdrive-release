// Car: the Dashboard hero (fragment_dashboard.xml heroCard): battery, range, charging, the car picture
// and the status strip.
import React, { useEffect, useState } from 'react';
import {
  Image,
  PixelRatio,
  Pressable,
  StyleSheet,
  type ImageSourcePropType,
  Text,
  View,
  type TextStyle,
} from 'react-native';
import ribbon from '@assets/hero-ribbon.webp';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import Icon from '@components/icons/Icon';
import { useTheme, type Theme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { tr } from '@i18n/useT';
import { num } from '@i18n/number';
import { image } from '@features/carMap/image';
import { useUpright } from '@components/layout/pageSize';
import { useSpot } from '@hooks/spots';
import { dashboardNative } from '@platform/dashboardNative';
import {
  chargingRow,
  heroSubtitle,
  LOW_SOC_PERCENT,
  pending,
  rangeBreakdown,
  rangeLines,
  type Tone,
  type VehicleState,
} from '@lib/dashboardModel';
import { useColorScheme } from '@theme/scheme';
import { clamp } from '@lib/values';

export interface StatusChip {
  label: string;
  tone: Tone;
  /** dash_status_view beside the services item while a core service is down. */
  action?: { label: string; onPress: () => void };
}

interface Props {
  vehicle: VehicleState;
  vehicleLine: string;
  art: ImageSourcePropType;
  /** The model and colours for the picture in the owner's paint (PaintedVehicleArt); null keeps the stock one. */
  paint: {
    modelId: string;
    color: string | null;
    interior: string | null;
  } | null;
  chips: StatusChip[];
  /** The text column and picture open the vehicle capacity dialog. */
  onVehiclePress: () => void;
}

const CAR_WIDTH = 300;

export function toneColor(t: Theme, tone: Tone) {
  return tone === 'live'
    ? t.statusSuccess
    : tone === 'attention'
    ? t.statusWarning
    : t.outline;
}

/** "78%" / "412 km" with the figure at full size and the rest muted and smaller (leadNumber). */
function Lead({
  number,
  unit,
  size,
  unitSize,
  unitFirst = false,
  style,
}: {
  number: string;
  unit: string;
  size: number;
  unitSize: number;
  unitFirst?: boolean;
  style?: TextStyle;
}) {
  const t = useTheme();
  const muted = (
    <Text style={{ fontSize: unitSize, color: t.onSurfaceVariant }}>
      {unit}
    </Text>
  );
  return (
    <Text style={[{ fontSize: size, color: t.onSurface }, style]}>
      {unitFirst && muted}
      {number}
      {!unitFirst && muted}
    </Text>
  );
}

/** The localized "%1$.0f%%" split around its number, so "%78" locales keep their order. */
function percentParts(soc: number | null) {
  const marker = 7;
  const text = tr('dashboard.modern_percent', { n: num(marker, 0) });
  const at = text.indexOf(String(marker));
  const number = soc == null ? pending() : String(Math.round(soc));
  if (at < 0) return { number, unit: '%', unitFirst: false };
  const before = text.slice(0, at);
  return {
    number,
    unit: before || text.slice(at + 1),
    unitFirst: before.length > 0,
  };
}

export default function HeroCard({
  vehicle,
  vehicleLine,
  art,
  paint,
  chips,
  onVehiclePress,
}: Props) {
  const t = useTheme();
  const night = useColorScheme() !== 'light';
  const vehicleSpot = useSpot('dashboard.vehicle');
  const chipSpot = useSpot('dashboard.chip');
  const painted = usePaintedArt(paint, night);
  const upright = useUpright();
  const ready = vehicle.kind === 'ready' ? vehicle.vehicle : null;
  const soc = ready?.soc ?? null;
  const pct = percentParts(soc);
  const range = ready ? rangeLines(ready) : null;
  const breakdown = ready ? rangeBreakdown(ready) : null;
  const charge = ready?.charging ? chargingRow(ready.charging) : null;
  const sub = { color: t.onSurfaceVariant };
  const barColor = soc != null && soc <= LOW_SOC_PERCENT ? t.error : t.primary;

  const picture = (
    <>
      <Glow color={t.primary} night={night} upright={upright} />
      <Image
        source={painted ? { uri: painted } : art}
        resizeMode="contain"
        style={[styles.car, upright && styles.carUpright]}
      />
    </>
  );
  const numbers = (
    <>
      <Lead
        number={pct.number}
        unit={pct.unit}
        unitFirst={pct.unitFirst}
        size={68}
        unitSize={30}
        style={styles.soc}
      />
      <View style={styles.rangeRow}>
        {range?.primary ? (
          <Lead
            number={String(range.primary.value)}
            unit={` ${range.primary.unit}`}
            size={28}
            unitSize={16}
          />
        ) : (
          <Text style={[styles.rangeValue, { color: t.onSurface }]}>
            {pending()}
          </Text>
        )}
        <Text style={[styles.rangeCaption, sub]}>
          {range?.caption ?? tr('dashboard.dash_range_caption')}
        </Text>
      </View>
      {range?.secondary && (
        <Text style={[styles.meta, styles.gap4, sub]}>
          {range.secondary.label}{' '}
          <Text style={[medium, { color: t.onSurface }]}>
            {range.secondary.value}
          </Text>
        </Text>
      )}
    </>
  );
  return (
    <View
      style={[
        styles.card,
        upright && styles.low,
        { backgroundColor: t.surfaceContainer },
      ]}
    >
      <Image
        source={image(ribbon)}
        resizeMode={upright ? 'stretch' : 'cover'}
        style={[
          styles.ribbon,
          upright && styles.ribbonUpright,
          night ? styles.ribbonNight : styles.ribbonDay,
        ]}
      />
      <Pressable
        ref={vehicleSpot}
        onPress={onVehiclePress}
        accessibilityRole="button"
        accessibilityLabel={vehicleLine}
        android_ripple={t.ripple}
        style={!upright && styles.top}
      >
        {!upright && picture}
        <View style={[styles.text, upright && styles.textUpright]}>
          <View style={styles.overline}>
            <Text style={[styles.overlineText, sub]} numberOfLines={1}>
              {vehicleLine}
            </Text>
            <Icon name="chevron_right" size={18} color={t.onSurfaceVariant} />
          </View>
          {upright ? (
            <View>
              {picture}
              <View style={styles.beside}>{numbers}</View>
            </View>
          ) : (
            numbers
          )}
          {breakdown && (
            <Text style={[styles.meta, styles.gap4, sub]} numberOfLines={2}>
              {breakdown}
            </Text>
          )}
          <View
            style={[
              styles.track,
              { backgroundColor: t.surfaceContainerHighest },
            ]}
          >
            {soc != null && (
              <View
                style={[
                  styles.bar,
                  {
                    width: `${clamp(soc, 0, 100)}%`,
                    backgroundColor: barColor,
                  },
                ]}
              />
            )}
          </View>
          {charge ? (
            <View style={styles.chargeRow}>
              <Icon
                name="charging"
                size={16}
                color={charge.fault ? t.statusWarning : t.primary}
              />
              <Text
                style={[
                  styles.chargeText,
                  { color: charge.fault ? t.statusWarning : t.onSurface },
                ]}
              >
                {[charge.state, ...charge.values].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ) : (
            <Text style={[styles.meta, styles.subtitle, sub]}>
              {heroSubtitle(vehicle)}
            </Text>
          )}
        </View>
      </Pressable>
      <View style={[styles.hairline, { backgroundColor: t.outlineVariant }]} />
      <View style={[styles.strip, upright && styles.stripUpright]}>
        {chips.map((c, i) => (
          <View
            key={c.label}
            ref={i === 0 ? chipSpot : undefined}
            collapsable={false}
            style={styles.chip}
          >
            <View
              style={[styles.dot, { backgroundColor: toneColor(t, c.tone) }]}
            />
            <Text
              style={[
                styles.chipText,
                {
                  color:
                    c.tone === 'attention'
                      ? t.statusWarning
                      : t.onSurfaceVariant,
                },
              ]}
            >
              {c.label}
            </Text>
            {c.action && (
              <Pressable
                onPress={c.action.onPress}
                accessibilityRole="button"
                hitSlop={12}
              >
                <Text style={[styles.chipAction, { color: t.primary }]}>
                  {c.action.label}
                </Text>
              </Pressable>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

/** The baked picture's file URI once it is ready; the stock picture stays when it can't be baked. */
function usePaintedArt(paint: Props['paint'], night: boolean): string | null {
  const [uri, setUri] = useState<string | null>(null);
  const modelId = paint?.modelId ?? null;
  const color = paint?.color ?? null;
  const interior = paint?.interior ?? null;
  useEffect(() => {
    setUri(null);
    if (!modelId) return;
    let live = true;
    dashboardNative
      .paintedArt(
        modelId,
        color,
        interior,
        PixelRatio.getPixelSizeForLayoutSize(CAR_WIDTH),
        night,
      )
      .then(u => live && setUri(u))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [modelId, color, interior, night]);
  return uri;
}

/** dash_hero_glow and dash_hero_floor: a primary halo behind the car and a contact shadow under it. */
function Glow({
  color,
  night,
  upright,
}: {
  color: string;
  night: boolean;
  upright: boolean;
}) {
  return (
    <Svg
      style={[styles.glow, upright && styles.glowUpright]}
      width={upright ? 305 : 520}
      height={upright ? 129 : 220}
      viewBox="0 0 520 220"
    >
      <Defs>
        <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={night ? 0.16 : 0.1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="floor" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#000" stopOpacity={night ? 0.55 : 0.22} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={260} cy={125} rx={224} ry={95} fill="url(#halo)" />
      <Ellipse cx={240} cy={196} rx={145} ry={15} fill="url(#floor)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, overflow: 'hidden', minHeight: 248 },
  ribbon: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: -60,
    width: 640,
    // As high as the card; an imported picture takes its own height otherwise.
    height: 'auto',
  },
  ribbonUpright: {
    top: -8,
    bottom: 'auto',
    right: -56,
    width: 480,
    height: 213,
  },
  ribbonNight: { opacity: 0.5 },
  ribbonDay: { opacity: 0.45 },
  low: { minHeight: 0 },
  rangeValue: { fontSize: 28 },
  top: { minHeight: 200 },
  glow: { position: 'absolute', right: -79, bottom: -12 },
  car: {
    position: 'absolute',
    right: 44,
    bottom: 7,
    width: CAR_WIDTH,
    height: 169,
  },
  glowUpright: { right: -49, bottom: -5 },
  carUpright: { right: 0, bottom: 4, width: 176, height: 99 },
  beside: { marginRight: 172 },
  text: {
    marginRight: 340,
    paddingLeft: 28,
    paddingTop: 12,
    paddingBottom: 12,
  },
  textUpright: { marginRight: 0, paddingLeft: 24, paddingRight: 20 },
  overline: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
  overlineText: {
    ...medium,
    fontSize: 12,
    letterSpacing: 0.96,
    textTransform: 'uppercase',
    marginRight: 4,
    flexShrink: 1,
  },
  soc: { marginTop: -6, marginBottom: -10, lineHeight: 80 },
  rangeRow: { flexDirection: 'row', alignItems: 'baseline' },
  rangeCaption: { fontSize: 16, marginLeft: 5 },
  meta: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  gap4: { marginTop: 4 },
  track: { height: 6, borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  chargeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  chargeText: { fontSize: 14, lineHeight: 20, flexShrink: 1 },
  subtitle: { marginTop: 8 },
  hairline: { height: StyleSheet.hairlineWidth },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 28,
    gap: 22,
    flexWrap: 'wrap',
    alignContent: 'center',
  },
  stripUpright: { paddingHorizontal: 24, gap: 18 },
  chip: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  chipText: { fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  chipAction: { ...medium, fontSize: 14, lineHeight: 20, marginLeft: 10 },
});
