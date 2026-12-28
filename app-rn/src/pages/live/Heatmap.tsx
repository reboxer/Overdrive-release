// Shared: where surveillance sees movement, over the picture, when that is turned on in its settings.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import Svg, { Path } from 'react-native-svg';
import {
  getHeat,
  heatmapOn,
  VIEW,
  type Heat,
  type HeatQuadrant,
} from '@api/endpoints/streaming';
import { tr } from '@i18n/useT';
import { useLiveSession } from './liveSession';
import { PLACED } from '@theme/sides';

const CHECK_MS = 5000;
const GAP_MS = 333;
/** The picture in these units; each camera of the four has a quarter. */
const W = 1280;
const H = 960;
const NAMES = ['front', 'right', 'rear', 'left'];
const THREATS = ['', 'low', 'medium', 'high', 'critical'];
const SHADES = 16;
const LEGEND: [string, string][] = [
  ['low', 'rgb(34, 197, 94)'],
  ['medium', 'rgb(234, 179, 8)'],
  ['high', 'rgb(239, 68, 68)'],
  ['suppressed', 'rgb(59, 130, 246)'],
];

/** Green, through yellow, to red. */
function shade(c: number): string {
  const warm = c < 0.4;
  const f = warm ? c / 0.4 : (c - 0.4) / 0.6;
  const from = warm ? [34, 197, 94] : [234, 179, 8];
  const to = warm ? [234, 179, 8] : [239, 68, 68];
  const rgb = from.map((v, i) => Math.round(v + (to[i] - v) * f));
  const a = warm ? 0.25 + 0.15 * f : 0.4 + 0.25 * f;
  return `rgba(${rgb.join(', ')}, ${a.toFixed(2)})`;
}

/** The quadrant's active cells, one path for each shade. */
function cells(q: HeatQuadrant, heat: Heat) {
  const { blockSize = 0, quadrantWidth = 0, quadrantHeight = 0 } = heat;
  const cols = heat.gridCols || 10;
  const rows = heat.gridRows || 7;
  const real = blockSize > 0 && quadrantWidth > 0 && quadrantHeight > 0;
  const w = real ? (W * blockSize) / quadrantWidth : W / cols;
  const h = real ? (H * blockSize) / quadrantHeight : H / rows;
  const paths = new Map<number, string>();
  let count = 0;
  q.confidence?.forEach((c, i) => {
    const row = Math.floor(i / cols);
    // The last row can be cut off by the picture's edge.
    const high = Math.min(h, H - row * h);
    if (c <= 0 || row >= rows || high <= 0) return;
    count++;
    const step = Math.min(SHADES, Math.ceil(c * SHADES));
    const x = (i % cols) * w + 2;
    const y = row * h + 2;
    paths.set(
      step,
      `${paths.get(step) ?? ''}M${x} ${y}h${w - 4}v${Math.max(0, high - 4)}h${
        4 - w
      }z`,
    );
  });
  return { paths, count };
}

function Quadrant({ q, heat }: { q: HeatQuadrant; heat: Heat }) {
  const camera = tr(`surveillance.camera_${NAMES[q.id]}`);
  if (!q.enabled || q.suppressed)
    return (
      <View
        style={[styles.fill, q.enabled ? styles.suppressed : styles.disabled]}
      >
        <Text style={styles.label}>
          {tr(
            q.enabled
              ? 'surveillance.heatmap_camera_light_shift'
              : 'surveillance.heatmap_camera_off',
            { camera },
          )}
        </Text>
      </View>
    );
  const { paths, count } = cells(q, heat);
  const threat = q.threatLevel ?? 0;
  const color =
    threat >= 3
      ? LEGEND[2][1]
      : threat >= 2
      ? LEGEND[1][1]
      : count
      ? LEGEND[0][1]
      : 'rgba(255, 255, 255, 0.6)';
  let text = camera;
  if (count) {
    text += `  ${tr('surveillance.heatmap_blocks', { n: count })}`;
    if (THREATS[threat])
      text += ` · ${tr(`surveillance.heatmap_threat_${THREATS[threat]}`)}`;
  }
  return (
    <View style={styles.fill}>
      <View style={StyleSheet.absoluteFill}>
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
        >
          {[...paths].map(([step, d]) => (
            <Path key={step} d={d} fill={shade(step / SHADES)} />
          ))}
        </Svg>
      </View>
      <Text style={[styles.label, { color }]}>{text}</Text>
    </View>
  );
}

export default function Heatmap() {
  const view = useLiveSession(s => (s.phase === 'live' ? s.view : null));
  // Only the four cameras are watched.
  const watched = view !== null && view <= VIEW.left;
  const { data: on } = useRead(['heatmap', 'on'], heatmapOn, {
    every: CHECK_MS,
    off: !watched,
  });
  const { data: heat } = useRead(
    ['heatmap', 'now'],
    async () => {
      const now = await getHeat().catch(() => null);
      return now?.quadrants ? now : null;
    },
    { every: GAP_MS, off: !watched || !on },
  );
  if (!watched || !on || !heat) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, PLACED]}>
      {heat
        .quadrants!.filter(q => NAMES[q.id] && (!view || q.id === view - 1))
        .map(q => (
          <View
            key={q.id}
            style={
              view
                ? StyleSheet.absoluteFill
                : [
                    styles.quarter,
                    {
                      left: q.id % 2 ? '50%' : 0,
                      top: q.id > 1 ? '50%' : 0,
                    },
                  ]
            }
          >
            <Quadrant q={q} heat={heat} />
          </View>
        ))}
      <View style={styles.legend}>
        {LEGEND.map(([key, color]) => (
          <View key={key} style={styles.entry}>
            <View style={[styles.swatch, { backgroundColor: color }]} />
            <Text style={styles.entryText}>
              {tr(`surveillance.heatmap_legend_${key}`)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  quarter: {
    position: 'absolute',
    width: '50%',
    height: '50%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  fill: { flex: 1, alignItems: 'flex-start' },
  disabled: { backgroundColor: 'rgba(128, 128, 128, 0.25)' },
  suppressed: { backgroundColor: 'rgba(59, 130, 246, 0.2)' },
  label: {
    margin: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.8)',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  legend: {
    position: 'absolute',
    bottom: 6,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  swatch: { width: 12, height: 12, opacity: 0.7 },
  entryText: { fontSize: 11, color: 'rgba(255, 255, 255, 0.8)' },
});
