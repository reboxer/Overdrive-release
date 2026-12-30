// Car: the app's navigation rail (activity_main_new.xml) and the page beside it: brand row, sectioned rows, a
// guided-tour row and the collapse row. Expanded 216dp or compact 80dp. It pushes the page aside; on an upright
// screen it slides over the dimmed page instead.
import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  I18nManager,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import type {
  ParamListBase,
  TabNavigationState,
} from '@react-navigation/native';
import { tr } from '@i18n/useT';
import { useLatest } from '@hooks/useLatest';
import { RAIL_OWNER } from '@app/navigation/carRail';
import type { CarRailEntry } from '@app/navigation/types';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import { STILL } from '@components/motion/motion';
import { openMap } from '@platform/nativeScreens';
import { useToastArea } from '@components/toast/toastArea';
import { useImmersive } from '@hooks/immersive';
import { useSpot } from '@hooks/spots';
import { clamp } from '@lib/values';
import RemoteRow from './RemoteRow';
import { railDims as dims } from './railDims';
import { useRailRows, watchRail } from './railRows';
import { useRailSlide } from './useRailSlide';

const SIDE = I18nManager.isRTL ? -1 : 1;
const SCRIM = 0.32;
/** Laid out once at its widest; a slide only moves its edge over it. */
const FULL = dims.expanded + dims.stretchAbove;
const RULE = FULL - 2 * dims.contentInset;

const progressOf = (width: number) => {
  'worklet';
  const p = (width - dims.compact) / (dims.expanded - dims.compact);
  return clamp(p, 0, 1);
};
/** The words show over the last 60% of the way. */
const wordsAt = (width: number) => {
  'worklet';
  return Math.max(0, (progressOf(width) - 0.4) / 0.6);
};

function useLook(width: SharedValue<number>) {
  const words = useAnimatedStyle(() => ({ opacity: wordsAt(width.value) }));
  const sectionWords = useAnimatedStyle(() => ({
    opacity: wordsAt(width.value) * 0.85,
  }));
  const sectionRule = useAnimatedStyle(() => ({
    opacity: 1 - wordsAt(width.value),
  }));
  const plate = useAnimatedStyle(() => ({
    width: width.value - 2 * dims.plateInsetH,
  }));
  const divider = useAnimatedStyle(() => ({
    transform: [
      { scaleX: Math.max(0, (width.value - 2 * dims.contentInset) / RULE) },
    ],
  }));
  const arrow = useAnimatedStyle(() => ({
    transform: [{ rotate: `${180 * progressOf(width.value)}deg` }],
  }));
  const mark = useAnimatedStyle(() => {
    const small = dims.markCompactScale;
    const compactStart = (dims.compact - dims.markWidth * small) / 2;
    const p = progressOf(width.value);
    return {
      transform: [
        { translateX: (compactStart - dims.brandInset) * (1 - p) * SIDE },
        { scale: small + (1 - small) * p },
      ],
    };
  });
  return { words, sectionWords, sectionRule, plate, divider, arrow, mark };
}
type Look = ReturnType<typeof useLook>;

interface RowProps {
  icon: IconName;
  label: string;
  look: Look;
  onPress: () => void;
  selected?: boolean;
  height?: number;
  /** Its icon turns as the rail opens. */
  turns?: boolean;
  /** The guide's name for it, and how wide the guide sees it. */
  spot?: string;
  seen?: number;
}

function Row({
  icon,
  label,
  look,
  selected = false,
  onPress,
  height = dims.rowHeight,
  turns = false,
  spot,
  seen,
}: RowProps) {
  const t = useTheme();
  const ref = useSpot(spot);
  const tint = selected ? t.onPrimaryContainer : t.onSurfaceVariant;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={[styles.row, { minHeight: height }]}
    >
      {({ pressed }) => (
        <>
          {spot && (
            <View
              ref={ref}
              collapsable={false}
              pointerEvents="none"
              style={[styles.seen, { width: seen }]}
            />
          )}
          {(selected || pressed) && (
            <Animated.View
              style={[
                styles.plate,
                {
                  backgroundColor: selected
                    ? t.primaryContainer
                    : t.page.wellStrong,
                },
                look.plate,
              ]}
            />
          )}
          <Animated.View style={turns && look.arrow}>
            <Icon name={icon} size={dims.icon} color={tint} />
          </Animated.View>
          <Animated.Text
            numberOfLines={1}
            style={[styles.label, { color: tint }, look.words]}
          >
            {label}
          </Animated.Text>
        </>
      )}
    </Pressable>
  );
}

function Section({ label, look }: { label: string; look: Look }) {
  const t = useTheme();
  return (
    <View style={styles.section}>
      <Animated.Text
        numberOfLines={1}
        style={[
          styles.sectionLabel,
          { color: t.onSurfaceVariant },
          look.sectionWords,
        ]}
      >
        {label.toUpperCase()}
      </Animated.Text>
      <Animated.View
        style={[
          styles.sectionRule,
          { backgroundColor: t.outlineVariant },
          look.sectionRule,
        ]}
      />
    </View>
  );
}

