// Browser: Resume unwatched, and what plays after each clip.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { Chevron } from '@components/motion/Expand';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { Chip } from './parts';
import type { MarkAll } from './useMarkAll';
import type { Playlist, Skip, usePlaylist } from './usePlaylist';

const SKIPS: [Skip, string][] = [
  ['skipDvrOn', 'events.playlist_skip_dvr_on'],
  ['skipDvr', 'events.playlist_skip_dvr'],
  ['skipEvent', 'events.playlist_skip_event'],
  ['skipCam', 'events.playlist_skip_cam'],
  ['unwatchedOnly', 'events.playlist_unwatched_only'],
  ['markedOnly', 'events.playlist_marked_only'],
  ['markAllWatchedOnEnd', 'events.playlist_mark_all_watched'],
];

type List = ReturnType<typeof usePlaylist>;

/** What plays after each clip; also in the player. */
export function PlaylistSettings({ list }: { list: List }) {
  const t = usePageColors();
  const [open, setOpen] = useState(false);
  const { playlist, change } = list;
  const text = [styles.text, { color: t.onSurface }];
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(o => !o)}
        style={styles.toggle}
      >
        <Text style={text}>{tr('events.playlist_settings')}</Text>
        <Chevron open={open} size={16} color={t.onSurface} />
      </Pressable>
      {open && (
        <View style={styles.options}>
          <Text style={text}>{tr('events.playlist_after_clip')}</Text>
          <SelectField<Playlist['direction']>
            label={tr('events.playlist_after_clip')}
            value={playlist.direction}
            options={[
              { value: -1, label: tr('events.playlist_newer') },
              { value: 1, label: tr('events.playlist_older') },
              { value: 0, label: tr('events.playlist_stop') },
            ]}
            onChange={direction => change({ direction })}
          />
          {SKIPS.map(([key, label]) => (
            <Chip
              key={key}
              label={tr(label)}
              on={playlist[key]}
              onPress={() => change({ [key]: !playlist[key] })}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function PlaylistBar({
  list,
  markAll,
}: {
  list: List;
  markAll: MarkAll;
}) {
  return (
    <View style={styles.bar}>
      <WButton
        quiet
        label={tr('events.playlist_resume')}
        disabled={list.busy}
        onPress={list.resume}
      />
      <WButton
        quiet
        label={markAll.doing ?? tr('events.mark_all_watched')}
        disabled={markAll.doing !== null}
        onPress={() => markAll.run(true)}
      />
      <PlaylistSettings list={list} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    columnGap: 12,
    marginBottom: 12,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  text: { fontSize: 13, fontWeight: '500' },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    padding: 8,
  },
});
