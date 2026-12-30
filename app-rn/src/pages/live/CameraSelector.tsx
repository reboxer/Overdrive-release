// Shared: the cameras on a car seen from above; a tap on one shows it.
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { clamp } from '@lib/values';
import carIcon from '../../../assets/car-icon.webp';
import { VIEW, type Combined } from '@api/endpoints/streaming';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import CarFromAbove from '@features/carMap/CarFromAbove';
import { image } from '@features/carMap/image';
import { selectView, useLiveSession } from './liveSession';
import { GLASS } from '@theme/glass';
import Loop from '@components/motion/Loop';
import { CAMERA_RING } from '@components/motion/motion';
import { PLACED } from '@theme/sides';
import { InfoIcon } from '@components/icons/lucide';
import { useTile } from '@theme/surface';

const car = sizes.button.height > 48;
const LAYOUT =
  '<rect x="3" y="3" width="18" height="6" rx="1.5"/><rect x="3" y="11.5" width="8" height="4" rx="1"/><rect x="13" y="11.5" width="8" height="4" rx="1"/><rect x="3" y="17.5" width="8" height="3.5" rx="1"/><rect x="13" y="17.5" width="8" height="3.5" rx="1"/>';
const WHY: Record<string, string> = {
  unverified: 'stream.combined_view_unverified',
  single: 'stream.combined_view_single_client',
  no: 'stream.combined_view_unsupported',
};

type Side = 'top' | 'bottom' | 'left' | 'right' | 'under';
interface Spot {
  view: number;
  label: string;
  side: Side;
  at: ViewStyle;
}

function Hotspot({
  spot,
  box,
  ring,
  font,
  gap,
}: {
  spot: Spot;
  box: number;
  ring: number;
  font: number;
  gap: number;
}) {
  const { view, pending } = useLiveSession(
    useShallow(s => ({
      view: s.view,
      pending: s.pending === spot.view,
    })),
  );
  // All cameras and the DVR at once: both are on.
  const on =
    view === spot.view ||
    (view === VIEW.allAndDvr &&
      (spot.view === VIEW.all || spot.view === VIEW.dvr));
  const place: Record<Side, ViewStyle> = {
    top: { bottom: box + 2, left: -60, right: -60, alignItems: 'center' },
    bottom: { top: box + 2, left: -60, right: -60, alignItems: 'center' },
    under: {
      top: box / 2 + ring / 2 + 3,
      left: -60,
      right: -60,
      alignItems: 'center',
    },
    left: { right: box + gap, width: 120, alignItems: 'flex-end' },
    right: { left: box + gap, width: 120, alignItems: 'flex-start' },
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(spot.label)}
      accessibilityState={{ selected: on, busy: pending }}
      hitSlop={car ? 8 : 0}
      onPress={() => selectView(spot.view)}
      style={[styles.spot, { width: box, height: box }, spot.at]}
    >
      {on && (
        <Loop
          pointerEvents="none"
          motion={CAMERA_RING}
          style={[styles.spread, { width: ring, height: ring }]}
        />
      )}
      <View
        style={[
          styles.ring,
          { width: ring, height: ring },
          on && styles.ringOn,
          pending && styles.ringPending,
        ]}
      />
      <View pointerEvents="none" style={[styles.labelBox, place[spot.side]]}>
        <Text
          numberOfLines={1}
          // Android rounds the width down at some screen scales and would end the word in dots.
          ellipsizeMode="clip"
          style={[styles.label, { fontSize: font }, on && styles.labelOn]}
        >
          {tr(spot.label)}
        </Text>
      </View>
    </Pressable>
  );
}

/** All cameras and the DVR in one picture, or why this car can't. */
function CombinedChip({
  combined,
  small,
}: {
  combined: Combined;
  small: boolean;
}) {
  const { on, pending } = useLiveSession(
    useShallow(s => ({
      on: s.view === VIEW.allAndDvr,
      pending: s.pending === VIEW.allAndDvr,
    })),
  );
  const ready = combined === 'ready';
  const font = small ? 9 : car ? 12 : 11;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on, busy: pending }}
      onPress={() =>
        ready
          ? selectView(VIEW.allAndDvr)
          : showToast(tr(WHY[combined]), 'info')
      }
      style={[
        styles.chip,
        { minHeight: small ? 24 : car ? 40 : 30 },
        (on || pending) && styles.chipOn,
        pending && styles.pending,
      ]}
    >
      <LineIcon
        icon={LAYOUT}
        size={small ? 13 : car ? 18 : 15}
        color={ready ? GLASS.on : GLASS.text}
        strokeWidth={1.8}
      />
      <Text
        style={[
          styles.chipText,
          { fontSize: font, color: on ? GLASS.on : GLASS.text },
        ]}
      >
        {tr('stream.combined_view_label')}
      </Text>
      {!ready && (
        <LineIcon icon={InfoIcon} size={font + 2} color={GLASS.text} />
      )}
    </Pressable>
  );
}

