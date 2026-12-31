// Shared: the pictures taken when leaving the car and on coming back (parking.js stillsCard).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  SIDES,
  type ParkingDetail,
  type ParkingSession,
  type Stills as StillSet,
} from '@api/endpoints/parking';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import AuthImage from '@components/media/AuthImage';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { useParkingLayout } from '../parkingLayout';
import { CameraIcon } from '@components/icons/lucide';

function StillGroup({
  label,
  takenMs,
  stills,
  onView,
}: {
  label: string;
  takenMs?: number;
  stills: StillSet;
  onView: (path: string) => void;
}) {
  const t = usePageColors();
  const { phone } = useParkingLayout();
  const main =
    stills.mosaic || SIDES.map(side => stills[side]).find(Boolean) || '';
  const sides = SIDES.filter(side => stills[side]);
  return (
    <View style={!phone && styles.half}>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={label}
        onPress={() => onView(main)}
        style={[styles.main, { backgroundColor: t.well }]}
      >
        <AuthImage path={main} style={styles.fill} />
        <Text style={[styles.label, { fontSize: sizes.fs.caption }]}>
          {takenMs ? `${label} · ${timeOfDay(takenMs)}` : label}
        </Text>
      </Pressable>
      {sides.length > 0 && (
        <View style={styles.sides}>
          {sides.map(side => (
            <Pressable
              key={side}
              accessibilityRole="imagebutton"
              accessibilityLabel={`${label}: ${tr(`parking.side_${side}`)}`}
              onPress={() => onView(stills[side]!)}
              style={[styles.side, { backgroundColor: t.well }]}
            >
              <AuthImage
                path={stills[side]!}
                resizeMode="cover"
                style={styles.fill}
              />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export default function Stills({
  session,
  assets,
  onView,
}: {
  session: ParkingSession;
  assets: ParkingDetail['assets'];
  onView: (path: string) => void;
}) {
  const t = usePageColors();
  const { phone } = useParkingLayout();
  const { arrived, returned } = assets ?? {};
  return (
    <WCard icon={CameraIcon} fold="never" title={tr('parking.stills')}>
      {!arrived && !returned ? (
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
          {tr('parking.no_stills')}
        </Text>
      ) : (
        <View style={phone ? styles.column : styles.row}>
          {arrived && (
            <StillGroup
              label={tr('parking.arrived')}
              takenMs={session.snapshots?.arrivedMs}
              stills={arrived}
              onView={onView}
            />
          )}
          {returned && (
            <StillGroup
              label={tr('parking.returned')}
              takenMs={session.snapshots?.returnedMs}
              stills={returned}
              onView={onView}
            />
          )}
          {!phone && !(arrived && returned) && <View style={styles.half} />}
        </View>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 16 },
  column: { gap: 16 },
  half: { flex: 1, minWidth: 0 },
  // The four cameras are put together as 1280x960.
  main: { aspectRatio: 4 / 3, borderRadius: 14, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  label: {
    position: 'absolute',
    start: 10,
    top: 10,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    color: '#FFFFFF',
    fontWeight: '600',
  },
  sides: { flexDirection: 'row', gap: 6, marginTop: 6 },
  side: { flex: 1, height: 56, borderRadius: 10, overflow: 'hidden' },
});
