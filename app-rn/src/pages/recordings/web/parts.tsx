// Browser: the Events page's small controls.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Group } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import PillTabs from '@components/buttons/PillTabs';
import { CheckIcon, XIcon } from '@components/icons/lucide';
import type { ListGroup } from '../useListGroup';

/** A choice (.filter-chip): tinted with a check once picked. */
export function Chip({
  label,
  icon,
  on = false,
  tone,
  closes = false,
  hint,
  onPress,
}: {
  label: string;
  icon?: LineArt;
  on?: boolean;
  /** Its own colours once picked: background, text. */
  tone?: [string, string];
  /** A cross instead: a tap takes it off. */
  closes?: boolean;
  hint?: string;
  onPress: () => void;
}) {
  const t = usePageColors();
  const [bg, fg] = on
    ? tone ?? [t.secondaryContainer, t.onSecondaryContainer]
    : [t.well, t.onSurfaceVariant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ? `${hint}: ${label}` : label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: bg },
        on && tone && { borderWidth: 1, borderColor: fg },
      ]}
    >
      {on && !closes ? (
        <LineIcon icon={CheckIcon} size={16} color={fg} strokeWidth={2.5} />
      ) : (
        icon && <LineIcon icon={icon} size={16} color={fg} />
      )}
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
      {closes && <LineIcon icon={XIcon} size={14} color={fg} />}
    </Pressable>
  );
}

/** A toolbar button: an icon, with a label and a count when it has them. */
export function ToolButton({
  icon,
  iconColor,
  label,
  hint,
  on = false,
  count,
  expanded,
  onPress,
}: {
  icon?: LineArt;
  iconColor?: string;
  label?: string;
  hint: string;
  on?: boolean;
  count?: number;
  expanded?: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const color = on ? t.onSecondaryContainer : t.onSurface;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      accessibilityState={{ selected: on, expanded }}
      onPress={onPress}
      style={[
        styles.tool,
        { backgroundColor: on ? t.secondaryContainer : t.well },
        !label && styles.toolIcon,
      ]}
    >
      {icon && (
        <LineIcon
          icon={icon}
          size={18}
          color={on ? color : iconColor ?? color}
        />
      )}
      {label && <Text style={[styles.toolText, { color }]}>{label}</Text>}
      {!!count && (
        <View style={[styles.badge, { backgroundColor: t.primary }]}>
          <Text style={[styles.badgeText, { color: t.onPrimary }]}>
            {count}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export type RecordingsView = 'list' | 'timeline';

/** Videos | Events | Timeline once the car has windshield clips, else List | Timeline. */
export function ViewSwitch({
  view,
  group,
  onView,
}: {
  view: RecordingsView;
  group: ListGroup;
  onView: (view: RecordingsView) => void;
}) {
  const { hasDashcam, saved, ready } = group;
  const timeline = view === 'timeline';
  // Back from the timeline to the saved list needs nothing written.
  const waits = (g: Group) => !ready && !(timeline && saved === g);
  return (
    <PillTabs<Group | 'timeline'>
      plain
      label={tr('events.view_group_aria')}
      options={[
        ...(hasDashcam
          ? [
              {
                value: 'video' as const,
                label: tr('events.view_videos'),
                disabled: waits('video'),
              },
              {
                value: 'event' as const,
                label: tr('events.view_events'),
                title: `${tr('events.view_events')}: ${tr(
                  'events.view_events_desc',
                )}`,
                disabled: waits('event'),
              },
            ]
          : [{ value: 'video' as const, label: tr('tlview.tabList') }]),
        { value: 'timeline', label: tr('tlview.tabTimeline') },
      ]}
      value={timeline ? 'timeline' : group.asked}
      onChange={to => {
        onView(to === 'timeline' ? to : 'list');
        if (to !== 'timeline' && hasDashcam) group.choose(to);
      }}
      height={38}
      padH={hasDashcam ? 13 : 16}
      font={13}
    />
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 14,
  },
  chipText: { fontSize: 13, fontWeight: '500' },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
  },
  toolIcon: { width: 44, paddingHorizontal: 0 },
  toolText: { fontSize: 13, fontWeight: '600' },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
