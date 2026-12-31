// Browser: the Dashboard's map, and the way to the car.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { tr } from '@i18n/useT';
import { directions, FollowMap } from '@features/carMap/LocationCard';
import { useCarMap } from '@features/carMap/useCarMap';
import WButton from '@components/buttons/WButton';
import { usePageColors } from '@theme/colors';
import { Slack } from './CardGrid';
import { statusForMap, useDash } from './dashStore';
import { useDashSize } from './look';
import { CardHead, DashCard, Grip } from './parts';
import { SendIcon } from '@components/icons/lucide';

/** The least height of the card where the map stands beside the words. */
export const MAP_ROOM = 270;

export default function Location() {
  const t = usePageColors();
  const { phone } = useDashSize();
  const focused = useIsFocused();
  const ready = useDash(s => s.status !== null);
  const map = useCarMap(focused && ready, statusForMap);
  return (
    <DashCard stretches style={[styles.card, !phone && styles.wide]}>
      <View
        style={[
          phone ? styles.above : styles.beside,
          { backgroundColor: t.well },
        ]}
      >
        <FollowMap map={map} bare={false} />
      </View>
      <CardHead
        kicker={tr('dashboard.kicker_position')}
        title={tr('dashboard.card_location')}
        end={<Grip />}
        style={styles.head}
      />
      <Slack />
      <View style={styles.go}>
        <WButton
          label={tr('dashboard.directions')}
          icon={SendIcon}
          onPress={() => {
            const g = useDash.getState().status?.gps;
            directions(g?.hasLocation ? [g.lat!, g.lng!] : null);
          }}
        />
      </View>
    </DashCard>
  );
}

/** Its share of the card. */
const MAP = '55.55%';

const styles = StyleSheet.create({
  card: { padding: 0, overflow: 'hidden' },
  wide: { paddingStart: MAP },
  beside: {
    position: 'absolute',
    start: 0,
    top: 0,
    bottom: 0,
    width: MAP,
    overflow: 'hidden',
  },
  above: { height: 180, overflow: 'hidden' },
  head: {
    alignItems: 'flex-start',
    marginBottom: 0,
    paddingTop: 20,
    paddingHorizontal: 20,
  },
  go: { marginTop: 16, marginHorizontal: 20, marginBottom: 20 },
});
