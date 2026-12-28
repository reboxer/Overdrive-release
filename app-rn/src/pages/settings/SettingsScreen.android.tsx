// Car: Settings (layout-land/fragment_settings.xml): 236dp sub-rail, hairline, section pane.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { keepSection } from '@app/car/lastPage';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSpot } from '@hooks/spots';
import RecordingScreen from '@pages/recording/RecordingScreen';
import SurveillanceScreen from '@pages/surveillance/SurveillanceScreen';
import AppearancePane from './appearance/AppearancePane';
import PendingPane from './PendingPane';
import StorageScreen from '@pages/storage/StorageScreen';
import DaemonsScreen from '@pages/daemons/DaemonsScreen';
import PrivacyPane from './privacy/PrivacyPane';
import SecurityPane from './security/SecurityPane';
import OverlayPane from './overlay/OverlayPane';
import AdbPane from './adb/AdbPane';
import ServiceModeScreen from '@pages/serviceMode/ServiceModeScreen';
import { SECTIONS, type Section, type SectionKey } from './sections';
import { tr } from '@i18n/useT';
import { PageArea } from '@components/layout/pageSize';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { FADE_IN, FADE_OUT, SECTION_MOVE } from '@components/motion/motion';

const SUBRAIL = 236;
const ROW = 52;

function Row({
  section,
  selected,
  onPress,
}: {
  section: Section;
  selected: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  const spot = useSpot(`settings.${section.key}`);
  return (
    <Pressable
      ref={spot}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.08)', borderless: false }}
      style={styles.row}
    >
      <Icon
        name={section.icon}
        size={24}
        color={selected ? t.primary : t.onSurfaceVariant}
      />
      <Text numberOfLines={1} style={[styles.label, { color: t.onSurface }]}>
        {tr(section.label)}
      </Text>
      {section.navigates && (
        <Icon name="chevron_right" size={18} color={t.onSurfaceVariant} />
      )}
    </Pressable>
  );
}

function Pane({
  section,
  onSection,
}: {
  section: Section;
  onSection: (key: SectionKey) => void;
}) {
  const t = useTheme();
  const navigation = useNavigation();
  if (section.key === 'appearance') return <AppearancePane />;
  // Classic shows the web page here, so it keeps the web background.
  if (section.key === 'recording')
    return (
      <View style={[styles.webPane, { backgroundColor: t.web.body }]}>
        <RecordingScreen
          onOpen={route =>
            route === 'storage'
              ? onSection('storage')
              : navigation.navigate(route as never)
          }
        />
      </View>
    );
  if (section.key === 'surveillance')
    return (
      <View style={[styles.webPane, { backgroundColor: t.web.body }]}>
        <SurveillanceScreen
          onOpen={route =>
            route === 'storage'
              ? onSection('storage')
              : navigation.navigate(
                  (route === 'events' ? 'recordings' : route) as never,
                )
          }
        />
      </View>
    );
  if (section.key === 'storage')
    return (
      <View style={[styles.webPane, { backgroundColor: t.web.body }]}>
        <StorageScreen />
      </View>
    );
  if (section.key === 'daemons') return <DaemonsScreen />;
  if (section.key === 'privacy') return <PrivacyPane />;
  if (section.key === 'security') return <SecurityPane />;
  if (section.key === 'overlay') return <OverlayPane />;
  if (section.key === 'adb') return <AdbPane />;
  if (section.key === 'serviceMode')
    return (
      <View style={[styles.webPane, { backgroundColor: t.web.body }]}>
        <ServiceModeScreen />
      </View>
    );
  return <PendingPane title={tr(section.label)} />;
}

/** The car frame passes no header: the rail is the only chrome. */
export default function SettingsScreen(_props: { header?: React.ReactNode }) {
  const t = useTheme();
  const params = useRoute().params as { section?: SectionKey } | undefined;
  const [current, setCurrent] = useState<SectionKey>('appearance');
  useEffect(() => keepSection(current), [current]);
  // Each time another page asks for a section, also for the same one again.
  useEffect(() => {
    if (params?.section) setCurrent(params.section);
  }, [params]);
  const section = SECTIONS.find(s => s.key === current) ?? SECTIONS[0];
  return (
    <View style={[styles.root, { backgroundColor: t.background }]}>
      <View style={styles.subrail}>
        <Text
          accessibilityRole="header"
          style={[styles.overline, { color: t.onSurfaceVariant }]}
        >
          {tr('settings.subrail_overline')}
        </Text>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Animated.View
            style={[
              styles.row,
              styles.mark,
              {
                backgroundColor: t.surfaceContainerHigh,
                transform: [{ translateY: SECTIONS.indexOf(section) * ROW }],
              },
              SECTION_MOVE,
            ]}
          />
          {SECTIONS.map(s => (
            <Row
              key={s.key}
              section={s}
              selected={s.key === current}
              onPress={() => setCurrent(s.key)}
            />
          ))}
        </ScrollView>
      </View>
      <View style={[styles.hairline, { backgroundColor: t.outlineVariant }]} />
      <PageArea beside={SUBRAIL}>
        <LayoutAnimationConfig skipEntering>
          <Animated.View
            key={section.key}
            entering={FADE_IN}
            exiting={FADE_OUT}
            style={StyleSheet.absoluteFill}
          >
            <Pane section={section} onSection={setCurrent} />
          </Animated.View>
        </LayoutAnimationConfig>
      </PageArea>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  webPane: { flex: 1 },
  subrail: {
    width: SUBRAIL,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 14,
  },
  overline: {
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 10,
    fontSize: 12,
    letterSpacing: 0.96,
    ...medium,
  },
  row: {
    height: ROW,
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: 14,
    paddingEnd: 10,
    borderRadius: 12,
    overflow: 'hidden',
  },
  mark: { position: 'absolute', start: 0, end: 0, top: 0 },
  label: { flex: 1, marginStart: 14, fontSize: 15, ...medium },
  hairline: { width: StyleSheet.hairlineWidth },
});
