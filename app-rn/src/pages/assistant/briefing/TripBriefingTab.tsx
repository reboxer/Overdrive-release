// Shared: the Trip Briefing tab: directions offered at car start, learned from the trips.
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { useInFront } from '@hooks/useInFront';
import { NAV_APPS } from '@api/endpoints/tripBriefing';
import { sizes } from '@theme/sizes';
import Hero from '@components/layout/Hero';
import LineIcon from '@components/icons/LineIcon';
import SettingRow from '@components/rows/SettingRow';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import AutoGrid from '@components/cards/AutoGrid';
import WCard from '@components/cards/WCard';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import BriefingLearn from './BriefingLearn';
import { PlacesCard, RoutinesCard } from './BriefingLists';
import {
  forgetPatterns,
  hideBriefing,
  retryBriefing,
  saveBriefing,
  showBriefing,
  useBriefing,
} from './briefingStore';
import { appName, bt, navApp } from './briefingText';
import {
  NavigationIcon,
  RouteIcon,
  SlidersHorizontalIcon,
  WifiOffIcon,
} from '@components/icons/lucide';
import { AiButton } from '../parts';

type Stage =
  | 'loading'
  | 'preparing'
  | 'ready'
  | 'error'
  | 'not_ready'
  | 'no_trips'
  | 'trips_off';

function useStage(): Stage {
  return useBriefing(s => {
    if (!s.data) return s.failed ? 'error' : 'loading';
    if (s.data.routines?.length) return 'ready';
    if (s.data.ready === false) return s.gaveUp ? 'not_ready' : 'preparing';
    const none =
      s.tripCount === 0 || (s.tripCount === null && s.tripsOn === false);
    return !none ? 'ready' : s.tripsOn === false ? 'trips_off' : 'no_trips';
  });
}

function Notice({ view }: { view: Exclude<Stage, 'ready'> }) {
  const t = usePageColors();
  const navigation = useNavigation();
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  if (view === 'loading' || view === 'preparing')
    return (
      <WCard>
        <View style={styles.waiting}>
          <Spinner instant />
          <Text style={text}>{bt(view)}</Text>
        </View>
      </WCard>
    );
  const trips = (tab?: string) => () =>
    navigation.navigate(...(['trips', tab && { tab }] as never));
  const [label, press] = {
    error: [bt('retry'), retryBriefing] as const,
    not_ready: [bt('retry'), retryBriefing] as const,
    no_trips: [bt('open_trips'), trips()] as const,
    trips_off: [bt('turn_on_trips'), trips('storage')] as const,
  }[view];
  const error = view === 'error';
  return (
    <WCard>
      <View style={styles.notice}>
        <LineIcon
          icon={error ? WifiOffIcon : RouteIcon}
          size={44}
          strokeWidth={1.6}
          color={error ? t.bad : t.outline}
        />
        <Text
          style={[
            styles.noticeTitle,
            { color: t.onSurface, fontSize: sizes.fs.title },
          ]}
        >
          {bt(`${view}_title`)}
        </Text>
        <Text style={[styles.noticeText, text]}>{bt(`${view}_desc`)}</Text>
        <AiButton label={label} onPress={press} />
      </View>
    </WCard>
  );
}

function SettingsCard({ onVoiceSettings }: { onVoiceSettings: () => void }) {
  const { data, sent, voice } = useBriefing(
    useShallow(s => ({ data: s.data, sent: s.sent, voice: s.voice })),
  );
  const s = { ...data?.settings, ...sent };
  const speaks = s.voice !== false;
  const assistantOff = voice?.enabled === false;
  const mode = voice?.mode;
  const voiceMode = assistantOff
    ? bt('voice_off')
    : mode === 'local' || mode === 'hybrid' || mode === 'genai'
    ? bt('voice_mode', { mode: bt(`mode_${mode}`) })
    : bt('voice_mode_any');
  return (
    <WCard icon={SlidersHorizontalIcon} title={bt('settings_title')}>
      <SwitchRow
        name={bt('voice')}
        desc={[bt('voice_desc'), bt('voice_ai_note'), speaks && voiceMode]}
        value={speaks}
        onChange={on => saveBriefing({ voice: on })}
      >
        {assistantOff && speaks && (
          <View style={styles.rowButton}>
            <AiButton
              secondary
              label={bt('voice_settings')}
              onPress={onVoiceSettings}
            />
          </View>
        )}
      </SwitchRow>
      <SelectRow
        name={bt('app')}
        desc={bt('app_desc')}
        options={NAV_APPS.map(value => ({ value, label: appName(value) }))}
        value={navApp(s.defaultApp) ?? 'overdrive'}
        onChange={defaultApp => saveBriefing({ defaultApp })}
      />
      <SwitchRow
        name={bt('extras')}
        desc={bt('extras_desc')}
        value={s.extras !== false}
        onChange={extras => saveBriefing({ extras })}
      />
      <SwitchRow
        last
        name={bt('online_extras')}
        desc={bt('online_extras_desc')}
        value={s.onlineExtras === true}
        onChange={onlineExtras => saveBriefing({ onlineExtras })}
      />
    </WCard>
  );
}

function ForgetCard() {
  return (
    <WCard>
      <SettingRow
        last
        name={bt('forget_title')}
        desc={bt('forget_desc')}
        control={
          <AiButton
            danger
            secondary
            label={bt('forget')}
            onPress={forgetPatterns}
          />
        }
      />
    </WCard>
  );
}

function BriefingHero() {
  const { loaded, enabled } = useBriefing(
    useShallow(s => ({
      loaded: !!s.data,
      enabled: (s.sent.enabled ?? s.data?.settings.enabled) === true,
    })),
  );
  return (
    <Hero
      flush
      on={enabled}
      icon={NavigationIcon}
      title={bt('title')}
      desc={bt('intro')}
      control={
        <Toggle
          label={bt('title')}
          value={enabled}
          disabled={!loaded}
          onChange={on => saveBriefing({ enabled: on })}
        />
      }
    />
  );
}

export default function TripBriefingTab({
  onVoiceSettings,
}: {
  onVoiceSettings: () => void;
}) {
  const view = useStage();
  const places = useBriefing(s => !!s.data?.unnamed?.length);
  const front = useInFront();
  useEffect(() => {
    if (!front) return;
    showBriefing();
    return hideBriefing;
  }, [front]);
  const ready = view === 'ready';
  return (
    <>
      <BriefingHero />
      {!ready && <Notice view={view} />}
      <AutoGrid min={400} gap={16}>
        {ready && <BriefingLearn />}
        {view !== 'loading' && view !== 'error' && (
          <SettingsCard onVoiceSettings={onVoiceSettings} />
        )}
      </AutoGrid>
      {ready && <RoutinesCard />}
      {ready && places && <PlacesCard />}
      {ready && <ForgetCard />}
    </>
  );
}

const styles = StyleSheet.create({
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 24,
  },
  notice: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  noticeTitle: { marginTop: 8, fontWeight: '600', textAlign: 'center' },
  noticeText: { maxWidth: 420, marginBottom: 12, textAlign: 'center' },
  rowButton: { flexDirection: 'row', marginTop: 12 },
});
