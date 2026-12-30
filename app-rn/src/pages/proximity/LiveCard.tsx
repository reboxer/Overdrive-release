// Shared: the live picture: the car, the phones and the key near it, and what the car makes of it (.ra-hero).
import React, { useState } from 'react';
import { useRead } from '@hooks/useRead';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import SvgLabel from '@components/charts/SvgLabel';
import { dashboardApi } from '@api/endpoints/dashboard';
import CarFromSide from '@components/car/CarFromSide';
import { usePageColors } from '@theme/colors';
import { Card, useWidth } from './parts';
import { say } from './proximityDraft';
import { useProximity, type ProximityState } from './proximityStore';
import { liveView } from './view/live';
import { nearbyPhones } from './view/phones';
import { useProximityLive } from './useProximityLive';
import Loop from '@components/motion/Loop';
import { NEAR_RING } from '@components/motion/motion';

const CENTER = { x: 208, y: 142 };
/** A phone keeps its own place, whatever the others do. */
const SLOTS = [
  [208, 44],
  [326, 71],
  [376, 142],
  [326, 204],
  [208, 223],
  [90, 204],
  [40, 142],
  [90, 71],
];
const FOB_AT = [150, 44];

const STREAM: Record<ProximityState['stream'], string> = {
  off: 'keyfob_monitoring_off',
  live: 'stream_live',
  paused: 'stream_paused',
  reconnecting: 'stream_reconnecting',
  unavailable: 'stream_status_unavailable',
};

function Marker({
  at: [x, y],
  color,
  label,
  children,
}: {
  at: number[];
  color: string;
  label: string;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <>
      <Path
        d={`M${CENTER.x + (x - CENTER.x) * 0.45} ${
          CENTER.y + (y - CENTER.y) * 0.45
        }L${x} ${y}`}
        fill="none"
        stroke="url(#raLink)"
        strokeWidth={1.5}
        strokeDasharray="4 5"
        opacity={0.65}
      />
      <G x={x} y={y}>
        <Circle r={22} fill={color} opacity={0.1} />
        <Circle r={16} fill={t.well} stroke={color} strokeWidth={1} />
        {children}
        <SvgLabel y={30} fontSize={10} fill={t.onSurface} textAnchor="middle">
          {label}
        </SvgLabel>
      </G>
    </>
  );
}

function VehiclePicture() {
  const t = usePageColors();
  const { data: model, failed: unknown } = useRead(
    ['selectedModel'],
    async () => (await dashboardApi.selectedModel())?.modelId ?? '',
  );
  const [noPicture, setNoPicture] = useState(false);
  const failed = unknown || noPicture;
  return (
    <View pointerEvents="none" style={styles.vehicle}>
      {failed ? (
        <Text style={[styles.small, { color: t.outline }]}>
          {say('vehicle_placeholder')}
        </Text>
      ) : (
        model !== null && (
          <CarFromSide
            path={`/api/models/art?id=${encodeURIComponent(model)}`}
            style={styles.picture}
            onError={() => setNoPicture(true)}
          />
        )
      )}
    </View>
  );
}

