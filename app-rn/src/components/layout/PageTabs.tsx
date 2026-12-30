// Shared: the in-flow section tabs (app-tabs.js .bottom-tabs.is-inflow) with the Apply slot at the end.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import Svg, { Polyline } from 'react-native-svg';
import { sizes } from '@theme/sizes';
import { useCompact, useNarrow, usePagePad } from './layout';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import Animated from 'react-native-reanimated';
import {
  MovingPressable,
  PICK_FACE,
  PICK_TEXT,
} from '@components/motion/motion';

interface PageTab<Id extends string> {
  id: Id;
  label: string;
}

export interface PageTabsProps<Id extends string> {
  tabs: PageTab<Id>[];
  active: Id;
  onChange: (id: Id) => void;
  /** The Apply button; left out on tabs with nothing to apply. */
  apply?: { enabled: boolean; saving: boolean; onPress: () => void };
}

function Track({
  scrolls,
  children,
}: {
  scrolls: boolean;
  children: React.ReactNode;
}) {
  if (!scrolls)
    return (
      <View accessibilityRole="tablist" style={styles.track}>
        {children}
      </View>
    );
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollTrack}
    >
      {children}
    </ScrollView>
  );
}

export default function PageTabs<Id extends string>({
  tabs,
  active,
  onChange,
  apply,
}: PageTabsProps<Id>) {
  const padH = usePagePad();
  const compact = useCompact();
  const t = usePageColors();
  const s = sizes.tabs;
  const iconOnly = useNarrow();
  // More tabs than a phone fits: the row scrolls instead of cutting the labels.
  const scrolls = iconOnly && tabs.length > 3;
  return (
    <View
      style={[
        styles.bar,
        {
          height: s.height,
          marginTop: compact ? 12 : s.marginTop,
          marginHorizontal: padH,
          borderRadius: s.height / 2,
          backgroundColor: t.tabsBg,
          borderColor: t.tabsRing,
          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.12)',
        },
      ]}
    >
      <Track scrolls={scrolls}>
        {tabs.map(tab => {
          const on = tab.id === active;
          return (
            <MovingPressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(tab.id)}
              style={[
                styles.tab,
                scrolls ? styles.tabFit : styles.tabEven,
                {
                  height: s.tabHeight,
                  borderRadius: s.tabHeight / 2,
                  // Tabs of equal width centre their label: more padding would only cut it.
                  paddingHorizontal: scrolls ? s.padH : 8,
                },
                { backgroundColor: on ? t.secondaryContainer : 'transparent' },
                PICK_FACE,
              ]}
            >
              <Animated.Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    fontSize: s.font,
                    color: on ? t.onSecondaryContainer : t.onSurfaceVariant,
                  },
                  PICK_TEXT,
                ]}
              >
                {tab.label}
              </Animated.Text>
            </MovingPressable>
          );
        })}
      </Track>
      {apply && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('common.apply_changes')}
          accessibilityState={{ disabled: !apply.enabled || apply.saving }}
          disabled={!apply.enabled || apply.saving}
          onPress={apply.onPress}
          // Faded as one, or the dark words nearly vanish on it.
          needsOffscreenAlphaCompositing
          style={[
            styles.apply,
            {
              height: s.tabHeight,
              borderRadius: s.tabHeight / 2,
              paddingHorizontal: iconOnly ? 0 : 18,
              width: iconOnly ? s.tabHeight : undefined,
              backgroundColor: t.primary,
            },
            (!apply.enabled || apply.saving) && styles.applyOff,
          ]}
        >
          {apply.saving ? (
            <Spinner instant size="small" color={t.onPrimary} />
          ) : (
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Polyline
                points="20 6 9 17 4 12"
                fill="none"
                stroke={t.onPrimary}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          )}
          {!iconOnly && (
            <Text
              numberOfLines={1}
              style={[
                styles.applyText,
                { color: t.onPrimary, fontSize: s.font },
              ]}
            >
              {apply.saving ? tr('common.saving') : tr('common.apply_changes')}
            </Text>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderWidth: 1,
  },
  track: { flex: 1, flexDirection: 'row', gap: 4, minWidth: 0 },
  scrollTrack: { gap: 4, flexGrow: 1 },
  tabFit: { flexGrow: 1 },
  tabEven: { flex: 1 },
  tab: { alignItems: 'center', justifyContent: 'center', minWidth: 0 },
  label: { fontWeight: '600' },
  apply: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginStart: 4,
    gap: 8,
  },
  applyOff: { opacity: 0.55 },
  applyText: { fontWeight: '600' },
});
