// Shared: the drive on a map, coloured by speed, with its start, end and the picked moment. A tap on the map
// picks the nearest moment.
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import MapView, {
  type LatLon,
  type MapLine,
  type MapMarker,
} from '@components/map/MapView';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { inUnit, type Units } from '@lib/tripFormat';
import type { Scrub } from './scrub';
import {
  headingAt,
  HIGH,
  LOW,
  nearestIndex,
  NORMAL,
  positionAt,
  route,
  type Drive,
} from './telemetry';
import { MapIcon } from '@components/icons/lucide';

function Pin({ end = false }: { end?: boolean }) {
  return (
    <View style={[styles.pin, { backgroundColor: end ? HIGH : NORMAL }]}>
      <LineIcon
        icon={
          end
            ? '<rect x="7" y="7" width="10" height="10" rx="1" fill="#fff"/>'
            : '<path d="M8 5v14l11-7z" fill="#fff"/>'
        }
        size={16}
        color="#FFFFFF"
      />
    </View>
  );
}

function endPins(points: LatLon[]): MapMarker[] {
  if (points.length < 2) return [];
  return [
    { id: 'start', at: points[0], size: 32, node: <Pin /> },
    { id: 'end', at: points[points.length - 1], size: 32, node: <Pin end /> },
  ];
}

/** Follows the picked moment; only the marker is redrawn as it moves. */
function DriveMap({
  drive,
  scrub,
  lines,
  pins,
  height,
}: {
  drive: Drive;
  scrub: Scrub;
  lines: MapLine[];
  pins: MapMarker[];
  height: number;
}) {
  const t = usePageColors();
  const index = scrub(s => s.index);
  const at = positionAt(drive, index);
  const heading = headingAt(drive, index);
  const markers: MapMarker[] = [...pins];
  if (at)
    markers.push({
      id: 'car',
      at,
      size: 34,
      node: (
        <View style={[styles.car, { backgroundColor: t.primary }]}>
          <View style={{ transform: [{ rotate: `${heading ?? 0}deg` }] }}>
            <LineIcon
              icon={
                heading === null
                  ? '<circle cx="12" cy="12" r="5" fill="currentColor"/>'
                  : '<path d="M12 3l7 17-7-4-7 4z" fill="currentColor"/>'
              }
              size={18}
              color={t.onPrimary}
            />
          </View>
        </View>
      ),
    });
  return (
    <MapView
      lines={lines}
      markers={markers}
      height={height}
      padding={30}
      onPress={p => scrub.getState().set(nearestIndex(drive, p))}
    />
  );
}

export default function RouteMap({
  drive,
  loading,
  scrub,
  units,
  plain = false,
  legend: withLegend = true,
}: {
  drive: Drive | null;
  loading: boolean;
  scrub: Scrub;
  units: Units;
  /** Without its title. */
  plain?: boolean;
  legend?: boolean;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const compact = useCompact();
  const height = compact ? 240 : 320;
  const pad = compact ? 16 : 20;
  const own = useMemo(
    () => (drive ? route(drive, t.primary) : null),
    [drive, t.primary],
  );
  const lines = useMemo<MapLine[]>(
    () => [
      {
        points: own?.points ?? [],
        color: own?.color ?? t.primary,
        width: 4,
        opacity: 0.85,
      },
    ],
    [own, t.primary],
  );
  const pins = useMemo(() => endPins(lines[0].points), [lines]);
  const lo = Math.round(inUnit(40, units));
  const hi = Math.round(inUnit(80, units));
  const legend: [string, string][] = units.mi
    ? [
        [NORMAL, `${tr('trip.speed_legend.low', { threshold: lo })} mph`],
        [LOW, `${tr('trip.speed_legend.mid', { lo, hi })} mph`],
        [HIGH, `${tr('trip.speed_legend.high', { threshold: hi })} mph`],
      ]
    : [
        [NORMAL, tr('trip.route.speed_low')],
        [LOW, tr('trip.route.speed_mid')],
        [HIGH, tr('trip.route.speed_high')],
      ];
  return (
    <WCard
      icon={MapIcon}
      fold="never"
      title={plain ? undefined : tr('trip.route.title')}
    >
      <View
        style={[
          styles.bleed,
          { marginHorizontal: -pad },
          plain && styles.flush,
          !withLegend && { marginBottom: -pad },
        ]}
      >
        {!drive || lines[0].points.length < 2 ? (
          <View style={[styles.empty, { height, backgroundColor: t.well }]}>
            <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
              {tr(loading ? 'common.loading' : 'trip.no_gps_data')}
            </Text>
          </View>
        ) : (
          <DriveMap
            drive={drive}
            scrub={scrub}
            lines={lines}
            pins={pins}
            height={height}
          />
        )}
      </View>
      {withLegend && (
        <View style={styles.legend}>
          {legend.map(([color, label]) => (
            <View key={color} style={styles.key}>
              <View style={[styles.dot, { backgroundColor: color }]} />
              <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  bleed: { marginTop: 4, overflow: 'hidden' },
  // Up to the card's edge.
  flush: { marginTop: -8 },
  empty: { alignItems: 'center', justifyContent: 'center' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 16,
    rowGap: 4,
    marginTop: 12,
    marginBottom: -8,
  },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  car: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
