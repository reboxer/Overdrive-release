// Shared: one trip (trips.html tripDetailView): its numbers, map, charts, scores and the route's other trips.
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  getSimilarTrips,
  getTrip,
  getTripTelemetry,
  rescoreTrip,
  type Trip,
} from '@api/endpoints/trip';
import { readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import HeaderButton from '@components/buttons/HeaderButton';
import { useCompact, useNarrow, usePagePad } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import DnaBreakdown from './DnaBreakdown';
import MicroMoments from './MicroMoments';
import RouteComparison from './RouteComparison';
import RouteMap from './RouteMap';
import { useNewScrub } from './scrub';
import SpeedHistogram from './SpeedHistogram';
import SpeedPedalChart from './SpeedPedalChart';
import { driveFrom } from './telemetry';
import TimelineSlider from './TimelineSlider';
import TripSummary from './TripSummary';
import MoreDetails from '../simple/MoreDetails';
import { againstUsual } from '../simple/oneTrip';
import { askExportTrip } from '../tripActions';
import {
  hasScoreData,
  isPartial,
  isRecovered,
  type Units,
} from '@lib/tripFormat';
import DetailHeader from '@components/layout/DetailHeader';
import LoadState from '@components/feedback/LoadState';
import DeleteButton from '@components/buttons/DeleteButton';
import { DownloadIcon, TrashIcon } from '@components/icons/lucide';

/** Why a trip has no scores, with a way to work them out when its telemetry is still there. */
function MissingDataNote({
  trip,
  onScored,
}: {
  trip: Trip;
  onScored: () => void;
}) {
  const t = usePageColors();
  const [busy, setBusy] = useState(false);
  const recovered = isRecovered(trip);
  if (!recovered && !isPartial(trip)) return null;
  const canScore = !hasScoreData(trip) && !!trip.telemetryFilePath;
  const rescore = async () => {
    setBusy(true);
    const ok = await rescoreTrip(trip.id).catch(() => false);
    setBusy(false);
    showToast(
      tr(`trip.partial.rescore_${ok ? 'done' : 'failed'}`),
      ok ? 'success' : 'error',
    );
    if (ok) onScored();
  };
  return (
    <View style={[styles.note, { backgroundColor: t.warningSoft }]}>
      <Text
        style={[
          styles.noteText,
          {
            color: t.onSurface,
            fontSize: sizes.fs.label,
            lineHeight: sizes.fs.label * 1.45,
          },
        ]}
      >
        {tr(
          recovered ? 'trip.recovered.detail_note' : 'trip.partial.detail_note',
        )}
      </Text>
      {canScore && (
        <WButton
          secondary
          disabled={busy}
          label={tr(
            busy ? 'trip.partial.rescoring' : 'trip.partial.rescore_button',
          )}
          onPress={rescore}
        />
      )}
    </View>
  );
}

interface Props {
  id: Trip['id'];
  /** The list's row, shown until the full trip arrives. */
  row?: Trip;
  units: Units;
  tankL: number;
  onBack: () => void;
  /** Undefined when there is no trip that way. */
  onPrevious?: () => void;
  onNext?: () => void;
  onOpen: (id: Trip['id']) => void;
  onDelete: (id: Trip['id']) => void;
}

/** Mount it with the trip's id as key: every trip starts fresh. */
export default function TripDetail({
  id,
  row,
  units,
  tankL,
  onBack,
  onPrevious,
  onNext,
  onOpen,
  onDelete,
}: Props) {
  const padH = usePagePad();
  const t = usePageColors();
  const fs = sizes.fs;
  const compact = useCompact();
  const narrow = useNarrow();
  const newInterface = useUiMode(s => s.newInterface);
  const simple = useUiMode(isSimple);
  const [opened, setOpened] = useState(false);
  // Simple keeps the rest behind "More details".
  const more = !simple || opened;
  const key = ['trips', 'trip', id];
  const { data: full, failed } = useRead(key, async signal => {
    const got = await getTrip(id, signal);
    if (!got) throw new Error('no trip');
    return got;
  });
  const file = full?.telemetryFilePath || '';
  const recorded = !!file && !file.startsWith('imported://');
  const { data: drive, reading } = useRead(
    ['trips', 'drive', id],
    signal =>
      getTripTelemetry(id, signal)
        .catch(() => [])
        .then(driveFrom),
    // What was driven doesn't change.
    { off: !recorded, fresh: Infinity },
  );
  const driveLoading = full ? recorded && reading : !failed;
  const { data: similar } = useRead(
    ['trips', 'similar', id],
    signal => getSimilarTrips(id, signal),
    { off: !full?.startLat },
  );
  const scrub = useNewScrub();
  const reload = () => readAgain(key);

  const trip = full ?? row;
  const usual =
    newInterface && full ? againstUsual(full, similar?.similar ?? []) : null;
  const rest = (
    <>
      {full && <MissingDataNote trip={full} onScored={reload} />}
      {drive && <TimelineSlider drive={drive} scrub={scrub} units={units} />}
    </>
  );
  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: t.body }]}
      contentContainerStyle={styles.page}
      stickyHeaderIndices={[0]}
    >
      {/* Android keeps a pinned child's background but not its row layout, so the row sits inside it. */}
      <View style={{ backgroundColor: t.body }}>
        <DetailHeader
          back={tr('trip.detail.back')}
          onBack={onBack}
          onPrevious={onPrevious}
          onNext={onNext}
          style={styles.header}
        >
          {more && (
            <HeaderButton
              icon={DownloadIcon}
              label={tr('trip.detail.export')}
              iconOnly={simple && narrow}
              onPress={() => askExportTrip(id)}
            />
          )}
        </DetailHeader>
      </View>
      <View
        style={[
          styles.body,
          { paddingHorizontal: padH, gap: compact ? 12 : 16 },
        ]}
      >
        {!trip && (
          <LoadState
            failed={failed}
            text={tr('trip.load_failed')}
            onRetry={reload}
          />
        )}
        {trip && (
          <TripSummary
            trip={trip}
            units={units}
            tankL={tankL}
            usual={usual}
            failed={failed}
            more={more}
          />
        )}
        {!simple && rest}
        {trip && (
          <RouteMap
            drive={drive}
            loading={driveLoading}
            scrub={scrub}
            units={units}
            plain={simple}
            legend={more}
          />
        )}
        {simple && trip && (
          <MoreDetails
            trip={trip}
            units={units}
            open={opened}
            onToggle={() => setOpened(v => !v)}
          />
        )}
        {simple && opened && rest}
        {more && drive && (
          <SpeedPedalChart drive={drive} scrub={scrub} units={units} />
        )}
        {more && full && drive && (
          <SpeedHistogram trip={full} drive={drive} units={units} />
        )}
        {more && full && <MicroMoments json={full.microMomentsJson} />}
        {more && full && !!similar?.similar?.length && (
          <RouteComparison
            trip={full}
            similar={similar}
            units={units}
            usual={newInterface ? usual : undefined}
            onOpen={onOpen}
          />
        )}
        {more && trip && hasScoreData(trip) && <DnaBreakdown trip={trip} />}
        {trip && (
          <DeleteButton
            icon={TrashIcon}
            label={tr('trip.detail.delete_trip')}
            font={fs.label}
            onPress={() => onDelete(id)}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: 8 },
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { paddingTop: 4 },
  note: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  noteText: { flexGrow: 1, flexShrink: 1, flexBasis: 260 },
});
