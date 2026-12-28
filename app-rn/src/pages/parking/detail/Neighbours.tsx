// Shared: the vehicles that stood, came or left next to the car, by camera side (parking.js neighboursCard).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  parkingAsset,
  SIDES,
  type Neighbour,
  type Side,
} from '@api/endpoints/parking';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import AuthImage from '@components/media/AuthImage';
import AutoGrid from '@components/cards/AutoGrid';
import { useWebTokens } from '@theme/webTokens';
import WCard from '@components/cards/WCard';
import { ICON } from '@features/parking/icons';
import { useParkingLayout } from '../parkingLayout';
import { Tag, type Tone } from '../sessions/Tags';

const TONES: Record<string, Tone> = {
  departed: 'warn',
  left_unknown: 'warn',
  arrived: 'good',
};
const KINDS = ['vehicle', 'bike', 'person', 'animal'];

function kindText(n: Neighbour): string {
  if (n.kind === 'CLOSE_PASS') return tr('parking.kind_close_pass');
  const group = (n.classGroup || '').toLowerCase();
  return KINDS.includes(group) ? tr(`parking.${group}`) : n.classGroup || '';
}

/** Its times, each with the clip that shows it. */
function times(n: Neighbour): { text: string; clip?: string }[] {
  const out = [];
  if (n.arrivedMs)
    out.push({
      text: tr('parking.arrived_at', { t: timeOfDay(n.arrivedMs) }),
      clip: n.arrivalEvent,
    });
  if (n.departedMs)
    out.push({
      text: tr('parking.left_at', { t: timeOfDay(n.departedMs) }),
      clip: n.departureEvent,
    });
  if (!out.length && n.lastSeenMs)
    out.push({
      text: tr('parking.last_seen', { t: timeOfDay(n.lastSeenMs) }),
      clip: n.arrivalEvent,
    });
  return out;
}

interface Actions {
  onView: (path: string) => void;
  onClip: (file: string) => void;
}

function NeighbourRow({
  sessionId,
  neighbour: n,
  first,
  onView,
  onClip,
}: { sessionId: string; neighbour: Neighbour; first: boolean } & Actions) {
  const t = useWebTokens();
  const L = useParkingLayout();
  const status = (n.status || '').toLowerCase();
  const small = {
    color: t.onSurfaceVariant,
    fontSize: L.smallFs,
    lineHeight: L.smallFs * 1.6,
  };
  return (
    <View
      style={[
        styles.row,
        !first && [styles.line, { borderTopColor: t.hairline }],
      ]}
    >
      <View style={styles.head}>
        <View style={styles.kind}>
          <Text
            style={[
              styles.bold,
              { color: t.onSurface, fontSize: sizes.fs.label },
            ]}
          >
            {kindText(n)}
          </Text>
          {n.confirmed === false && (
            <Tag onWell text={tr('parking.unconfirmed')} />
          )}
        </View>
        {status !== '' && (
          <Tag
            onWell
            text={tr(`parking.status_${status}`)}
            tone={TONES[status]}
          />
        )}
      </View>
      {times(n).map(x => (
        <View key={x.text} style={styles.time}>
          <Text style={small}>{x.text}</Text>
          {!!x.clip && (
            <Pressable
              accessibilityRole="link"
              hitSlop={12}
              onPress={() => onClip(x.clip!)}
            >
              <Text style={[small, styles.bold, { color: t.primary }]}>
                {tr('parking.clip')}
              </Text>
            </Pressable>
          )}
        </View>
      ))}
      {!!n.frames?.length && (
        <ScrollView horizontal contentContainerStyle={styles.frames}>
          {n.frames.map(f => {
            const path = parkingAsset(sessionId, f.name);
            return (
              <Pressable
                key={f.name}
                accessibilityRole="imagebutton"
                accessibilityLabel={
                  SIDES.includes(f.side as Side)
                    ? tr(`parking.side_${f.side}`)
                    : kindText(n)
                }
                onPress={() => onView(path)}
                style={[styles.frame, { backgroundColor: t.tile }]}
              >
                <AuthImage path={path} resizeMode="cover" style={styles.fill} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

export default function Neighbours({
  sessionId,
  neighbours,
  ...actions
}: { sessionId: string; neighbours: Neighbour[] } & Actions) {
  const t = useWebTokens();
  const L = useParkingLayout();
  const lanes = SIDES.map((side, i) => ({
    side,
    rows: neighbours
      .filter(n => n.side === i)
      .sort((a, b) => (a.firstSeenMs || 0) - (b.firstSeenMs || 0)),
  })).filter(lane => lane.rows.length > 0);
  return (
    <WCard
      icon={ICON.car}
      title={tr('parking.neighbours')}
      headerEnd={
        neighbours.length > 0 ? (
          <Tag text={String(neighbours.length)} tone="good" />
        ) : undefined
      }
    >
      {!neighbours.length ? (
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
          {tr('parking.no_neighbours')}
        </Text>
      ) : (
        <AutoGrid min={220} gap={12}>
          {lanes.map(({ side, rows }) => (
            <View
              key={side}
              style={[styles.lane, { backgroundColor: t.cssWell }]}
            >
              <View style={styles.head}>
                <Text
                  style={[
                    styles.laneTitle,
                    { color: t.onSurfaceVariant, fontSize: L.smallFs },
                  ]}
                >
                  {tr(`parking.side_${side}`).toUpperCase()}
                </Text>
                <Text
                  style={[
                    styles.bold,
                    { color: t.onSurfaceVariant, fontSize: L.smallFs },
                  ]}
                >
                  {rows.length}
                </Text>
              </View>
              {rows.map((n, i) => (
                <NeighbourRow
                  key={n.id}
                  sessionId={sessionId}
                  neighbour={n}
                  first={i === 0}
                  {...actions}
                />
              ))}
            </View>
          ))}
        </AutoGrid>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  lane: { flex: 1, padding: 12, borderRadius: 14 },
  laneTitle: { fontWeight: '700', letterSpacing: 0.5 },
  row: { paddingVertical: 10 },
  line: { borderTopWidth: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kind: {
    flexShrink: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  bold: { fontWeight: '600' },
  time: { flexDirection: 'row', gap: 8, marginTop: 4 },
  frames: { gap: 6, paddingTop: 8 },
  frame: { width: 96, height: 72, borderRadius: 10, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
});
