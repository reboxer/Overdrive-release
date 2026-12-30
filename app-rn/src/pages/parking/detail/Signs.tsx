// Shared: what was read on the car park's signs, with a way to read them again (parking.js signageCard).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ParkingSession } from '@api/endpoints/parking';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { levelOf } from '@lib/parkingFormat';
import { useParking } from '@features/parking/parkingStore';
import { Tag } from '../sessions/Tags';
import { SquareLetterPIcon } from '@components/icons/lucide';

export default function Signs({
  session: s,
  reading,
  onReadAgain,
}: {
  session: ParkingSession;
  /** Another read was asked for and hasn't finished. */
  reading: boolean;
  onReadAgain: () => void;
}) {
  const t = usePageColors();
  const fs = sizes.fs;
  const canRead = useParking(
    st => !!(st.status?.running && st.status.signageModels),
  );
  const state = s.signageState || 'pending';
  const level = state === 'done' ? levelOf(s) : '';
  const evidence = (s.signage?.evidence ?? [])
    .slice(0, 4)
    .map(e => `“${e.text}”`)
    .join(', ');
  const muted = {
    color: t.onSurfaceVariant,
    fontSize: fs.label,
    lineHeight: fs.label * 1.5,
  };
  return (
    <WCard
      icon={SquareLetterPIcon}
      fold="never"
      title={tr('parking.signage')}
      headerEnd={
        reading ? (
          <Tag text={tr('parking.signage_state_reading')} />
        ) : (
          <Tag
            text={level || tr(`parking.signage_state_${state}`)}
            tone={level ? 'good' : undefined}
          />
        )
      }
    >
      {reading ? (
        <Text style={muted}>{tr('parking.signage_reading')}</Text>
      ) : (
        <>
          {level ? (
            <>
              <Text
                style={[
                  styles.level,
                  { color: t.primary, fontSize: fs.headline },
                ]}
              >
                {level}
              </Text>
              <Text style={muted}>
                {tr('parking.signage_confidence', {
                  p: Math.round((s.signage?.confidence || 0) * 100),
                })}
              </Text>
              {evidence !== '' && (
                <Text
                  style={[
                    styles.evidence,
                    { color: t.onSurfaceVariant, fontSize: fs.caption },
                  ]}
                >
                  {evidence}
                </Text>
              )}
            </>
          ) : (
            <Text style={muted}>
              {tr(`parking.signage_${state === 'done' ? 'none' : state}`)}
            </Text>
          )}
          {canRead && (
            <View style={styles.again}>
              <WButton
                secondary
                label={tr('parking.read_again')}
                onPress={onReadAgain}
              />
            </View>
          )}
        </>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  level: { fontWeight: '700' },
  evidence: { marginTop: 6 },
  again: { marginTop: 12, alignItems: 'flex-start' },
});
