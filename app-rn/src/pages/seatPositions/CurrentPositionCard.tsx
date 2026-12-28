// Shared: what the seat is set to now, saving it, and whether the seat may move (.sp-now).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useNarrow } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import AxesDetails from './AxesDetails';
import { ICON } from './icons';
import { gateLine, matching } from './seatModel';
import type { SeatPositions } from './useSeatPositions';

/** The car takes a position in two steps: mirrors, then seat. */
export type ApplyStep = 'running' | 'done' | null;

function CurrentName({ data }: { data: SeatPositions }) {
  const t = useWebTokens();
  const look = [styles.name, { color: t.onSurface, fontSize: sizes.fs.title }];
  if (data.status === 'loading') return <Text style={look}>…</Text>;
  if (!data.axes)
    // The red note already says why.
    return data.unsupported ? null : (
      <Text style={look}>{tr('seatpos.current_unavailable')}</Text>
    );
  const match = matching(data.axes, data.positions);
  if (!match) return <Text style={look}>{tr('seatpos.not_saved')}</Text>;
  const [before, after] = tr('seatpos.matches', { 0: '\u0001' }).split(
    '\u0001',
  );
  return (
    <Text style={look}>
      {before}
      <Text style={{ color: t.primary }}>{match.name}</Text>
      {after}
    </Text>
  );
}

export default function CurrentPositionCard({
  data,
  step,
  onSave,
}: {
  data: SeatPositions;
  step: ApplyStep;
  onSave: () => void;
}) {
  const t = useWebTokens();
  const narrow = useNarrow();
  const gate = gateLine(data.gate, data.modelId, data.modelConfirmed);
  const dot = {
    ok: t.online,
    info: t.tertiary,
    warn: t.warning,
    off: t.danger,
  }[gate.state];
  const small = { fontSize: sizes.fs.label };
  return (
    <View style={[styles.card, { backgroundColor: t.tile }]}>
      <View style={[styles.body, narrow && styles.wrap]}>
        {data.axes && (
          <LineIcon icon={ICON.seat} size={64} color={t.onSurfaceVariant} />
        )}
        <View style={styles.main}>
          <Text
            style={[
              styles.eyebrow,
              { color: t.outline, fontSize: sizes.fs.caption },
            ]}
          >
            {tr('seatpos.current')}
          </Text>
          {data.unsupported && (
            <Text
              accessibilityRole="alert"
              style={[
                styles.alert,
                small,
                { color: t.bad, backgroundColor: t.badSoft },
              ]}
            >
              {tr('seatpos.unsupported')}
            </Text>
          )}
          <CurrentName data={data} />
          <AxesDetails axes={data.axes ?? undefined} />
        </View>
        <View style={narrow && styles.full}>
          <WButton
            label={tr('seatpos.save_as_new')}
            disabled={!data.gate.acc || !data.axes}
            onPress={onSave}
          />
        </View>
      </View>
      {data.status === 'ready' && (
        <View style={[styles.gate, { borderTopColor: t.hairline }]}>
          <View style={[styles.dot, { backgroundColor: dot }]} />
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.gateText, small, { color: t.onSurfaceVariant }]}
          >
            {gate.text}
          </Text>
        </View>
      )}
      {step && (
        <View style={styles.steps}>
          {['seatpos.batch_mirrors', 'seatpos.batch_seat'].map((key, i) => {
            const done = step === 'done';
            const color = done ? t.online : t.outline;
            return (
              <View
                key={key}
                style={[styles.step, { borderColor: t.outlineVariant }]}
              >
                <View
                  style={[
                    styles.led,
                    { backgroundColor: !done && i === 0 ? t.warning : color },
                  ]}
                />
                <Text style={{ color, fontSize: sizes.fs.caption }}>
                  {tr(key)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden' },
  body: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    padding: 20,
  },
  wrap: { flexWrap: 'wrap' },
  main: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 },
  full: { width: '100%' },
  eyebrow: {
    fontWeight: '700',
    letterSpacing: 0.96,
    textTransform: 'uppercase',
  },
  alert: {
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    overflow: 'hidden',
  },
  name: { marginTop: 3, fontWeight: '600' },
  gate: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
  },
  dot: { width: 8, height: 8, marginTop: 6, borderRadius: 4 },
  gateText: { flex: 1, lineHeight: 20 },
  steps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 12,
  },
  led: { width: 6, height: 6, borderRadius: 3 },
});
