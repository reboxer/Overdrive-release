// Shared: how often Trip Briefing would have guessed right on the trips so far.
import { numberFormat } from '@i18n/formats';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import type { Briefing } from '@api/endpoints/tripBriefing';
import { sizes } from '@theme/sizes';
import InfoNote from '@components/feedback/InfoNote';
import { SettingDesc } from '@components/rows/SettingRow';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { learn, turnOnBriefing, useBriefing } from './briefingStore';
import { bt, number } from './briefingText';
import { AiButton, Detail, Meta } from '../parts';
import { shortWhen } from '@i18n/dateText';
import { RotateCcwClockIcon } from '@components/icons/lucide';

function Result({ test }: { test: NonNullable<Briefing['selfTest']> }) {
  const t = usePageColors();
  const { offers = 0, correct = 0, firstOfferDay, trips } = test;
  return (
    <View style={[styles.result, { backgroundColor: t.well }]}>
      {offers > 0 && (
        <Text style={[styles.figure, { color: t.primary }]}>
          {numberFormat({ style: 'percent', maximumFractionDigits: 0 }).format(
            correct / offers,
          )}
        </Text>
      )}
      <View style={styles.words}>
        <Text
          style={[
            styles.strong,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {offers > 0
            ? bt('result', { correct: number(correct), offers: number(offers) })
            : bt('result_none')}
        </Text>
        {offers > 0 && firstOfferDay != null && (
          <Detail
            text={
              firstOfferDay < 1
                ? bt('first_offer_soon')
                : bt('first_offer', { count: Math.round(firstOfferDay) })
            }
          />
        )}
        {trips != null && <Meta text={bt('trips_checked', { count: trips })} />}
      </View>
    </View>
  );
}

export default function BriefingLearn() {
  const t = usePageColors();
  const navigation = useNavigation();
  const { data, sent, learning, tripsOn } = useBriefing(
    useShallow(s => ({
      data: s.data,
      sent: s.sent,
      learning: s.learning,
      tripsOn: s.tripsOn,
    })),
  );
  const at = data?.learnedMs ?? 0;
  const test = at > 0 ? data?.selfTest : null;
  const { offers = 0, correct = 0 } = test ?? {};
  const enabled = sent.enabled ?? data?.settings.enabled;
  // Good enough to be worth turning on.
  const good =
    offers >= 3 &&
    correct / offers >= 0.8 &&
    !enabled &&
    !!data?.routines?.length;
  return (
    <WCard icon={RotateCcwClockIcon} title={bt('learn_title')}>
      <SettingDesc text={bt('learn_desc')} />
      <View style={styles.row}>
        <AiButton
          label={bt(learning ? 'learning' : at > 0 ? 'learn_again' : 'learn')}
          disabled={learning}
          onPress={learn}
        />
        {at > 0 && !learning && (
          <Text
            style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}
          >
            {bt('learned_at', { when: shortWhen(at) })}
          </Text>
        )}
      </View>
      {test && test.offers !== undefined && <Result test={test} />}
      {good && (
        <View
          style={[
            styles.offer,
            { backgroundColor: t.primarySoft, borderColor: t.primary },
          ]}
        >
          <Text
            style={[
              styles.offerText,
              { color: t.onSurface, fontSize: sizes.fs.label },
            ]}
          >
            {bt('cta_desc')}
          </Text>
          <AiButton
            label={bt('cta')}
            disabled={learning}
            onPress={turnOnBriefing}
          />
        </View>
      )}
      {tripsOn === false && (
        <>
          <InfoNote warning text={bt('trips_off_note')} />
          <View style={styles.row}>
            <AiButton
              secondary
              label={bt('turn_on_trips')}
              onPress={() =>
                navigation.navigate(...(['trips', { tab: 'storage' }] as never))
              }
            />
          </View>
        </>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  result: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 16,
    marginTop: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  figure: { fontSize: 36, fontWeight: '700' },
  words: { flexShrink: 1, flexBasis: 240, flexGrow: 1 },
  strong: { fontWeight: '600' },
  offer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  offerText: { flexGrow: 1, flexShrink: 1, flexBasis: 240 },
});