export default function CameraSelector({
  dvr,
  combined,
  tight,
  style,
}: {
  dvr: boolean;
  combined: Combined;
  /** Beside the map on a phone. */
  tight: boolean;
  style: object;
}) {
  const t = usePageColors();
  const tile = useTile();
  const { fontScale } = useWindowDimensions();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const chip = combined !== 'hidden';
  // Room for the labels in front of and behind the car.
  const crowded = room.width > 0 && room.width < 290;
  // Too low for the car at its size: smaller circles leave more of it.
  const low = !tight && room.height > 0 && room.height < 190;
  const larger = 20 * Math.max(0, fontScale - 1);
  // Little room: FRONT comes under the chip instead of beside it.
  const front = crowded && !low ? 38 : 30;
  const above = (tight ? (chip ? 24 : 14) : front) + larger;
  const below = (tight ? 18 : 34) + larger;
  // On a phone the labels beside the car leave it the rest of the width.
  const most = tight ? clamp((room.width - 134) * 2.1, 126, 230) : 230;
  const height = Math.max(60, Math.min(most, room.height - above - below));
  const width = tight ? (height * 60) / 126 : (height * 112) / 230;
  const box = tight || low ? 32 : 40;
  const half = box / 2;
  const middle = height / 2 - half;
  const centre = width / 2 - half;
  const spots: Spot[] = [
    {
      view: VIEW.front,
      label: 'stream.hotspot_front',
      side: 'top',
      at: { top: -8, left: centre },
    },
    {
      view: VIEW.rear,
      label: 'stream.hotspot_rear',
      side: 'bottom',
      at: { bottom: -8, left: centre },
    },
    {
      view: VIEW.left,
      label: 'stream.hotspot_left',
      side: 'left',
      at: { top: middle, left: -half },
    },
    {
      view: VIEW.right,
      label: 'stream.hotspot_right',
      side: 'right',
      at: { top: middle, left: width - half },
    },
    {
      view: VIEW.all,
      label: 'stream.hotspot_all',
      side: 'under',
      at: { top: middle, left: centre },
    },
  ];
  if (dvr)
    spots.push({
      view: VIEW.dvr,
      label: 'stream.hotspot_oem_dashcam',
      side: 'right',
      at: {
        top:
          tight || low
            ? height * (low ? 0.2 : 0.27) - half
            : Math.min(30, height * 0.2),
        left: width * 0.62 - half,
      },
    });
  return (
    <View
      accessibilityLabel={tr('events.quadrant_group')}
      style={[styles.card, tile, style]}
    >
      <View style={[styles.head, tight && styles.headTight]}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[
            styles.title,
            { color: t.onSurface, fontSize: tight ? 12 : sizes.fs.title },
          ]}
        >
          {tr('liveview.cameras')}
        </Text>
        {chip && <CombinedChip combined={combined} small={tight} />}
      </View>
      <View
        onLayout={e => setRoom(e.nativeEvent.layout)}
        style={[styles.room, { minHeight: 60 + above + below }]}
      >
        {room.height > 0 && (
          <View
            style={[
              PLACED,
              { width, height, marginTop: above, marginBottom: below },
            ]}
          >
            <CarFromAbove draws plain={image(carIcon)} />
            {spots.map(s => (
              <Hotspot
                key={s.view}
                spot={s}
                box={box}
                ring={tight || low ? 21 : 26}
                font={tight ? 8 : low ? 9 : 11}
                gap={crowded ? -3 : 4}
              />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden' },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  headTight: { gap: 6, paddingTop: 8, paddingHorizontal: 10 },
  title: { flexShrink: 1, fontWeight: '600' },
  room: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  spot: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spread: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(114, 244, 217, 0.4)',
  },
  ring: {
    // Said outright: Android otherwise keeps the dashes of a finished wait.
    borderStyle: 'solid',
    borderWidth: 2,
    borderRadius: 999,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    backgroundColor: 'rgba(5, 10, 12, 0.82)',
    boxShadow: '0 0 0 2px rgba(0, 0, 0, 0.88)',
  },
  ringOn: {
    borderColor: GLASS.on,
    backgroundColor: 'rgba(0, 48, 40, 0.94)',
    boxShadow:
      '0 0 0 2px rgba(0, 0, 0, 0.88), 0 0 0 5px rgba(114, 244, 217, 0.28)',
  },
  ringPending: { borderStyle: 'dashed', borderColor: GLASS.on },
  labelBox: { position: 'absolute' },
  label: {
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '800',
    letterSpacing: 0.8,
    color: GLASS.text,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    backgroundColor: 'rgba(5, 9, 12, 0.92)',
  },
  labelOn: {
    color: GLASS.on,
    borderColor: 'rgba(114, 244, 217, 0.72)',
    backgroundColor: 'rgba(0, 35, 31, 0.96)',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 999,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    backgroundColor: 'rgba(5, 9, 12, 0.92)',
  },
  chipOn: {
    borderColor: 'rgba(114, 244, 217, 0.72)',
    backgroundColor: 'rgba(0, 35, 31, 0.96)',
  },
  pending: { opacity: 0.7 },
  chipText: {
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
