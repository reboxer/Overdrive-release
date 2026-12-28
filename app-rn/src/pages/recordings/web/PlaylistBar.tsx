// Browser: Resume unwatched, and what plays after each clip.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import LineIcon from '@components/icons/LineIcon';
import SelectField from '@components/forms/SelectField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import { ICON } from './icons';
import { Chip } from './parts';
import type { Playlist, Skip, usePlaylist } from './usePlaylist';

const SKIPS: [Skip, string][] = [
  ['skipDvrOn', 'events.playlist_skip_dvr_on'],
  ['skipDvr', 'events.playlist_skip_dvr'],
  ['skipEvent', 'events.playlist_skip_event'],
  ['skipCam', 'events.playlist_skip_cam'],
  ['unwatchedOnly', 'events.playlist_unwatched_only'],
];

export default function PlaylistBar({
  list,
}: {
  list: ReturnType<typeof usePlaylist>;
}) {
  const t = useWebTokens();
  const [open, setOpen] = useState(false);
  const { playlist, change } = list;
  return (
    <View style={styles.box}>
      <View style={styles.bar}>
        <WButton
          secondary
          label={tr('events.playlist_resume')}
          disabled={list.busy}
          onPress={list.resume}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(o => !o)}
          style={styles.toggle}
        >
          <Text style={[styles.text, { color: t.onSurface }]}>
            {tr('events.playlist_settings')}
          </Text>
          <View style={open && styles.up}>
            <LineIcon icon={ICON.chevron} size={16} color={t.onSurface} />
          </View>
        </Pressable>
      </View>
      {open && (
        <View style={[styles.options, { backgroundColor: t.tile }]}>
          <Text style={[styles.text, { color: t.onSurface }]}>
            {tr('events.playlist_after_clip')}
          </Text>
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

const styles = StyleSheet.create({
  box: { gap: 8, marginBottom: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  up: { transform: [{ rotate: '180deg' }] },
  text: { fontSize: 13, fontWeight: '500' },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
  },
});
