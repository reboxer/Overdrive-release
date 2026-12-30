// Car: one clip in the list (item_recording_landscape).
import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Clip } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { clipSize } from '@i18n/bytes';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Checkbox from '@components/forms/Checkbox';
import Icon from '@components/icons/Icon';
import { clock } from '@lib/clip';
import { two } from '@lib/values';
import { useUpright } from '@components/layout/pageSize';
import IconButton from '@components/buttons/IconButton';
import ClipPicture from '../ClipPicture';
import { isEvent, sizeOf, type KeptState } from '../events';
import {
  actorText,
  distanceText,
  headline,
  placeOf,
  safeKeepBadge,
  severityOf,
  severityText,
  storageOf,
  typeText,
} from './clipText';
import { Badge, MoreMenu, type MenuEntry } from './parts';

const timeOf = (ms: number) => {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
};

interface Props {
  clip: Clip;
  /** The one in the player. */
  active: boolean;
  selecting: boolean;
  selected: boolean;
  duration?: number;
  safeKeep?: KeptState;
  onPress: (clip: Clip) => void;
  onHold: (clip: Clip) => void;
  onShare: (clip: Clip) => void;
  menuOf: (clip: Clip) => MenuEntry[];
}

function ClipRow({
  clip,
  active,
  selecting,
  selected,
  duration,
  safeKeep,
  onPress,
  onHold,
  onShare,
  menuOf,
}: Props) {
  const t = useTheme();
  const upright = useUpright();
  const event = isEvent(clip);
  const severity = severityOf(clip);
  const alarm = severity === 'CRITICAL' ? t.status.danger : t.status.warning;
  const place = placeOf(clip);
  const storage = storageOf(clip);
  const kept = safeKeepBadge(safeKeep);
  const keptLook = kept?.tone
    ? t.status[kept.tone]
    : { ink: t.onSurfaceVariant, face: t.surfaceContainerHighest };
  const seen = [actorText(clip), distanceText(clip)]
    .filter(Boolean)
    .join(' · ');
  const storageInk =
    storage === 'sd'
      ? t.statusSuccess
      : storage === 'usb'
      ? t.tertiary
      : t.onSurfaceVariant;
  return (
    <Pressable
      accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityState={
        selecting ? { checked: selected } : { selected: active }
      }
      accessibilityLabel={
        event
          ? tr('recordings.rec_event_item_description', {
              title: headline(clip),
              time: timeOf(clip.timestamp),
              size: clipSize(sizeOf(clip)),
            })
          : [headline(clip), timeOf(clip.timestamp), place]
              .filter(Boolean)
              .join(', ')
      }
      onPress={() => onPress(clip)}
      onLongPress={() => onHold(clip)}
      android_ripple={t.ripple}
      style={[
        styles.row,
        (selecting ? selected : active) && {
          backgroundColor: t.surfaceContainerHigh,
        },
      ]}
    >
      {active && !selecting && (
        <View style={[styles.marker, { backgroundColor: t.primary }]} />
      )}
      <View style={[styles.thumb, { backgroundColor: t.surfaceContainerHigh }]}>
        <ClipPicture clip={clip} style={StyleSheet.absoluteFill} />
        {severity && (
          <View style={[styles.stripe, { backgroundColor: alarm.ink }]} />
        )}
        {clip.cameraId !== undefined && (
          <Text style={[styles.glass, styles.camera]}>
            {`C${clip.cameraId}`}
          </Text>
        )}
        <Text style={[styles.glass, styles.length]}>{clock(duration)}</Text>
        {kept && (
          <View
            accessibilityLabel={tr('recordings.cd_recording_safekeep_state', {
              state: kept.text || tr('recordings.recording_safekeep_saved'),
            })}
            style={[
              styles.glass,
              styles.kept,
              { backgroundColor: keptLook.face },
            ]}
          >
            <Icon
              name={kept.locked ? 'security_lock' : 'cloud'}
              size={12}
              color={keptLook.ink}
            />
            {!!kept.text && (
              <Text style={[styles.keptText, { color: keptLook.ink }]}>
                {kept.text}
              </Text>
            )}
          </View>
        )}
        {selecting && (
          <View style={styles.check}>
            <Checkbox checked={selected} />
          </View>
        )}
      </View>
      <View style={styles.text}>
        <View style={styles.line}>
          <Text style={[styles.time, medium, { color: t.onSurface }]}>
            {timeOf(clip.timestamp)}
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
              color={alarm.ink}
              background={alarm.face}
            />
          )}
        </View>
        <View style={[styles.line, !place && styles.hidden]}>
          <Icon name="location_pin" size={14} color={t.onSurfaceVariant} />
          <Text
            numberOfLines={1}
            style={[styles.small, { color: t.onSurfaceVariant }]}
          >
            {place || ' '}
          </Text>
        </View>
        <View style={styles.line}>
          <Text
            numberOfLines={1}
            style={[styles.small, { color: t.onSurfaceVariant }]}
          >
            {`${
              clip.pairPending
                ? tr('events.event_pending')
                : seen || headline(clip)
            } · ${clipSize(sizeOf(clip))}`}
          </Text>
          {storage && (
            <Badge
              small
              text={tr(`recordings.storage_${storage}`)}
              color={storageInk}
              background={`${storageInk}24`}
            />
          )}
        </View>
      </View>
      {!selecting && (
        <View style={upright && styles.line}>
          <IconButton
            icon="share"
            size={20}
            label={tr('recordings.cd_share')}
            onPress={() => onShare(clip)}
          />
          <MoreMenu entries={menuOf(clip)} />
        </View>
      )}
    </Pressable>
  );
}

export default memo(ClipRow);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 96,
    marginVertical: 2,
    paddingStart: 6,
    borderRadius: 12,
    overflow: 'hidden',
  },
  marker: {
    position: 'absolute',
    start: 0,
    top: 34,
    width: 3,
    height: 28,
    borderRadius: 2,
  },
  thumb: {
    width: 96,
    height: 54,
    borderRadius: 8,
    overflow: 'hidden',
  },
  stripe: { position: 'absolute', start: 0, top: 0, bottom: 0, width: 4 },
  glass: {
    position: 'absolute',
    borderRadius: 4,
    paddingHorizontal: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    color: '#FFFFFF',
    fontSize: 11,
    lineHeight: 14,
  },
  camera: { top: 3, start: 6 },
  length: { bottom: 3, end: 3, fontVariant: ['tabular-nums'] },
  kept: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    top: 3,
    end: 3,
    height: 16,
  },
  keptText: { fontSize: 10, lineHeight: 13 },
  check: { position: 'absolute', start: 6, bottom: 4 },
  text: { flex: 1, marginStart: 10, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hidden: { opacity: 0 },
  time: { fontSize: 14, fontVariant: ['tabular-nums'] },
  small: { flexShrink: 1, fontSize: 12, lineHeight: 16 },
});
