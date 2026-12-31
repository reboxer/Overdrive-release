// Browser: one clip in the Events grid.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Clip } from '@api/endpoints/recordings';
import { useTile } from '@theme/surface';
import { tr } from '@i18n/useT';
import Animated from 'react-native-reanimated';
import { savedGlow } from '@components/motion/motion';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { actorsOf, clock } from '@lib/clip';
import ClipPicture from '../ClipPicture';
import type { SafeKeep } from '../useClipSafeKeep';
import { isEvent, keptState, sizeOf, videosOf } from '../events';
import { evidencePack } from './actions';
import { download } from './downloadEvent';
import { ACTOR_ICON, STORAGE_ICON } from './kindIcons';
import { badgeText, openSafeKeep, partlyText } from './safeKeepSheet';
import {
  bytesText,
  clipTime,
  deterrentTexts,
  distanceText,
  severityOf,
  severityText,
  storageText,
  typeColor,
  typeText,
} from './text';
import type { Join } from './useJoin';
import { useNear } from './useNear';
import {
  AsteriskIcon,
  DotIcon,
  JoinIcon,
  PlayFilledIcon,
} from '@components/icons/lineIcons';
import {
  ArrowDownToLineIcon,
  CheckIcon,
  ClockIcon,
  LockIcon,
  MapPinIcon,
  TrashIcon,
} from '@components/icons/lucide';

