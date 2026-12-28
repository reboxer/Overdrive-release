// Shared: the Safe Locations map (safe-locations.js): the car, the zone the slider would add around it (amber, dashed)
// and the saved zones. A tap on a zone or on the car says what it is.
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import MapView, {
  ringAround,
  type LatLon,
  type MapAim,
  type MapLine,
  type MapMarker,
} from '@components/map/MapView';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { metres } from '@lib/geo';
import { useSafe, type SafeZone } from './survDetection';
import { MapPinIcon } from '@components/icons/lucide';

const HEIGHT = 260;
const PAD = 40;
const ON = '#10B981';
const OFF = '#6B7280';
const NEW = '#F59E0B';
const CAR = '#3B82F6';
const PIN = 28;
const LABEL = 180;
/** A tap this close to the car or a pin counts, however far out the map is. */
const TAP_METRES = 30;
/** Without a fix, as the page opens: the world, from Shanghai. */
const NOWHERE: MapAim = { at: [31.23, 121.47], zoom: 3 };

const place = (z: SafeZone): LatLon => [z.lat, z.lng];

export default function SafeMap() {
  const t = useWebTokens();
  const { zones, gps, radius } = useSafe(
    useShallow(s => ({ zones: s.zones, gps: s.gps, radius: s.radius })),
  );
  const [open, setOpen] = useState<string | null>(null);
  const lat = gps?.lat;
  const lng = gps?.lng;
  const car = useMemo<LatLon | null>(
    () => (lat == null || lng == null ? null : [lat, lng]),
    [lat, lng],
  );

  // The first fix and each new radius take the map to the new zone; a car on the move doesn't.
  const [aimed, setAimed] = useState<{ radius: number; aim: MapAim }>();
  if (car && aimed?.radius !== radius)
    setAimed({ radius, aim: { fit: ringAround(car, radius) } });

  const lines = useMemo(() => {
    const out: MapLine[] = zones.map(z => ({
      points: ringAround(place(z), z.radiusM),
      color: z.enabled ? ON : OFF,
      width: 2,
      dash: z.enabled ? undefined : '5 5',
      fill: 0.12,
    }));
    if (car)
      out.push({
        points: ringAround(car, radius),
        color: NEW,
        width: 2.5,
        dash: '8 6',
        fill: 0.18,
      });
    return out;
  }, [zones, car, radius]);

  const markers: MapMarker[] = zones.map(z => ({
    id: z.id,
    at: place(z),
    // Twice as tall as the pin, so its tip is on the place.
    size: PIN * 2,
    node: (
      <View accessibilityLabel={z.name} style={styles.pin}>
        <LineIcon icon={MapPinIcon} size={PIN} color={z.enabled ? ON : OFF} />
      </View>
    ),
  }));
  if (car)
    markers.push({
      id: 'car',
      at: car,
      size: 18,
      node: <View style={styles.car} />,
    });
  const shown = zones.find(z => z.id === open);
  const said = shown
    ? { at: place(shown), text: `${shown.name} · ${shown.radiusM}m`, up: PIN }
    : open === 'car' && car
    ? { at: car, text: tr('safe_loc.you_are_here'), up: 12 }
    : null;
  if (said)
    markers.push({
      id: 'said',
      at: said.at,
      size: LABEL,
      node: (
        <View style={[styles.said, { paddingBottom: LABEL / 2 + said.up }]}>
          <Text
            numberOfLines={2}
            style={[
              styles.saidText,
              {
                color: t.onSurface,
                backgroundColor: t.hero,
                fontSize: sizes.fs.label,
              },
            ]}
          >
            {said.text}
          </Text>
        </View>
      ),
    });

  const tell = (at: LatLon) => {
    if (car && metres(at, car) <= TAP_METRES) return setOpen('car');
    const hit = zones
      .map(z => ({ z, far: metres(at, place(z)) }))
      .filter(({ z, far }) => far <= Math.max(TAP_METRES, z.radiusM))
      .sort((a, b) => a.far - b.far)[0];
    setOpen(hit ? hit.z.id : null);
  };

  return (
    <View style={[styles.box, { borderColor: t.outlineVariant }]}>
      <MapView
        lines={lines}
        markers={markers}
        height={HEIGHT}
        padding={PAD}
        aim={aimed?.aim ?? NOWHERE}
        onPress={tell}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  pin: { height: PIN, alignItems: 'center' },
  car: {
    flex: 1,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: CAR,
  },
  said: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  saidText: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    overflow: 'hidden',
    textAlign: 'center',
    fontWeight: '600',
  },
});
