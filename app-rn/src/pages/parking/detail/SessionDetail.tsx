// Shared: one parking session: its numbers, pictures, signs, neighbours and sentry clips (parking.js renderDetail).
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getParkingSession, type ParkingSession } from '@api/endpoints/parking';
import { longDay, timeOfDay } from '@i18n/dateText';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import AutoGrid from '@components/cards/AutoGrid';
import HeaderButton from '@components/buttons/HeaderButton';
import Lightbox from './Lightbox';
import { useWebTokens } from '@theme/webTokens';
import WCard from '@components/cards/WCard';
import EventsTop, { eventRows } from './Events';
import Neighbours from './Neighbours';
import Signs from './Signs';
import Stills from './Stills';
import { ICON } from '@features/parking/icons';
import {
  energyLabel,
  energyText,
  gpsText,
  levelOf,
  mapsUrl,
  parkedFor,
  placeOf,
  sentryText,
} from '@lib/parkingFormat';
import LongPage from '@components/layout/LongPage';
import DetailHeader from '@components/layout/DetailHeader';
import LoadState from '@components/feedback/LoadState';
import DeleteButton from '@components/buttons/DeleteButton';
import { useParkingLayout } from '../parkingLayout';

const CLIP = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,250}\.mp4$/i;

function Summary({
  session: s,
  neighbours,
}: {
  session: ParkingSession;
  neighbours: number;
}) {
  const t = useWebTokens();
  const L = useParkingLayout();
  const fs = sizes.fs;
  const level = levelOf(s);
  const energy = energyText(s);
  const stats: { label: string; value: string; long?: boolean }[] = [
    { label: tr('parking.duration'), value: parkedFor(s) },
    { label: tr('parking.events'), value: String(s.eventCount || 0) },
    { label: tr('parking.neighbours'), value: String(neighbours) },
    { label: tr('parking.gps_label'), value: gpsText(s), long: true },
    { label: tr('parking.sentry_label'), value: sentryText(s), long: true },
  ];
  if (energy)
    stats.splice(1, 0, { label: energyLabel(s), value: energy, long: true });
  if (s.endTrigger)
    stats.push({
      label: tr('parking.trigger'),
      value: tr(`parking.trigger_${s.endTrigger}`),
      long: true,
    });
  return (
    <WCard style={styles.summary}>
      <Text
        style={[styles.title, { color: t.onSurface, fontSize: fs.headline }]}
      >
        {placeOf(s)}
        {level !== '' && (
          <Text style={{ color: t.primary }}>{` · ${level}`}</Text>
        )}
      </Text>
      <Text
        style={[
          styles.subtitle,
          { color: t.onSurfaceVariant, fontSize: fs.label },
        ]}
      >
        {`${longDay(s.startedMs)} · ${timeOfDay(s.startedMs)}${
          s.endedMs
            ? ` – ${timeOfDay(s.endedMs)}`
            : ` · ${tr('parking.now_parked')}`
        }`}
      </Text>
      <AutoGrid min={120}>
        {stats.map(x => (
          <View
            key={x.label}
            style={[styles.stat, { backgroundColor: t.cssWell }]}
          >
            <Text
              style={[
                x.long ? styles.bold : styles.title,
                {
                  color: t.onSurface,
                  fontSize: x.long ? fs.body : fs.title,
                },
              ]}
            >
              {x.value}
            </Text>
            <Text
              style={[
                styles.statLabel,
                { color: t.onSurfaceVariant, fontSize: L.smallFs },
              ]}
            >
              {x.label}
            </Text>
          </View>
        ))}
      </AutoGrid>
    </WCard>
  );
}

interface Props {
  id: string;
  /** The list's row, shown until the rest arrives. */
  row?: ParkingSession;
  /** The page header and tabs. */
  top: React.ReactNode;
  /** Its signs are being read again. */
  reading: boolean;
  onBack: () => void;
  /** Undefined when there is no session that way. */
  onPrevious?: () => void;
  onNext?: () => void;
  onReadAgain: (id: string) => void;
  onDelete: (id: string) => void;
}

/** Mount it with the session's id as key: every session starts fresh. */
export default function SessionDetail({
  id,
  row,
  top,
  reading,
  onBack,
  onPrevious,
  onNext,
  onReadAgain,
  onDelete,
}: Props) {
  const t = useWebTokens();
  const navigation = useNavigation();
  const {
    data: detail,
    failed,
    again,
  } = useRead(['parking', 'session', id], signal =>
    getParkingSession(id, signal),
  );
  const [picture, setPicture] = useState<string | null>(null);

  const session = detail?.session ?? row;
  const events = detail?.events ?? [];
  const maps = session && mapsUrl(session);
  const recordings = (params: object) =>
    navigation.navigate(...(['recordings', params] as never));
  const openClip = (file: string) => {
    if (CLIP.test(file)) recordings({ file });
    else showToast(tr('parking.clip_unavailable'), 'error');
  };

  return (
    <View style={[styles.flex, { backgroundColor: t.body }]}>
      <LongPage
        header={
          <>
            {top}
            <DetailHeader
              back={tr('parking.back')}
              onBack={onBack}
              onPrevious={onPrevious}
              onNext={onNext}
            >
              {maps && (
                <HeaderButton
                  icon={ICON.map}
                  label={tr('parking.map')}
                  onPress={() => openUrl(maps)}
                />
              )}
              {session && (
                <>
                  <HeaderButton
                    icon={ICON.video}
                    label={tr('parking.open_events')}
                    onPress={() =>
                      recordings({ filter: 'sentry', parkingSessionId: id })
                    }
                  />
                  <HeaderButton
                    icon={ICON.clock}
                    label={tr('tlview.watchSession')}
                    onPress={() =>
                      recordings({
                        view: 'timeline',
                        t: session.startedMs,
                        end: session.endedMs,
                      })
                    }
                  />
                </>
              )}
            </DetailHeader>
          </>
        }
        paddingTop={0}
        before={
          <>
            {session && (
              <Summary
                session={session}
                neighbours={
                  detail?.neighbours?.length ?? session.neighbourCount ?? 0
                }
              />
            )}
            {!detail && <LoadState failed={failed} onRetry={again} />}
            {detail && (
              <>
                <Stills
                  session={detail.session}
                  assets={detail.assets}
                  onView={setPicture}
                />
                <Signs
                  session={detail.session}
                  reading={reading}
                  onReadAgain={() => onReadAgain(id)}
                />
                <Neighbours
                  sessionId={id}
                  neighbours={detail.neighbours ?? []}
                  onView={setPicture}
                  onClip={openClip}
                />
                <EventsTop count={events.length} />
              </>
            )}
          </>
        }
        rows={eventRows(events, openClip)}
        inCard={events.length > 0}
      >
        {events.length > 0 && <WCard part="bottom">{null}</WCard>}
        {detail && !detail.session.open && (
          <DeleteButton
            icon={ICON.trash}
            label={tr('parking.delete')}
            onPress={() => onDelete(id)}
          />
        )}
      </LongPage>
      <Lightbox path={picture} onClose={() => setPicture(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  summary: { paddingTop: 8 },
  title: { fontWeight: '700' },
  subtitle: { marginTop: 4, marginBottom: 16 },
  bold: { fontWeight: '600' },
  stat: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  statLabel: { marginTop: 2 },
});
