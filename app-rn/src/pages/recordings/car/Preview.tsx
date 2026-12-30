// Car: the pane beside the list: the chosen clip's player, what is known about it, and its menu. Full screen, the
// player alone is left; it stays mounted, so the clip goes on playing.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Clip } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { clipSize } from '@i18n/bytes';
import { dayAndTime } from '@i18n/dateText';
import VideoPlayer from '@components/media/VideoPlayer';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { clock } from '@lib/clip';
import {
  actorText,
  distanceText,
  headline,
  severityOf,
  severityText,
  storageOf,
  typeText,
} from './clipText';
import { isEvent, partnersOf, videosOf } from '../events';
import { Badge, EmptyPane, MoreMenu, type MenuEntry } from './parts';
import Animated from 'react-native-reanimated';
import { Chevron } from '@components/motion/Expand';
import { FADE_IN } from '@components/motion/motion';
import IconButton from '@components/buttons/IconButton';

/** "Starts 5 s later · 1:13 · 13 MB": the windshield videos, together. */
function frontText(event: Clip) {
  const fronts = partnersOf(event);
  const sum = (of: (c: Clip) => number) =>
    fronts.reduce((n, c) => n + of(c), 0);
  const known = fronts.every(c => (c.end ?? 0) > (c.start ?? 0));
  const rest = [
    ...(known ? [clock(sum(c => c.end! - c.start!))] : []),
    clipSize(sum(c => c.size)),
  ].join(' · ');
  const seconds = Math.round((fronts[0].offsetMs ?? 0) / 1000);
  return seconds >= 1
    ? tr('recordings.rec_details_front_value', { seconds, rest })
    : rest;
}

export default function Preview({
  clip,
  full,
  onFull,
  onPrevious,
  onNext,
  duration,
  onDuration,
  menu,
  playhead,
  onTimeline,
  onBack,
  advanced,
}: {
  clip: Clip | null;
  full: boolean;
  onFull: (full: boolean) => void;
  onPrevious?: () => void;
  onNext?: () => void;
  duration?: number;
  onDuration: (ms: number) => void;
  menu: MenuEntry[];
  playhead: React.RefObject<number | null>;
  /** Opens the timeline at the clip's start. */
  onTimeline: () => void;
  /** The way back to the list, where it takes the list's place. */
  onBack?: () => void;
  /** The names of all its files. */
  advanced: boolean;
}) {
  const t = useTheme();
  const [details, setDetails] = useState(false);
  if (!clip)
    return (
      <View style={[styles.card, { backgroundColor: t.surfaceContainer }]}>
        <EmptyPane
          icon="play_circle"
          title={tr('recordings.recordings_preview_placeholder_title')}
          body={tr('recordings.recordings_preview_placeholder_body')}
        />
      </View>
    );
  const event = isEvent(clip);
  const severity = severityOf(clip);
  const none = tr('recordings.recording_preview_not_available');
  const facts: [string, string][] = [
    [
      'detected',
      actorText(clip) || tr('recordings.recording_preview_no_detection'),
    ],
    ['distance', distanceText(clip) || none],
    ['recorded', dayAndTime(clip.timestamp)],
    ['duration', duration ? clock(duration) : none],
    [
      'storage',
      tr(
        `recordings.recording_preview_storage_${storageOf(clip) ?? 'unknown'}`,
      ),
    ],
    ['file_size', clipSize(clip.size)],
  ];
  return (
    <View
      style={[
        styles.card,
        full ? styles.cardFull : { backgroundColor: t.surfaceContainer },
      ]}
    >
      {!full && (
        <>
          <View style={styles.head}>
            {onBack && (
              <IconButton
                icon="back"
                label={tr('common.back')}
                onPress={onBack}
              />
            )}
            <Text
              numberOfLines={1}
              style={[styles.title, medium, { color: t.onSurface }]}
            >
              {headline(clip)}
            </Text>
            {event ? (
              <Badge
                icon="dashcam_front"
                text={tr('events.event_badge')}
                color={t.onSurfaceVariant}
                background={t.surfaceContainerHighest}
              />
            ) : (
              <Badge
                text={typeText(clip)}
                color={t.onPrimaryContainer}
                background={`${t.primary}24`}
              />
            )}
            {severity && (
              <Badge
                text={severityText(severity)}
                color={
                  severity === 'CRITICAL' ? t.onErrorContainer : t.statusWarning
                }
                background={
                  severity === 'CRITICAL'
                    ? t.errorContainer
                    : `${t.statusWarning}29`
                }
              />
            )}
            <IconButton
              icon="tl_ic_timeline"
              label={tr('recordings.timeline_show_in_timeline')}
              onPress={onTimeline}
            />
            <View style={styles.push} />
            <MoreMenu entries={menu} />
          </View>
          <Text
            numberOfLines={1}
            ellipsizeMode="middle"
            style={[styles.file, { color: t.onSurfaceVariant }]}
          >
            {(advanced ? videosOf(clip) : [clip])
              .map(c => c.filename)
              .join(' + ')}
          </Text>
        </>
      )}
      <Animated.View entering={FADE_IN} style={styles.holder}>
        <VideoPlayer
          clip={clip}
          title={headline(clip)}
          full={full}
          onFull={onFull}
          onPrevious={onPrevious}
          onNext={onNext}
          onDuration={onDuration}
          playhead={playhead}
          front={partnersOf(clip)[0]}
          showName={advanced}
          style={[styles.player, full && styles.playerFull]}
        />
      </Animated.View>
      {!full && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: details }}
          onPress={() => setDetails(d => !d)}
          android_ripple={t.ripple}
          style={[styles.toggle, { backgroundColor: t.surfaceContainerHigh }]}
        >
          <Text style={[styles.toggleText, medium, { color: t.onSurface }]}>
            {tr('recordings.recording_preview_details')}
          </Text>
          <Chevron open={details} color={t.onSurfaceVariant} />
        </Pressable>
      )}
      {!full && details && (
        <View style={styles.grid}>
          {facts.map(([name, value]) => (
            <View key={name} style={styles.fact}>
              <Text style={[styles.label, { color: t.onSurfaceVariant }]}>
                {tr(`recordings.recording_preview_${name}`).toUpperCase()}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.value, { color: t.onSurface }]}
              >
                {value}
              </Text>
            </View>
          ))}
          {event && (
            <View style={[styles.fact, styles.wide]}>
              <Text style={[styles.label, { color: t.onSurfaceVariant }]}>
                {tr('tlview.sourceOem').toUpperCase()}
              </Text>
              <Text style={[styles.value, { color: t.onSurface }]}>
                {frontText(clip)}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 12, padding: 12 },
  cardFull: { padding: 0, borderRadius: 0, backgroundColor: '#000000' },
  head: { flexDirection: 'row', alignItems: 'center', height: 48, gap: 6 },
  title: { flexShrink: 1, fontSize: 15 },
  push: { flex: 1 },
  file: { marginBottom: 8, fontSize: 12, fontFamily: 'monospace' },
  holder: { flex: 1 },
  player: { flex: 1, minHeight: 120, borderRadius: 8 },
  playerFull: { borderRadius: 0 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    marginTop: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  toggleText: { flex: 1, fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 8 },
  fact: { width: '33.33%', paddingVertical: 6, paddingHorizontal: 8 },
  wide: { width: '100%' },
  label: { fontSize: 12, letterSpacing: 0.5 },
  value: { marginTop: 2, fontSize: 13 },
});