export default function ClipCard({
  clip,
  width,
  justSaved,
  selected,
  grouped,
  advanced,
  paused,
  safeKeep,
  join,
  onPress,
  onDelete,
}: {
  clip: Clip;
  width: number;
  /** It was still being recorded a moment ago. */
  justSaved?: boolean;
  /** Null while nothing is being chosen. */
  selected: boolean | null;
  /** Rows are moments. */
  grouped: boolean;
  /** Every file's name. */
  advanced: boolean;
  /** A clip plays: a picture not there yet waits for it. */
  paused: boolean;
  safeKeep: SafeKeep;
  join: Join;
  onPress: () => void;
  onDelete: () => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  const [missing, setMissing] = useState(false);
  const { ref, near } = useNear();
  const [pictured, setPictured] = useState(false);
  const event = isEvent(clip);
  const kept = safeKeep.on ? keptState(clip, safeKeep.states) : undefined;
  // A moment is as long as its own span.
  const span = (clip.end ?? 0) - (clip.start ?? 0);
  const length = (event || grouped) && span > 0 ? clock(span) : clip.duration;
  const names = event && advanced ? videosOf(clip) : [clip];
  const severity = severityOf(clip);
  const joining = selected === null ? join.stateOf(clip) : null;
  const place = clip.place?.medium || clip.place?.short;
  // It joins its event in a moment.
  const where = clip.pairPending ? tr('events.event_pending') : place;
  const storage = storageText(clip.storage);
  const soft = { color: t.onSurfaceVariant };
  /** Buttons and pills stand out from the card's own colour. */
  const storageColors: Record<string, [string, string]> = {
    SD_CARD: [t.primarySoft, t.primary],
    USB: [t.tertiarySoft, t.tertiary],
  };
  const distanceColors: Record<string, [string, string]> = {
    VERY_CLOSE: [t.badSoft, t.bad],
    CLOSE: [t.warningSoft, t.warning],
  };
  const raised = t.well;
  const strong = { color: t.onSurface };

  const pill = (
    key: string,
    label: string,
    icon?: LineArt,
    colors: [string, string] = [raised, t.onSurfaceVariant],
    hint?: string,
  ) => (
    <View
      key={key}
      accessibilityLabel={hint && `${hint} ${label}`}
      style={[styles.pill, { backgroundColor: colors[0] }]}
    >
      {icon && <LineIcon icon={icon} size={13} color={colors[1]} />}
      <Text style={[styles.pillText, { color: colors[1] }]}>{label}</Text>
    </View>
  );
  const action = (
    icon: LineArt,
    hint: string,
    onAction: () => void,
    color = t.onSurfaceVariant,
    text?: string,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      onPress={onAction}
      style={[styles.action, { backgroundColor: raised }]}
    >
      {text ? (
        <Text style={[styles.percent, { color }]}>{text}</Text>
      ) : (
        <LineIcon icon={icon} size={16} color={color} />
      )}
    </Pressable>
  );
  const distance = distanceText(clip);
  return (
    <Animated.View
      ref={ref}
      style={[
        styles.card,
        tile,
        justSaved && savedGlow(t.primary),
        { width },
        selected && {
          boxShadow: `0 0 0 2px ${t.primary}`,
        },
      ]}
    >
      {/* The card's own buttons lie over this, beside it for a screen reader. */}
      <Pressable
        accessibilityRole={selected === null ? 'button' : 'checkbox'}
        accessibilityState={selected === null ? {} : { checked: selected }}
        accessibilityLabel={`${typeText(clip)}, ${clipTime(clip)}, ${
          event ? `${tr('events.event_badge_aria')}, ` : ''
        }${clip.filename}`}
        onPress={onPress}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="box-none" style={styles.picture}>
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.empty,
            { backgroundColor: t.wellStrong },
          ]}
        >
          {missing && (
            <Text style={[styles.missing, soft]}>
              {tr('events.no_preview')}
            </Text>
          )}
        </View>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, clip.watched && styles.seen]}
        >
          {near && (pictured || !paused) && (
            <ClipPicture
              clip={clip}
              style={StyleSheet.absoluteFill}
              onMissing={() => setMissing(true)}
              onShown={() => setPictured(true)}
            />
          )}
        </View>
        <View pointerEvents="none" style={styles.play}>
          <LineIcon icon={PlayFilledIcon} size={18} color="#FFFFFF" />
        </View>
        <View pointerEvents="none" style={[styles.over, styles.type]}>
          <View
            style={[styles.dot, { backgroundColor: typeColor(clip.type) }]}
          />
          <Text style={styles.overText}>{typeText(clip)}</Text>
        </View>
        {event && (
          <View pointerEvents="none" style={[styles.over, styles.pair]}>
            <Text style={styles.overText}>{tr('events.event_badge')}</Text>
          </View>
        )}
        <View pointerEvents="none" style={[styles.over, styles.meta]}>
          <Text style={styles.overText}>
            {[length, bytesText(sizeOf(clip))].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {selected !== null && (
          <View
            pointerEvents="none"
            style={[
              styles.check,
              selected
                ? { backgroundColor: t.primary, borderColor: t.primary }
                : styles.unchecked,
            ]}
          >
            {selected && (
              <LineIcon
                icon={CheckIcon}
                size={16}
                color={t.onPrimary}
                strokeWidth={3}
              />
            )}
          </View>
        )}
        {kept && (
          <Pressable
            accessibilityRole="button"
            disabled={selected !== null}
            accessibilityHint={
              kept.partly ? partlyText(clip, safeKeep) : undefined
            }
            onPress={() => openSafeKeep(safeKeep, clip, advanced)}
            style={[
              styles.over,
              styles.kept,
              {
                backgroundColor:
                  KEPT[kept.partly ? 'queued' : kept.state ?? ''] ?? OVER,
              },
            ]}
          >
            {(kept.locked || kept.partly) && (
              <LineIcon icon={LockIcon} size={12} color="#FFFFFF" />
            )}
            <Text style={styles.overText}>{badgeText(kept)}</Text>
          </Pressable>
        )}
      </View>
      <View
        pointerEvents="box-none"
        style={[
          styles.info,
          !clip.watched && { backgroundColor: t.primarySoft },
        ]}
      >
        {!clip.watched && (
          <View style={[styles.fresh, { backgroundColor: t.primary }]} />
        )}
        <View
          pointerEvents="none"
          style={[
            styles.state,
            { backgroundColor: clip.watched ? t.tile : t.primary },
          ]}
        >
          <LineIcon
            icon={clip.watched ? CheckIcon : DotIcon}
            size={14}
            color={clip.watched ? t.onSurfaceVariant : t.onPrimary}
          />
          <Text
            style={[
              styles.stateText,
              { color: clip.watched ? t.onSurfaceVariant : t.onPrimary },
            ]}
          >
            {tr(clip.watched ? 'events.watched_clip' : 'events.unwatched_clip')}
          </Text>
        </View>
        <View pointerEvents="none" style={styles.line}>
          <Text style={[styles.time, strong]}>{clipTime(clip)}</Text>
          {!!storage &&
            pill(
              'storage',
              storage,
              STORAGE_ICON[clip.storage as keyof typeof STORAGE_ICON],
              storageColors[clip.storage ?? ''],
            )}
        </View>
        {!!where && (
          <View pointerEvents="none" style={styles.line}>
            <LineIcon
              icon={clip.pairPending ? ClockIcon : MapPinIcon}
              size={14}
              color={t.onSurfaceVariant}
            />
            <Text numberOfLines={1} style={[styles.place, soft]}>
              {where}
            </Text>
          </View>
        )}
        <View pointerEvents="none" style={styles.pills}>
          {actorsOf(clip).map(a =>
            pill(
              a.kind,
              String(a.count),
              ACTOR_ICON[a.kind],
              undefined,
              tr(`events.actor_${a.kind}`),
            ),
          )}
          {!!severity &&
            pill(
              'severity',
              severityText(severity),
              undefined,
              severity === 'CRITICAL'
                ? [t.badSoft, t.bad]
                : severity === 'ALERT'
                ? [t.warningSoft, t.warning]
                : [t.tertiarySoft, t.tertiary],
            )}
          {!!distance &&
            pill(
              'distance',
              distance,
              undefined,
              distanceColors[clip.peakProximity ?? ''],
            )}
          {deterrentTexts(clip).map(d => pill(d, d))}
        </View>
        <View pointerEvents="box-none" style={styles.foot}>
          <View pointerEvents="none" style={styles.names}>
            {names.map(v => (
              <Text
                key={v.filename}
                numberOfLines={1}
                style={[styles.name, soft]}
              >
                {v.filename}
              </Text>
            ))}
          </View>
          {selected === null && (
            <>
              {joining &&
                action(
                  JoinIcon,
                  joining.hint,
                  () => join.press(clip),
                  joining.ready ? t.primary : undefined,
                  joining.text,
                )}
              {!!clip.id &&
                action(AsteriskIcon, tr('events.pack_create_title'), () =>
                  evidencePack(clip),
                )}
              {action(ArrowDownToLineIcon, tr('common.download'), () =>
                download(clip),
              )}
              {action(
                TrashIcon,
                tr(event ? 'events.delete_event_confirm' : 'common.delete'),
                onDelete,
              )}
            </>
          )}
        </View>
      </View>
    </Animated.View>
  );
}

