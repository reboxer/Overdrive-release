// Shared: what the car learned or kept by itself: routine suggestions and evidence packs.
import React from 'react';
import { StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { packPath } from '@api/endpoints/recordings';
import type { Routine } from '@api/endpoints/genAi';
import { dayAndTime } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { saveFile } from '@platform/downloads';
import { showToast } from '@platform/toast';
import AutoGrid from '@components/cards/AutoGrid';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import Note from '@components/feedback/Note';
import { gt } from '../assistantText';
import { decideRoutine, deletePack, useGenAi } from '../genAiStore';
import { Actions, ResultCard, SafetyNote } from '../parts';
import { FileTextIcon, SunIcon } from '@components/icons/lucide';

function routineTitle(r: Routine): string {
  if (r.title) return r.title;
  const { temperature = '', payload } = r.action?.variables ?? {};
  const time = r.time ?? '';
  if (r.kind === 'climate')
    return gt('routine_climate_title', { temperature, time });
  if (r.kind !== 'sunshade') return gt('routine_suggested');
  return payload === 'open' || payload === 'close'
    ? gt(`routine_sunshade_${payload}_title`, { time })
    : gt('routine_sunshade_title', { time });
}

function RoutinesCard() {
  const { routines, routinesError, routinesBusy } = useGenAi(
    useShallow(s => ({
      routines: s.routines,
      routinesError: s.routinesError,
      routinesBusy: s.routinesBusy,
    })),
  );
  const list = routines?.enabled ? routines.suggestions ?? [] : [];
  return (
    <WCard icon={SunIcon} title={gt('routine_suggestions')} style={styles.card}>
      {routinesError !== null ? (
        <Note text={gt('routine_unavailable', { error: routinesError })} />
      ) : !routines ? (
        <Note text={gt('routine_loading')} />
      ) : !list.length ? (
        <Note
          text={gt(routines.enabled ? 'routine_learning' : 'routine_off')}
        />
      ) : (
        list.slice(0, 2).map(r => (
          <ResultCard
            key={r.id}
            title={routineTitle(r)}
            detail={
              r.detail ||
              r.summary ||
              gt('routine_observations', {
                count: r.observationCount ?? 0,
                days: r.distinctDates ?? 0,
              })
            }
          >
            <SafetyNote text={r.evidence || gt('routine_evidence')} />
            <Actions>
              <WButton
                label={gt('routine_save_review')}
                disabled={!!routinesBusy}
                onPress={() => decideRoutine(r.id, 'save')}
              />
              <WButton
                secondary
                label={gt('routine_snooze')}
                disabled={!!routinesBusy}
                onPress={() => decideRoutine(r.id, 'snooze')}
              />
              <WButton
                secondary
                label={gt('routine_not_useful')}
                disabled={!!routinesBusy}
                onPress={() => decideRoutine(r.id, 'dismiss')}
              />
            </Actions>
          </ResultCard>
        ))
      )}
    </WCard>
  );
}

async function download(id: string) {
  const path = await saveFile(packPath(id), `incident-${id}.zip`);
  // The browser shows its own download.
  if (path === 'browser') return;
  if (path) showToast(tr('trip.detail.export_saved', { path }), 'success');
  else showToast(tr('trip.detail.export_failed'), 'error');
}

function PacksCard() {
  const { packs, packsError } = useGenAi(
    useShallow(s => ({ packs: s.packs, packsError: s.packsError })),
  );
  return (
    <WCard icon={FileTextIcon} title={gt('packs_title')} style={styles.card}>
      {packsError !== null ? (
        <Note text={gt('packs_unavailable', { error: packsError })} />
      ) : !packs.length ? (
        <Note text={gt('packs_empty')} />
      ) : (
        packs.map(p => (
          <ResultCard
            key={p.id}
            title={p.title || gt('pack_title')}
            meta={
              Number(p.createdAt) > 0
                ? dayAndTime(Number(p.createdAt))
                : gt('pack_saved_local')
            }
          >
            <Actions>
              <WButton
                secondary
                label={gt('pack_download')}
                onPress={() => download(p.id)}
              />
              <WButton
                secondary
                label={gt('pack_delete')}
                onPress={() => deletePack(p.id)}
              />
            </Actions>
          </ResultCard>
        ))
      )}
    </WCard>
  );
}

export default function LocalCards() {
  return (
    <AutoGrid min={400} gap={16}>
      <RoutinesCard />
      <PacksCard />
    </AutoGrid>
  );
}

const styles = StyleSheet.create({ card: { flex: 1 } });