function Brand({ look }: { look: Look }) {
  const t = useTheme();
  return (
    <View style={styles.brand}>
      <Animated.View style={[styles.mark, look.mark]}>
        <Icon
          name="brand_od"
          width={dims.markWidth}
          height={dims.markHeight}
          color={t.primary}
        />
      </Animated.View>
      <Animated.Text
        style={[styles.wordmark, { color: t.primary }, look.words]}
      >
        OverDrive
      </Animated.Text>
    </View>
  );
}

/** Where a row begins in the list. */
function topOf(rows: CarRailEntry[], route: string): number {
  let y: number = styles.scrollContent.paddingTop;
  for (const entry of rows) {
    if ('section' in entry) y += dims.sectionHeight;
    else if (entry.route === route) return y;
    else y += dims.rowHeight;
  }
  return -1;
}

/** Keeps the current row clear of the list's fading edges. */
function useReveal(rows: CarRailEntry[], current: string) {
  const list = useRef<ScrollView>(null);
  const y = useRef(0);
  const room = useRef(0);
  // Only a side with more behind it fades.
  const [fade, setFade] = useState<{ start: number; end: number }>({
    start: 0,
    end: dims.fade,
  });
  const reveal = (animated: boolean) => {
    const top = topOf(rows, current);
    if (top < 0 || !room.current) return;
    const end = top + dims.rowHeight + dims.fade - room.current;
    if (top - dims.fade < y.current)
      list.current?.scrollTo({ y: Math.max(0, top - dims.fade), animated });
    else if (end > y.current) list.current?.scrollTo({ y: end, animated });
  };
  const latest = useLatest(reveal);
  useEffect(() => latest.current(!STILL), [current, latest]);
  return {
    ref: list,
    scrollEventThrottle: 16,
    fadingEdgeLength: fade,
    onScroll: ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
      y.current = e.contentOffset.y;
      const below = e.contentSize.height - e.layoutMeasurement.height;
      const start = y.current > 1 ? dims.fade : 0;
      const end = y.current < below - 1 ? dims.fade : 0;
      if (start !== fade.start || end !== fade.end) setFade({ start, end });
    },
    onLayout: (e: LayoutChangeEvent) => {
      room.current = e.nativeEvent.layout.height;
      reveal(false);
    },
  };
}

function RailContent({
  width,
  seen,
  current,
  onOpen,
  onTour,
  onRemote,
  onToggle,
}: {
  width: SharedValue<number>;
  seen: number;
  current: string;
  onOpen: (route: string) => void;
  onTour: () => void;
  onRemote: () => void;
  onToggle: () => void;
}) {
  const t = useTheme();
  const look = useLook(width);
  const rows = useRailRows(current);
  return (
    <>
      <Brand look={look} />
      <ScrollView
        {...useReveal(rows, current)}
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        {rows.map(entry =>
          'section' in entry ? (
            <Section
              key={entry.section}
              label={tr(entry.section)}
              look={look}
            />
          ) : (
            <Row
              key={entry.route}
              icon={entry.icon}
              label={tr(entry.label)}
              look={look}
              selected={current === entry.route}
              onPress={() => onOpen(entry.route)}
              spot={`rail.${entry.route}`}
              seen={seen}
            />
          ),
        )}
        <Animated.View
          style={[
            styles.divider,
            { backgroundColor: t.outlineVariant },
            look.divider,
          ]}
        />
        <Row
          icon="help"
          label={tr('onboarding.help_cd')}
          look={look}
          onPress={onTour}
        />
      </ScrollView>
      <View style={styles.footer}>
        <RemoteRow words={look.words} onDetails={onRemote} />
        <Row
          icon="chevron_right"
          label={tr('rail.collapse_label')}
          look={look}
          height={dims.footerRowHeight}
          turns
          onPress={onToggle}
        />
      </View>
    </>
  );
}

