// The page's top row on the timeline: the day it is at, which opens the calendar, and Live.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from '@components/icons/Icon';
import { tr } from '@i18n/useT';
import { medium } from '@theme/fonts';
import { useTimelineColours } from './look';
import { pickDay } from './pickDay';
import { useView, type Session } from './session';
import { dayText } from './zone';

function Pill({
  icon,
  text,
  label,
  onPress,
}: {
  icon: React.ReactNode;
  text: string;
  label?: string;
  onPress: () => void;
}) {
  const t = useTimelineColours();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={t.ripple}
      style={[styles.pill, { backgroundColor: t.raised }]}
    >
      {icon}
      <Text style={[styles.text, medium, { color: t.text }]}>{text}</Text>
    </Pressable>
  );
}

export function DayPill({
  session,
  short,
}: {
  session: Session;
  /** Only "Today", where there is little room. */
  short?: boolean;
}) {
  const t = useTimelineColours();
  const { day, today } = useView(session, v => ({
    day: v.day,
    today: v.today,
  }));
  const { near, date } = day ? dayText(day, today) : { near: null, date: '' };
  const text = near && !short ? `${near} · ${date}` : near ?? date;
  return (
    <Pill
      icon={<Icon name="events" size={20} color={t.textSoft} />}
      text={text}
      label={`${tr('tlview.ariaDate')}, ${text}`}
      onPress={() => day && pickDay(session)}
    />
  );
}

export const LivePill = ({ onPress }: { onPress: () => void }) => (
  <Pill
    icon={<View style={styles.live} />}
    text={tr('tlview.live')}
    onPress={onPress}
  />
);

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingStart: 10,
    paddingEnd: 12,
    borderRadius: 20,
    overflow: 'hidden',
  },
  text: { fontSize: 14 },
  live: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF5449' },
});
