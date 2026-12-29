// Shared: where the car is: a small map in the side column, and the same map over the whole page.
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { useNow } from '@hooks/useNow';
import { metres } from '@lib/geo';
import carIcon from '../../../assets/car-icon-map.webp';
import { num } from '@i18n/number';
import { tr } from '@i18n/useT';
import MapView, {
  type LatLon,
  type MapLine,
  type MapMarker,
} from '@components/map/MapView';
import { CAN_LOCATE } from '@platform/geolocation';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import CarFromAbove from './CarFromAbove';
import { image } from './image';
import { type CarMap } from './useCarMap';
import Loop from '@components/motion/Loop';
import { CAR_RING, ME_RING } from '@components/motion/motion';
import {
  ArrowLeftIcon,
  LocateFixedIcon,
  LocateIcon,
  MapPinIcon,
  MaximizeIcon,
  NavigationIcon,
} from '@components/icons/lucide';

const car = sizes.button.height > 48;
const ICON = {
  expand: MaximizeIcon,
  back: ArrowLeftIcon,
  me: LocateIcon,
  directions: NavigationIcon,
  pin: MapPinIcon,
  follow: LocateFixedIcon,
};

function distance(m: number, miles: boolean): string {
  if (miles)
    return m < 1609.344
      ? `${Math.round(m / 0.3048)} ft`
      : `${num(m / 1609.344, 1)} mi`;
  return m < 1000 ? `${Math.round(m)} m` : `${num(m / 1000, 1)} km`;
}

function ago(since: number, now: number): string {
  const s = Math.max(0, Math.floor((now - since) / 1000));
  if (s < 60) return tr('dashboard.time_seconds_ago', { n: s });
  if (s < 3600)
    return tr('dashboard.time_minutes_ago', { n: Math.floor(s / 60) });
  return tr('dashboard.time_hours_ago', { n: Math.floor(s / 3600) });
}

