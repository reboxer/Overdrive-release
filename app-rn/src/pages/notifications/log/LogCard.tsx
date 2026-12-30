// Shared: one notification in the log. A tap opens what it is about, or ticks it while selecting.
import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NotifCategory, NotifItem } from '@api/endpoints/notification';
import { tr } from '@i18n/useT';
import { appLink } from '@app/navigation/webLink';
import { sizes } from '@theme/sizes';
import Checkbox from '@components/forms/Checkbox';
import LineIcon from '@components/icons/LineIcon';
import AuthImage from '@components/media/AuthImage';
import { usePageColors, type PageColors } from '@theme/colors';
import Pill from '@components/feedback/Pill';
import { GROUP_ICON } from '../icons';
import { removeOne, toggleSelected } from './notifLogStore';
import { groupLabel, notifTime } from '../notifText';
import { BellIcon, TrashIcon, VideoIcon } from '@components/icons/lucide';
import { useTile } from '@theme/surface';

export const LogPill = (pill: { text: string; back: string; ink: string }) => (
  <Pill {...pill} style={styles.pill} />
);

export function severityLook(t: PageColors, severity?: string) {
  if (severity === 'critical') return { back: t.badSoft, ink: t.bad };
  if (severity === 'warn') return { back: t.warningSoft, ink: t.warning };
  return { back: t.tertiarySoft, ink: t.tertiary };
}

const COUNTS = [
  ['personCount', 'person'],
  ['vehicleCount', 'vehicle'],
  ['bikeCount', 'bike'],
  ['animalCount', 'animal'],
] as const;
const NEARNESS: Record<string, string> = {
  VERY_CLOSE: 'prox_very_close',
  CLOSE: 'prox_close',
  MID: 'prox_mid',
};

function LogCard({
  item: n,
  category,
  selecting,
  selected,
}: {
  item: NotifItem;
  category?: NotifCategory;
  selecting: boolean;
  selected: boolean;
}) {
  const t = usePageColors();
  const tile = useTile();
  const navigation = useNavigation();
  const [noPicture, setNoPicture] = useState(false);
  const car = sizes.button.height > 48;
  const severity = (n.severity || 'info').toLowerCase();
  const look = severityLook(t, severity);
  const quiet = { back: t.wellStrong, ink: t.onSurfaceVariant };
  const link = appLink(n.url);
  const event =
    !!n.data?.filename ||
    !!n.url?.includes('file=') ||
    (!!n.category?.startsWith('surveillance') && !!n.url);
  const snapshot = n.data?.snapshot;
  const near = n.data?.closestProximity?.toUpperCase();
  const time = n.ts ? notifTime(n.ts) : '';
  const open = () =>
    link && navigation.navigate(...([link.route, link.params] as never));
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.caption };
  return (
    <View style={[styles.card, tile]}>
      {severity !== 'info' && (
        <View style={[styles.bar, { backgroundColor: look.ink }]} />
      )}
      <Pressable
        accessibilityRole={selecting ? 'checkbox' : link ? 'button' : undefined}
        accessibilityLabel={`${n.title ?? ''} — ${time}`}
        aria-checked={selecting ? selected : undefined}
        disabled={!selecting && !link}
        onPress={() => (selecting ? toggleSelected(n.id) : open())}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        {selecting && (
          <View style={styles.check}>
            <Checkbox checked={selected} />
          </View>
        )}
        <View
          style={[
            styles.icon,
            car && styles.iconCar,
            { backgroundColor: look.back },
          ]}
        >
          <LineIcon
            icon={GROUP_ICON[category?.group ?? ''] ?? BellIcon}
            size={car ? 24 : 20}
            color={look.ink}
          />
        </View>
        {/* The car signs its own pictures; anything else is not loaded. */}
        {!noPicture && snapshot && /^\/(?!\/)/.test(snapshot) && (
          <View style={[styles.thumb, { backgroundColor: t.well }]}>
            <AuthImage
              path={snapshot}
              resizeMode="cover"
              style={styles.picture}
              onError={() => setNoPicture(true)}
            />
          </View>
        )}
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              style={[
                styles.title,
                {
                  color: t.onSurface,
                  fontSize: car ? sizes.fs.title : sizes.fs.body,
                },
              ]}
            >
              {n.title}
            </Text>
            {event && (
              <LineIcon icon={VideoIcon} size={16} color={t.onSurfaceVariant} />
            )}
          </View>
          {!!n.body && (
            <Text
              numberOfLines={2}
              style={{
                color: t.onSurfaceVariant,
                fontSize: car ? sizes.fs.body : sizes.fs.label,
                lineHeight: (car ? sizes.fs.body : sizes.fs.label) * 1.45,
              }}
            >
              {n.body}
            </Text>
          )}
          <View style={styles.meta}>
            <LogPill
              text={tr(
                `notiflog.sev_${
                  severity === 'critical' || severity === 'warn'
                    ? severity
                    : 'info'
                }`,
              ).toUpperCase()}
              {...look}
            />
            {category && (
              <LogPill text={groupLabel(category.group)} {...quiet} />
            )}
            {!!n.data?.place && <Text style={small}>{n.data.place}</Text>}
            {COUNTS.map(
              ([field, word]) =>
                !!n.data?.[field] && (
                  <LogPill
                    key={field}
                    text={`${n.data[field]} ${tr(`notiflog.${word}`)}`}
                    {...quiet}
                  />
                ),
            )}
            {near && (
              <LogPill
                text={tr(`notiflog.${NEARNESS[near] ?? 'prox_far'}`)}
                {...(near === 'VERY_CLOSE'
                  ? severityLook(t, 'critical')
                  : near === 'CLOSE'
                  ? severityLook(t, 'warn')
                  : quiet)}
              />
            )}
            <Text style={[small, styles.time]}>{time}</Text>
          </View>
        </View>
      </Pressable>
      {!selecting && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('notiflog.delete')}
          onPress={() => removeOne(n.id)}
          style={[styles.delete, car && styles.deleteCar]}
        >
          <LineIcon icon={TrashIcon} size={18} color={t.onSurfaceVariant} />
        </Pressable>
      )}
    </View>
  );
}

export default memo(LogCard);

const styles = StyleSheet.create({
  pill: { paddingVertical: 3, borderRadius: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 72,
    borderRadius: 16,
    paddingEnd: 12,
  },
  bar: {
    position: 'absolute',
    top: 14,
    bottom: 14,
    start: 0,
    width: 3,
    borderTopEndRadius: 3,
    borderBottomEndRadius: 3,
  },
  main: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
  },
  pressed: { opacity: 0.8 },
  check: { alignSelf: 'center' },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCar: { width: 48, height: 48 },
  thumb: { width: 64, height: 48, borderRadius: 8, overflow: 'hidden' },
  picture: { width: '100%', height: '100%' },
  body: { flex: 1, minWidth: 0 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 22,
  },
  title: { flexShrink: 1, fontWeight: '700' },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 4,
    marginTop: 8,
  },
  time: { marginStart: 'auto', fontVariant: ['tabular-nums'] },
  delete: {
    width: 40,
    height: 40,
    marginTop: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteCar: { width: 56, height: 56, marginTop: 10 },
});