export default function LiveCard() {
  const t = usePageColors();
  const { phone } = useWidth();
  const live = useProximityLive(true);
  const stream = useProximity(s => s.stream);
  if (!live) return null;
  const v = liveView(live);
  const phones = nearbyPhones(live);
  const line = { stroke: 'currentColor', strokeWidth: 1.5 };
  const names = [
    ...phones.map(p => p.name),
    ...(v.fob.near ? [say('keyfob_marker')] : []),
  ].join(', ');
  const near = phones.length > 0 || v.fob.near;
  const streaming = stream === 'live';
  const metric = (label: string, value: string, note: string, i: number) => (
    <View
      key={label}
      style={[
        styles.metric,
        i > 0 && [styles.metricNext, { borderColor: t.outlineVariant }],
      ]}
    >
      <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
        {say(label)}
      </Text>
      <Text
        style={[
          i === 2 ? styles.valueText : styles.value,
          { color: t.onSurface },
        ]}
      >
        {value}
      </Text>
      <Text style={[styles.small, { color: t.outline }]}>{note}</Text>
    </View>
  );
  return (
    <Card
      eyebrow="eyebrow_live"
      title={v.title}
      style={styles.card}
      end={
        <View style={styles.stream}>
          <View
            style={[
              styles.led,
              { backgroundColor: streaming ? t.primary : t.outline },
            ]}
          />
          <Text
            style={[styles.small, { color: streaming ? t.primary : t.outline }]}
          >
            {say(STREAM[stream])}
          </Text>
        </View>
      }
    >
      <View style={styles.radar}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={[say('radar_aria'), names]
            .filter(Boolean)
            .join('. ')}
          style={[styles.art, phone && styles.artPhone]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 420 260">
            <Defs>
              <LinearGradient id="raLink" x1="0" x2="1" y1="0" y2="0">
                <Stop offset={0} stopColor={t.primary} stopOpacity={0.12} />
                <Stop offset={1} stopColor={t.primary} stopOpacity={0.8} />
              </LinearGradient>
            </Defs>
            <G
              fill="none"
              stroke={t.outlineVariant}
              strokeWidth={0.75}
              opacity={0.6}
            >
              {[176, 132, 88].map(rx => (
                <Ellipse
                  key={rx}
                  cx={CENTER.x}
                  cy={CENTER.y}
                  rx={rx}
                  ry={(rx * 52) / 88}
                />
              ))}
              <Path d="M32 142h352M208 38v208" />
            </G>
            <Ellipse
              cx={CENTER.x}
              cy={CENTER.y}
              rx={88}
              ry={52}
              fill="none"
              stroke={t.primary}
              strokeWidth={1.5}
              opacity={near ? 0.8 : 0.1}
            />
            {phones.map(p => (
              <Marker
                key={p.slot}
                at={SLOTS[p.slot]}
                color={t.primary}
                label={`${p.slot + 1} · ${
                  p.name.length > 9 ? `${p.name.slice(0, 8)}…` : p.name
                }`}
              >
                <G color={t.primary} fill="none">
                  <Rect
                    {...line}
                    x={-5.5}
                    y={-9}
                    width={11}
                    height={18}
                    rx={2.5}
                  />
                  <Path {...line} d="M-2-6h4M-1 6h2" strokeLinecap="round" />
                </G>
              </Marker>
            ))}
            {v.fob.near && (
              <Marker
                at={FOB_AT}
                color={t.tertiary}
                label={say('keyfob_marker_label')}
              >
                <G color={t.tertiary} fill="none">
                  <Circle {...line} cx={-5} cy={-4} r={4.5} />
                  <Path
                    {...line}
                    d="M-2-1L8 9M3 4l3-3M6 7l3-3"
                    strokeLinecap="round"
                  />
                </G>
              </Marker>
            )}
          </Svg>
          {near && (
            <Loop
              pointerEvents="none"
              motion={NEAR_RING}
              style={[StyleSheet.absoluteFill, styles.spread]}
            >
              <Svg width="100%" height="100%" viewBox="0 0 420 260">
                <Ellipse
                  cx={CENTER.x}
                  cy={CENTER.y}
                  rx={88}
                  ry={52}
                  fill="none"
                  stroke={t.primary}
                  strokeWidth={0.8}
                />
              </Svg>
            </Loop>
          )}
          <VehiclePicture />
        </View>
        <View accessibilityLiveRegion="polite" style={styles.caption}>
          <Text style={[styles.state, { color: t.onSurface }]}>{v.label}</Text>
          <Text style={[styles.detail, { color: t.onSurfaceVariant }]}>
            {v.detail}
          </Text>
        </View>
      </View>
      {live.draft.advanced && (
        <>
          <View style={[styles.metrics, { borderTopColor: t.outlineVariant }]}>
            {metric('metric_raw', v.raw, say('rssi_units'), 0)}
            {metric('metric_filtered', v.filtered, v.filterNote, 1)}
            {metric('metric_freshness', v.age, v.freshness, 2)}
          </View>
          <View style={styles.filters}>
            <Text style={[styles.small, { color: t.outline }]}>
              {v.arrival}
            </Text>
            <Text style={[styles.small, { color: t.outline }]}>
              {v.departure}
            </Text>
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  // The rings' middle.
  spread: { transformOrigin: '50% 55%' },
  card: { flexGrow: 1 },
  stream: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
  },
  led: { width: 6, height: 6, borderRadius: 3 },
  small: { fontSize: 10, lineHeight: 15 },
  radar: { flexGrow: 1, justifyContent: 'center' },
  art: { height: 230 },
  artPhone: { height: 218 },
  vehicle: {
    // The middle of the rings lies a little below the drawing's.
    position: 'absolute',
    bottom: 0,
    start: 0,
    end: 0,
    top: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  picture: { width: 210, height: 138 },
  caption: { alignItems: 'center', gap: 5, marginTop: 4 },
  state: { fontSize: 27, lineHeight: 32, fontWeight: '600' },
  detail: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
  metrics: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: 1,
  },
  metric: { flex: 1, gap: 5 },
  metricNext: { paddingStart: 18, borderStartWidth: 1 },
  value: {
    fontSize: 29,
    lineHeight: 38,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  valueText: { fontSize: 23, lineHeight: 38, fontWeight: '600' },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 4,
    marginTop: 14,
  },
});