const OVER = 'rgba(0, 0, 0, 0.66)';
const KEPT: Record<string, string> = {
  saved: 'rgba(22, 163, 74, 0.92)',
  uploading: 'rgba(37, 99, 235, 0.92)',
  queued: 'rgba(217, 119, 6, 0.92)',
  waiting: 'rgba(217, 119, 6, 0.92)',
  failed: 'rgba(220, 38, 38, 0.92)',
};

const SMALL = { height: 20, borderRadius: 8 };

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden' },
  fresh: {
    position: 'absolute',
    start: 0,
    top: 0,
    bottom: 0,
    width: 4,
    zIndex: 1,
  },
  picture: { width: '100%', aspectRatio: 16 / 9 },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    // Under the play button.
    paddingTop: 76,
  },
  missing: { fontSize: 12 },
  seen: { opacity: 0.5 },
  play: {
    position: 'absolute',
    top: '50%',
    start: '50%',
    width: 44,
    height: 44,
    margin: -22,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    boxShadow: '0 0 0 2px rgba(255, 255, 255, 0.6)',
  },
  over: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 9,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
  },
  overText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  type: { top: 8, start: 8 },
  pair: { top: 36, start: 8 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  meta: { bottom: 8, end: 8, ...SMALL },
  kept: { bottom: 8, start: 8, ...SMALL },
  check: {
    position: 'absolute',
    top: 10,
    end: 10,
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unchecked: { borderColor: '#FFFFFF', backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  info: { flexGrow: 1, padding: 14, gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 7,
  },
  stateText: { fontSize: 12, fontWeight: '800' },
  time: { flex: 1, fontSize: 15, fontWeight: '700' },
  place: { flex: 1, fontSize: 12 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 9,
  },
  pillText: { fontSize: 12, fontWeight: '600' },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 'auto',
    minHeight: 40,
  },
  names: { flex: 1, minWidth: 0 },
  name: { fontSize: 12 },
  action: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percent: { fontSize: 10, fontWeight: '600' },
});