export default function RailFrame({
  state,
  navigation,
  onTour,
  children,
}: {
  state: TabNavigationState<ParamListBase>;
  navigation: { navigate: (route: string, params?: object) => void };
  onTour: () => void;
  children: React.ReactNode;
}) {
  const t = useTheme();
  const hidden = useImmersive();
  const screen = useWindowDimensions();
  const upright = screen.height >= screen.width;
  const open = state.routes[state.index].name;
  const current = RAIL_OWNER[open] ?? open;
  const [chosen, setChosen] = useState(true);
  // Settings shows its own sections, so the rail makes room there until someone opens it (updateSettingsRailCollapse).
  const [opened, setOpened] = useState(false);
  const inSettings = current === 'settings';
  if (opened && !inSettings) setOpened(false);
  // An upright screen has no room beside the page: the rail stays compact there and opens over the page it was
  // opened on, until another page, a full-screen one or a turned screen.
  const [overPage, setOverPage] = useState<string | null>(null);
  if (overPage && (overPage !== open || hidden || !upright)) setOverPage(null);
  const over = overPage === open;
  const expanded = upright ? over : chosen && (opened || !inSettings);

  const choose = (wide: boolean) => {
    if (upright) return setOverPage(wide ? open : null);
    setChosen(wide);
    setOpened(wide && inSettings);
  };
  const { width, arrived, drag } = useRailSlide(expanded, choose);
  const beside = !upright && arrived ? dims.expanded : dims.compact;
  const start = hidden ? 0 : beside;
  useEffect(() => useToastArea.setState({ start }), [start]);
  useEffect(watchRail, []);

  useEffect(() => {
    if (!over) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setOverPage(null);
      return true;
    });
    return () => back.remove();
  }, [over]);

  // The page's place is its margin plus these two. When the margin changes, `held` makes up for it in the same
  // frame, so the page never jumps.
  const held: ViewStyle = {
    transform: [{ translateX: upright ? 0 : (dims.expanded - beside) * SIDE }],
  };
  const pushed = useAnimatedStyle(
    () => ({
      transform: [
        { translateX: upright ? 0 : (width.value - dims.expanded) * SIDE },
      ],
    }),
    [upright],
  );
  const scrim = useAnimatedStyle(() => ({
    opacity: SCRIM * progressOf(width.value),
  }));
  const edge = useAnimatedStyle(() => ({
    transform: [{ translateX: (width.value - FULL) * SIDE }],
  }));
  const content = useAnimatedStyle(() => ({
    transform: [{ translateX: (FULL - width.value) * SIDE }],
  }));

  return (
    <View style={styles.frame}>
      <View
        style={[styles.stage, { marginStart: start }, held]}
        importantForAccessibility={over ? 'no-hide-descendants' : 'auto'}
      >
        <Animated.View style={[styles.stage, pushed]}>{children}</Animated.View>
      </View>
      {upright && !hidden && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.scrim, scrim]}
        />
      )}
      {over && (
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={() => setOverPage(null)}
        />
      )}
      <Animated.View
        {...drag}
        style={[
          styles.rail,
          { backgroundColor: t.surfaceContainerLow },
          hidden && styles.gone,
          edge,
        ]}
      >
        <Animated.View style={[styles.stage, content]}>
          <RailContent
            width={width}
            seen={expanded ? dims.expanded : dims.compact}
            current={current}
            onOpen={route => {
              setOverPage(null);
              if (route === 'map') openMap?.();
              else navigation.navigate(route);
            }}
            onTour={() => {
              setOverPage(null);
              onTour();
            }}
            onRemote={() => {
              setOverPage(null);
              navigation.navigate('dashboard', { remote: Date.now() });
            }}
            onToggle={() => choose(!expanded)}
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, overflow: 'hidden' },
  stage: { flex: 1 },
  scrim: { backgroundColor: '#000000' },
  rail: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    width: FULL,
    overflow: 'hidden',
  },
  gone: { display: 'none' },
  brand: {
    height: dims.brandHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: dims.brandInset,
  },
  mark: { transformOrigin: I18nManager.isRTL ? 'right center' : 'left center' },
  wordmark: {
    marginStart: 10,
    fontSize: 17,
    fontWeight: 'bold',
    letterSpacing: -0.17,
    includeFontPadding: false,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: 2, paddingBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: dims.contentInset,
    // Words end where they do in the open rail.
    paddingEnd: dims.contentInset + dims.stretchAbove,
  },
  seen: { position: 'absolute', start: 0, top: 0, bottom: 0 },
  plate: {
    position: 'absolute',
    start: dims.plateInsetH,
    top: dims.plateInsetV,
    bottom: dims.plateInsetV,
    borderRadius: dims.plateRadius,
  },
  label: {
    flex: 1,
    marginStart: dims.labelGap,
    fontSize: 15,
    ...medium,
  },
  section: { height: dims.sectionHeight, justifyContent: 'center' },
  sectionLabel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingStart: dims.contentInset,
    paddingEnd: dims.plateInsetH + dims.stretchAbove,
    paddingBottom: dims.sectionLabelBottom,
    fontSize: 12,
    ...medium,
    letterSpacing: 0.96,
  },
  sectionRule: {
    width: dims.sectionRuleWidth,
    height: 1,
    marginStart: dims.contentInset,
  },
  divider: {
    height: 1,
    width: RULE,
    marginStart: dims.contentInset,
    marginVertical: 8,
    transformOrigin: I18nManager.isRTL ? 'right center' : 'left center',
  },
  footer: { marginBottom: 2 },
});