/** How old the position is, counting on between two answers. */
function Freshness({ map }: { map: CarMap }) {
  const t = useWebTokens();
  const now = useNow();
  const g = map.gps;
  let text = '—';
  let color = t.outline;
  if (g && !g.hasLocation) {
    text = tr('map.no_gps');
    color = t.danger;
  } else if (g?.lastUpdate) {
    text = ago(g.lastUpdate, now);
    color = t.online;
    if (g.isCached || g.isStale) {
      text = tr(g.isCached ? 'map.gps_cached' : 'map.gps_stale', { ago: text });
      color = t.warning;
    }
  }
  return (
    <View style={styles.fresh}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text
        numberOfLines={1}
        style={[
          styles.freshText,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

/** The map in whatever room it is given. */
export function FollowMap({ map, bare }: { map: CarMap; bare: boolean }) {
  const t = useWebTokens();
  const [height, setHeight] = useState(0);
  const { car: at, me, miles } = map;
  const heading = map.gps?.heading ?? 0;
  const markers = useMemo(() => {
    const out: MapMarker[] = [];
    if (at)
      out.push({
        id: 'car',
        at,
        size: 52,
        node: (
          <>
            <Loop
              motion={CAR_RING}
              style={[styles.carRing, { borderColor: t.primary }]}
            />
            <View
              accessibilityLabel={tr('map.your_vehicle')}
              style={[styles.car, { transform: [{ rotate: `${heading}deg` }] }]}
            >
              <View style={styles.carImage}>
                <CarFromAbove plain={image(carIcon)} />
              </View>
            </View>
          </>
        ),
      });
    if (me)
      out.push({
        id: 'me',
        at: me,
        size: 24,
        node: (
          <>
            <Loop motion={ME_RING} style={styles.meRing} />
            <View
              accessibilityLabel={tr('map.you_are_here')}
              style={styles.meHalo}
            >
              <View style={styles.me} />
            </View>
          </>
        ),
      });
    if (me && at)
      out.push({
        id: 'far',
        at: [(me[0] + at[0]) / 2, (me[1] + at[1]) / 2],
        size: 90,
        node: (
          <View style={styles.far}>
            <Text style={styles.farText}>
              {distance(metres(me, at), miles)}
            </Text>
          </View>
        ),
      });
    return out;
  }, [at, me, heading, miles, t.primary]);
  const lines = useMemo<MapLine[]>(
    () =>
      me && at
        ? [
            {
              points: [me, at],
              color: '#00D4AA',
              width: 3,
              opacity: 0.7,
              dash: '10 10',
            },
          ]
        : [],
    [at, me],
  );
  return (
    <View
      onLayout={e => setHeight(Math.round(e.nativeEvent.layout.height))}
      style={StyleSheet.absoluteFill}
    >
      <MapView
        lines={lines}
        markers={markers}
        height={height}
        padding={bare ? 24 : 50}
        aim={map.aim}
        onTake={map.onTake}
        bare={bare}
        corner={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('map.follow_vehicle')}
            accessibilityState={{ selected: map.follow }}
            onPress={map.toggleFollow}
            style={[
              styles.follow,
              { width: FOLLOW, height: FOLLOW, backgroundColor: t.hero },
            ]}
          >
            <LineIcon
              icon={ICON.follow}
              size={18}
              color={map.follow ? t.primary : t.text}
            />
          </Pressable>
        }
      />
    </View>
  );
}

const FOLLOW = car ? 48 : 36;

/** How far away the person is; only a browser can be away from the car. */
function Distance({ map, big }: { map: CarMap; big: boolean }) {
  const t = useWebTokens();
  if (!CAN_LOCATE) return null;
  const far = map.me && map.car && metres(map.me, map.car);
  return (
    <View
      pointerEvents="none"
      style={[
        styles.distance,
        big && styles.distanceBig,
        { backgroundColor: t.hero, borderColor: t.hairline },
      ]}
    >
      <LineIcon icon={ICON.pin} size={13} color={t.onSurfaceVariant} />
      <Text
        style={[
          styles.distanceText,
          {
            color: t.onSurface,
            fontSize: big ? sizes.fs.label : sizes.fs.caption,
          },
        ]}
      >
        {far === null ? '—' : distance(far, map.miles)}
      </Text>
    </View>
  );
}

export function LocationCard({
  map,
  tight,
  style,
  onExpand,
}: {
  map: CarMap;
  /** Half a phone's width: the title and the map only. */
  tight: boolean;
  style: object;
  onExpand: () => void;
}) {
  const t = useWebTokens();
  return (
    <View style={[styles.card, { backgroundColor: t.tile }, style]}>
      <View style={tight ? styles.headTight : styles.head}>
        <Text
          accessibilityRole="header"
          numberOfLines={tight ? 1 : 2}
          style={[
            styles.title,
            { color: t.onSurface, fontSize: tight ? 12 : sizes.fs.title },
          ]}
        >
          {tr('dashboard.card_location')}
        </Text>
        {!tight && <Freshness map={map} />}
      </View>
      <View
        style={[
          styles.frame,
          { borderColor: t.hairline, marginHorizontal: tight ? 7 : 12 },
        ]}
      >
        <FollowMap map={map} bare />
        {!tight && <Distance map={map} big={false} />}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('liveview.expand_map')}
        onPress={onExpand}
        style={[
          styles.expand,
          tight ? styles.expandTight : styles.expandWide,
          { height: car ? 56 : 44, backgroundColor: t.secondaryContainer },
        ]}
      >
        <LineIcon icon={ICON.expand} size={16} color={t.onSecondaryContainer} />
        {!tight && (
          <Text
            style={[
              styles.expandText,
              {
                color: t.onSecondaryContainer,
                fontSize: car ? sizes.fs.body : sizes.fs.label,
              },
            ]}
          >
            {tr('liveview.expand_map')}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export function directions(at: LatLon | null) {
  if (at)
    openUrl(
      `https://www.google.com/maps/dir/?api=1&destination=${at[0]},${at[1]}&travelmode=driving`,
    );
  else showToast(tr('map.car_location_unavailable'), 'error');
}

/** The map over the whole page. */
export function MapPage({
  map,
  onClose,
}: {
  map: CarMap;
  onClose: () => void;
}) {
  const t = useWebTokens();
  const close = car ? 56 : 48;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: t.body }]}>
      <View
        style={[
          styles.bar,
          { backgroundColor: t.hero, borderBottomColor: t.hairline },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('liveview.back_to_cameras')}
          onPress={onClose}
          style={[styles.close, { width: close, height: close }]}
        >
          <LineIcon icon={ICON.back} size={24} color={t.onSurface} />
        </Pressable>
        <View style={styles.barText}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[
              styles.title,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {tr('dashboard.card_location')}
          </Text>
          <Freshness map={map} />
        </View>
      </View>
      <View style={styles.full}>
        <FollowMap map={map} bare={false} />
        <Distance map={map} big />
        <View style={styles.actions}>
          {CAN_LOCATE && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('liveview.my_location')}
              disabled={map.locating}
              onPress={map.showMe}
              style={[
                styles.float,
                { backgroundColor: t.hero, borderColor: t.hairline },
              ]}
            >
              {map.locating ? (
                <Spinner instant />
              ) : (
                <LineIcon icon={ICON.me} size={22} color={t.onSurface} />
              )}
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('liveview.directions')}
            onPress={() => directions(map.car)}
            style={[
              styles.float,
              { backgroundColor: t.primary, borderColor: t.primary },
            ]}
          >
            <LineIcon icon={ICON.directions} size={22} color={t.onPrimary} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden' },
  head: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 10 },
  headTight: { paddingTop: 9, paddingHorizontal: 9, paddingBottom: 6 },
  title: { fontWeight: '600' },
  fresh: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  freshText: { fontWeight: '500', fontVariant: ['tabular-nums'] },
  frame: {
    flex: 1,
    minHeight: 70,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 12,
  },
  car: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  carImage: { width: 24, height: 50 },
  carRing: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderWidth: 2,
    borderRadius: 26,
  },
  meRing: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(66, 133, 244, 0.3)',
  },
  meHalo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(66, 133, 244, 0.3)',
  },
  me: {
    width: 14,
    height: 14,
    borderWidth: 3,
    borderRadius: 7,
    borderColor: '#FFFFFF',
    backgroundColor: '#4285F4',
  },
  far: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  farText: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '600',
    color: '#000000',
    backgroundColor: 'rgba(0, 212, 170, 0.9)',
  },
  follow: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  distance: {
    position: 'absolute',
    start: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 999,
  },
  distanceBig: {
    start: 16,
    bottom: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  distanceText: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  expand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
  },
  expandWide: { marginTop: 10, marginHorizontal: 12, marginBottom: 12 },
  expandTight: { marginVertical: 6, marginHorizontal: 7 },
  expandText: { fontWeight: '600' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
  barText: { flex: 1 },
  close: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  full: { flex: 1 },
  actions: { position: 'absolute', top: 16, end: 16, gap: 8 },
  float: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
  },
});
