// Browser: what can be done with the chosen clips. It holds to the bottom of the screen while the list scrolls.
import React, { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Clip } from '@api/endpoints/recordings';
import WButton from '@components/buttons/WButton';
import { useCompact } from '@components/layout/layout';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { useTile } from '@theme/surface';
import { asEvents, removeEvents } from '../removeEvents';
import { readLibrary } from '../useLibraryInfo';
import type { SafeKeep } from '../useClipSafeKeep';
import { remove } from './actions';
import { queueSafeKeep } from './queueSafeKeep';
import type { Join } from './useJoin';
import type { Selection } from './useSelection';

export default function SelectBar({
  selection,
  rows,
  safeKeep,
  join,
}: {
  selection: Selection;
  rows: Clip[];
  safeKeep: SafeKeep;
  join: Join;
}) {
  const t = usePageColors();
  const tile = useTile();
  /** One row to scroll, or they would hide the clips. */
  const phone = useCompact();
  const stopped = useRef(false);
  const { clips, gone, reading } = selection;
  const busy = gone !== null;
  const none = !clips.length || busy;

  const deleteAll = async () => {
    stopped.current = false;
    const done = await (asEvents(clips)
      ? removeEvents(clips)
      : remove(clips, n => {
          selection.setGone(n);
          return !stopped.current;
        }));
    selection.setGone(null);
    if (!done) return;
    selection.stop();
    readLibrary();
  };
  const queue = async () => {
    if (await queueSafeKeep(clips, safeKeep)) selection.stop();
  };
  const saveAsOne = async () => {
    if (await join.pressAll(clips)) selection.stop();
  };
  const buttons = (
    <>
      <WButton
        secondary
        label={tr('common.select_all')}
        disabled={busy}
        onPress={() => selection.add(rows)}
      />
      <WButton
        secondary
        label={tr('events.select_all_matching')}
        disabled={busy || reading}
        onPress={selection.addAll}
      />
      <WButton
        secondary
        label={tr('events.deselect')}
        disabled={busy}
        onPress={selection.clear}
      />
      {safeKeep.on && (
        <WButton
          secondary
          label={tr('safekeep.queue_selected')}
          disabled={none}
          onPress={queue}
        />
      )}
      <WButton
        secondary
        label={tr('events.dv_join_selected')}
        disabled={none}
        onPress={saveAsOne}
      />
      <WButton
        danger
        disabled={none}
        label={
          busy
            ? tr('events.batch_deleted', { deleted: gone })
            : tr('common.delete')
        }
        onPress={deleteAll}
      />
      <WButton
        secondary
        label={tr('common.cancel')}
        onPress={() => {
          stopped.current = true;
          if (!busy) selection.stop();
        }}
      />
    </>
  );
  return (
    <View style={[styles.bar, tile, { backgroundColor: t.tile }]}>
      <Text style={[styles.chosen, { color: t.onSurface }]}>
        {tr('events.n_selected', { n: clips.length })}
      </Text>
      {phone ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={styles.buttons}
        >
          {buttons}
        </ScrollView>
      ) : (
        buttons
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'sticky' as 'relative',
    bottom: 8,
    zIndex: 3,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    marginTop: 12,
  },
  strip: { flexBasis: '100%' },
  buttons: { gap: 8 },
  chosen: { flexGrow: 1, fontSize: 14, fontWeight: '600' },
});
