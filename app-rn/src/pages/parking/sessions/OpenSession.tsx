// Shared: the session the car is parked in now, above the list (parking.js renderHero).
import { usePagePad } from '@components/layout/layout';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { parkingAsset, type ParkingSession } from '@api/endpoints/parking';
import { dayLabel, timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import AuthImage from '@components/media/AuthImage';
import { usePageColors } from '@theme/colors';
import {
  energyText,
  gpsText,
  levelOf,
  parkedFor,
  placeOf,
  sentryText,
} from '@lib/parkingFormat';
import { useParkingLayout } from '../parkingLayout';
import { LiveTag } from './Tags';
import { useTile } from '@theme/surface';
import { SquareLetterPIcon } from '@components/icons/lucide';

export default function OpenSession({
  session: s,
  onOpen,
}: {
  session: ParkingSession;
  onOpen: (id: string) => void;
}) {
  const padH = usePagePad();
  const t = usePageColors();
  const tile = useTile();
  const L = useParkingLayout();
  const [badPicture, setBadPicture] = useState('');
  const level = levelOf(s);
  const picture =
    s.snapshots?.arrivedOk && badPicture !== s.sessionId
      ? parkingAsset(s.sessionId, 'arrived_mosaic.jpg')
      : null;

  const text = (
    <View style={[styles.row, { columnGap: L.heroGap }]}>
      <View
        style={[
          styles.icon,
          {
            width: L.heroIcon.size,
            height: L.heroIcon.size,
            borderRadius: L.heroIcon.radius,
            backgroundColor: t.primarySoft,
          },
        ]}
      >
        <LineIcon
          icon={SquareLetterPIcon}
          size={L.heroIcon.glyph}
          color={t.primary}
        />
      </View>
      <View style={styles.flex}>
        <View style={styles.kicker}>
          <Text
            style={[
              styles.medium,
              { color: t.onSurfaceVariant, fontSize: L.subFs },
            ]}
          >
            {tr('parking.now_parked')}
          </Text>
          <LiveTag />
        </View>
        <Text
          numberOfLines={2}
          style={[
            styles.bold,
            {
              color: t.onSurface,
              fontSize: sizes.fs.headline,
              lineHeight: Math.ceil(sizes.fs.headline * 1.2),
            },
          ]}
        >
          {placeOf(s)}
          {level !== '' && (
            <Text style={{ color: t.primary }}>{` · ${level}`}</Text>
          )}
        </Text>
        <Text
          style={[
            styles.sub,
            {
              color: t.onSurfaceVariant,
              fontSize: sizes.fs.label,
              lineHeight: sizes.fs.label * 1.45,
            },
          ]}
        >
          {[
            dayLabel(s.startedMs),
            timeOfDay(s.startedMs),
            gpsText(s),
            sentryText(s),
            energyText(s),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
    </View>
  );
  const stats = (
    <View style={styles.stats}>
      {[
        [tr('parking.stat_parked_for'), parkedFor(s)],
        [tr('parking.events'), String(s.eventCount || 0)],
        [tr('parking.neighbours'), String(s.neighbourCount || 0)],
      ].map(([label, value]) => (
        <View
          key={label}
          style={[
            styles.stat,
            L.phone && styles.statPhone,
            { backgroundColor: t.well },
          ]}
        >
          <Text style={{ color: t.onSurfaceVariant, fontSize: L.smallFs }}>
            {label}
          </Text>
          <Text
            style={[
              styles.statValue,
              { color: t.onSurface, fontSize: L.heroValueFs },
            ]}
          >
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
  const image = picture && (
    <AuthImage
      path={picture}
      resizeMode="cover"
      onError={() => setBadPicture(s.sessionId)}
      style={[
        styles.picture,
        { backgroundColor: t.well },
        L.wide
          ? styles.pictureWide
          : L.phone
          ? styles.picturePhone
          : styles.pictureMid,
      ]}
    />
  );

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${tr('parking.now_parked')}: ${placeOf(s)}`}
      onPress={() => onOpen(s.sessionId)}
      style={({ pressed }) => [
        styles.card,
        {
          marginHorizontal: padH,
          padding: L.heroPad,
          gap: L.heroGap,
          ...tile,
        },
        L.wide && styles.cardWide,
        pressed && styles.pressed,
      ]}
    >
      {L.wide ? (
        <>
          <View style={[styles.flex, styles.spread, { rowGap: L.heroGap }]}>
            {text}
            {stats}
          </View>
          {image}
        </>
      ) : L.phone ? (
        <>
          {text}
          {stats}
          {image}
        </>
      ) : (
        <>
          <View style={[styles.row, { columnGap: L.heroGap }]}>
            <View style={styles.flex}>{text}</View>
            {image}
          </View>
          {stats}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 16, borderRadius: 20, overflow: 'hidden' },
  cardWide: { flexDirection: 'row' },
  pressed: { opacity: 0.9 },
  flex: { flex: 1, minWidth: 0 },
  spread: { justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  kicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  medium: { fontWeight: '500' },
  bold: { fontWeight: '700' },
  sub: { marginTop: 4 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  statPhone: { paddingHorizontal: 9 },
  statValue: { marginTop: 2, fontWeight: '600' },
  picture: { borderRadius: 14 },
  pictureWide: { width: 300, height: 225 },
  pictureMid: { width: 240, height: 180 },
  picturePhone: { width: '100%', height: 180 },
});
