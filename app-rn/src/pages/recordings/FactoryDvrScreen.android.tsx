// Car: BYD's own dashcam clips on the microSD card (FactoryDvrFragment). Read-only: plays and copies them.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useNavigation } from '@react-navigation/native';
import { useRead } from '@hooks/useRead';
import { useImmersiveWhile } from '@hooks/immersive';
import { useBackKey } from '@hooks/useBackKey';
import type { Clip } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { carFileSize } from '@i18n/carFormat';
import { dayAndTime } from '@i18n/dateText';
import VideoPlayer from '@components/media/VideoPlayer';
import {
  copyClip,
  pickDestination,
  scanFactoryClips,
  type FactoryClip,
  type FactoryScan,
} from '@platform/factoryDvrNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import LineIcon from '@components/icons/LineIcon';

import Spinner from '@components/feedback/Spinner';
import IconButton from '@components/buttons/IconButton';
import { RotateCwIcon } from '@components/icons/lucide';

/** Outlives the page: a long copy still reports when it is done. */
let copying = false;

async function saveCopy(clip: FactoryClip) {
  if (copying) return showToast(tr('recordings.factory_dvr_save_busy'));
  copying = true;
  try {
    const to = await pickDestination(clip.name).catch(() => undefined);
    if (to === undefined)
      return showToast(tr('recordings.factory_dvr_no_picker'));
    if (to === null) return;
    showToast(tr('recordings.factory_dvr_saving', { name: clip.name }));
    const done = await copyClip(clip.path, to).catch(() => false);
    showToast(
      tr(
        done
          ? 'recordings.factory_dvr_saved'
          : 'recordings.factory_dvr_save_failed',
        { name: clip.name },
      ),
      done ? 'success' : 'error',
    );
  } finally {
    copying = false;
  }
}

const titleOf = (c: FactoryClip) => `${dayAndTime(c.modified)} · ${c.name}`;

/** The player reads a clip's file name, size and address. */
const asClip = (c: FactoryClip): Clip => ({
  filename: c.name,
  type: 'oemDashcam',
  timestamp: c.modified,
  size: c.size,
  videoUrl: `file://${encodeURI(c.path)}`,
});

function stateText(scan: FactoryScan | null): string | null {
  if (!scan || scan.status === 'NOT_FOUND')
    return tr('recordings.factory_dvr_not_found');
  if (scan.status === 'NO_CARD') return tr('recordings.factory_dvr_no_card');
  if (scan.status === 'UNREADABLE')
    return tr('recordings.factory_dvr_unreadable', {
      folder: scan.folder ?? '',
    });
  return scan.clips.length
    ? null
    : tr('recordings.factory_dvr_empty', { folder: scan.folder ?? '' });
}

export default function FactoryDvrScreen(_props: { header?: React.ReactNode }) {
  const t = useTheme();
  const navigation = useNavigation();
  const {
    data: scan,
    reading: busy,
    again: read,
  } = useRead(['factoryDvr'], () => scanFactoryClips().catch(() => null));
  const [at, setAt] = useState<number | null>(null);
  const clips = scan?.clips ?? [];

  const playing = at !== null;
  useImmersiveWhile(playing);
  useBackKey(playing, () => setAt(null));
  useEffect(
    () => navigation.addListener('blur', () => setAt(null)),
    [navigation],
  );

  const soft = { color: t.onSurfaceVariant };
  const state = busy ? tr('recordings.factory_dvr_scanning') : stateText(scan);
  const folder = scan?.folder ?? '';
  const summary =
    state || !scan
      ? ''
      : scan.total > clips.length
      ? tr('recordings.factory_dvr_summary_newest', {
          shown: clips.length,
          total: scan.total,
          folder,
        })
      : tr('recordings.factory_dvr_summary', { count: clips.length, folder });
  return (
    <View style={styles.flex}>
      <View style={[styles.flex, styles.page]}>
        <View style={styles.header}>
          <IconButton
            icon="back"
            label={tr('common.cd_back')}
            onPress={() => navigation.goBack()}
          />
          <View style={styles.flex}>
            <Text style={[styles.title, medium, { color: t.onSurface }]}>
              {tr('recordings.factory_dvr_title')}
            </Text>
            {!!summary && <Text style={[styles.small, soft]}>{summary}</Text>}
            {!busy && scan?.partial && (
              <Text style={[styles.small, soft]}>
                {tr('recordings.factory_dvr_partial')}
              </Text>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('recordings.factory_dvr_refresh')}
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={read}
            android_ripple={{ color: t.outlineVariant, borderless: true }}
            style={[styles.refresh, busy && styles.off]}
          >
            <LineIcon
              icon={RotateCwIcon}
              size={24}
              color={t.onSurfaceVariant}
            />
          </Pressable>
        </View>
        {state ? (
          <View style={styles.state}>
            {busy && <Spinner size={48} />}
            <Text style={[styles.stateText, soft]}>{state}</Text>
          </View>
        ) : (
          <FlashList
            data={clips}
            keyExtractor={(c, i) => `${i}${c.path}`}
            contentContainerStyle={styles.list}
            renderItem={({ item, index }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => setAt(index)}
                android_ripple={{ color: t.outlineVariant }}
                style={styles.row}
              >
                <Icon name="play_circle" size={24} color={t.onSurfaceVariant} />
                <View style={styles.flex}>
                  <Text
                    numberOfLines={1}
                    style={[styles.time, medium, { color: t.onSurface }]}
                  >
                    {dayAndTime(item.modified)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="middle"
                    style={[styles.small, soft]}
                  >
                    {`${item.relativePath} · ${carFileSize(item.size)}`}
                  </Text>
                </View>
                <IconButton
                  icon="backup_export"
                  label={tr('recordings.factory_dvr_save_copy')}
                  onPress={() => saveCopy(item)}
                />
              </Pressable>
            )}
          />
        )}
      </View>
      {at !== null && clips[at] && (
        <View style={StyleSheet.absoluteFill}>
          <VideoPlayer
            external
            full
            clip={asClip(clips[at])}
            title={titleOf(clips[at])}
            onFull={() => setAt(null)}
            onPrevious={at + 1 < clips.length ? () => setAt(at + 1) : undefined}
            onNext={at > 0 ? () => setAt(at - 1) : undefined}
            style={styles.flex}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: 24, paddingTop: 8 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 64,
  },
  title: { fontSize: 20 },
  small: { fontSize: 13, marginTop: 2 },
  refresh: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.38 },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  stateText: { fontSize: 16, textAlign: 'center' },
  list: { paddingTop: 8, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 8,
    paddingStart: 12,
    borderRadius: 12,
  },
  time: { fontSize: 16 },
});
