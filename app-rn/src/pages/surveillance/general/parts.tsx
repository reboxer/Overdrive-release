// Shared: small parts of the General tab's cards.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { zones } from '../detection/parts';
import type { DeterrentAction } from '../survStore';
import {
  ClockIcon,
  LoaderIcon,
  MapPinIcon,
  MonitorIcon,
  SirenIcon,
  TriangleExclamationPointIcon,
} from '@components/icons/lucide';

export type SurvLink = 'storage' | 'events' | GeneralLink;

export type GeneralLink =
  | 'parking'
  | 'bydCloud'
  | 'recordings'
  | 'notifications';

export const ICON = {
  clock: ClockIcon,
  monitor: MonitorIcon,
  siren: SirenIcon,
  impact: LoaderIcon,
  pin: MapPinIcon,
};

export const THEMES = [
  { name: 'Sentry 1', file: 'sentry1.gif' },
  { name: 'Sentry 2', file: 'sentry2.gif' },
];

export const THEME_BASE =
  'https://raw.githubusercontent.com/yash-srivastava/Overdrive-release/refs/heads/main/themes/';

export const actions = (): { value: DeterrentAction; label: string }[] => [
  { value: 'silent', label: tr('surveillance.deterrent_silent_option') },
  { value: 'flash_lights', label: tr('surveillance.deterrent_flash_option') },
  { value: 'find_car', label: tr('surveillance.deterrent_horn_option') },
];

export const triggers = () => [
  { value: 'any' as const, label: tr('surveillance.deterrent_trigger_any') },
  {
    value: 'person' as const,
    label: tr('surveillance.deterrent_trigger_person'),
  },
  {
    value: 'person_or_vehicle' as const,
    label: tr('surveillance.deterrent_trigger_person_vehicle'),
  },
];

export const deterrentZones = () => [
  { value: 'follow' as const, label: tr('surveillance.deterrent_zone_follow') },
  ...zones(),
];

export const actionBadge = (): Record<DeterrentAction, string> => ({
  silent: tr('surveillance.deterrent_silent_badge'),
  flash_lights: tr('surveillance.deterrent_flash_badge'),
  find_car: tr('surveillance.deterrent_horn_badge'),
});

export function Caption({ text, color }: { text: string; color?: string }) {
  const t = usePageColors();
  return (
    <Text
      style={[
        styles.caption,
        { color: color || t.onSurfaceVariant, fontSize: sizes.fs.label },
      ]}
    >
      {text}
    </Text>
  );
}

export function LinkText({
  text,
  onPress,
  color,
}: {
  text: string;
  onPress: () => void;
  color?: string;
}) {
  const t = usePageColors();
  return (
    <Text
      accessibilityRole="link"
      onPress={onPress}
      style={[
        styles.link,
        { color: color || t.primary, fontSize: sizes.fs.label },
      ]}
    >
      {text}
    </Text>
  );
}

/** The warning box with an Open BYD Cloud link (.surv-warn). */
export function CloudWarning({
  text,
  link,
  onOpen,
}: {
  text: string;
  link: string;
  onOpen: () => void;
}) {
  const t = usePageColors();
  return (
    <View style={[styles.warn, { backgroundColor: t.warningSoft }]}>
      <LineIcon
        icon={TriangleExclamationPointIcon}
        size={18}
        color={t.warning}
      />
      <Text
        style={[
          styles.warnText,
          { color: t.warning, fontSize: sizes.fs.label },
        ]}
      >
        {text}{' '}
        <Text
          accessibilityRole="link"
          onPress={onOpen}
          style={styles.underline}
        >
          {link}
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caption: { marginTop: 8, lineHeight: 20 },
  link: { textDecorationLine: 'underline', fontWeight: '600' },
  underline: { textDecorationLine: 'underline', fontWeight: '600' },
  warn: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    marginTop: 8,
    alignItems: 'flex-start',
  },
  warnText: { flex: 1, lineHeight: 20 },
});
