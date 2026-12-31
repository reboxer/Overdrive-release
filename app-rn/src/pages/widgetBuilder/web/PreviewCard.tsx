// Browser: the preview: the car's screen, how it is looked at, and saving or sharing the widget.
import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import Pill from '@components/feedback/Pill';
import { isSaved, openPanel, save, setLook } from './actions';
import { useBuilder, useWidget } from './builderStore';
import { Seg } from './fields';
import IconAction from './IconAction';
import { useMine } from './mine';
import { isDriving, isStale } from './readings';
import { shareOpen } from './sharing';
import Stage from './stage/Stage';
import { say } from './text';
import {
  DownloadIcon,
  MonitorIcon,
  UploadIcon,
} from '@components/icons/lucide';

const StagePill = (pill: { text: string; dot?: string }) => (
  <Pill {...pill} style={styles.pill} textStyle={styles.pillText} />
);

function SavedState() {
  const t = usePageColors();
  const list = useMine(s => s.list);
  const state = useBuilder(s =>
    s.saving
      ? 'status_saving'
      : !s.docId
      ? 'status_new'
      : !isSaved(s)
      ? 'status_unsaved'
      : list.some(w => w.id === s.docId && w.shown)
      ? 'status_saved_shown'
      : 'status_saved',
  );
  const [ink, back] =
    state === 'status_saving'
      ? [t.onSurfaceVariant, t.wellStrong]
      : state.startsWith('status_saved')
      ? [t.online, t.successSoft]
      : [t.warning, t.warningSoft];
  return (
    <View role="status">
      <Pill
        text={say(state).toUpperCase()}
        ink={ink}
        back={back}
        style={styles.pill}
        textStyle={styles.state}
      />
    </View>
  );
}

/** What drawing it costs. */
function Meter() {
  const t = usePageColors();
  const w = useWidget();
  const { rate, live, stale, still, driving } = useBuilder(
    useShallow(s => ({
      rate: s.rate,
      live: s.live,
      stale: isStale(s),
      still: s.reduceMotion,
      driving: isDriving(s),
    })),
  );
  const looping = w.loopRunning();
  const doing = w.springsMoving
    ? say('meter_gliding')
    : looping
    ? say('meter_loop')
    : w.hasActiveLoop()
    ? say('meter_paused', {
        why: say(stale ? 'why_stale' : still ? 'why_motion' : 'why_driving'),
      })
    : say('meter_idle');
  return (
    <View aria-hidden style={styles.row}>
      <StagePill
        dot={w.springsMoving || looping ? t.online : t.outline}
        text={`${say('meter_rate', { n: rate })} · ${doing}`}
      />
      <StagePill
        dot={driving ? t.warning : t.outline}
        text={say(driving ? 'pill_driving' : 'pill_parked')}
      />
      <StagePill dot={t.online} text={say(live ? 'pill_live' : 'pill_data')} />
    </View>
  );
}

function Look() {
  const look = useBuilder(s => s.look);
  return (
    <Seg
      label={say('theme_aria')}
      options={[
        ['night', say('theme_night')],
        ['day', say('theme_day')],
      ]}
      value={look}
      onChange={setLook}
    />
  );
}

export default function PreviewCard() {
  const { narrow, saving, zoom, panel } = useBuilder(
    useShallow(s => ({
      narrow: s.narrow,
      saving: s.saving,
      zoom: s.zoom,
      panel: s.panel,
    })),
  );
  const wide = useWindowDimensions().width >= 600;
  const buttons = (
    <View style={styles.row}>
      <IconAction
        size={40}
        icon={UploadIcon}
        label={say('share_title')}
        disabled={saving}
        onPress={shareOpen}
      />
      <WButton
        secondary
        height={40}
        icon={DownloadIcon}
        label={say(narrow ? 'save_short' : 'save')}
        disabled={saving}
        onPress={save}
      />
    </View>
  );
  if (narrow)
    return (
      <WCard>
        <View style={styles.stack}>
          <View style={[styles.row, styles.apart]}>
            <Look />
            {wide && <SavedState />}
            {buttons}
          </View>
          {/* On its own line, so the card stays as tall as it changes. */}
          {!wide && <SavedState />}
          <View style={styles.wide}>
            <Stage />
          </View>
          <View role="group" aria-label={say('sections_aria')}>
            <Seg
              stretch
              options={[
                ['layers', say('tab_layers')],
                ['edit', say('tab_edit')],
                ['data', say('tab_data')],
              ]}
              value={panel}
              onChange={openPanel}
            />
          </View>
        </View>
      </WCard>
    );
  return (
    <WCard
      icon={MonitorIcon}
      fold="never"
      title={say('preview_title')}
      headerEnd={buttons}
    >
      <View style={styles.stack}>
        <View style={styles.row}>
          <Look />
          <Seg
            label={say('zoom_aria')}
            options={[
              [1, '1×'],
              [1.32, '1.3×'],
            ]}
            value={zoom}
            onChange={z => useBuilder.setState({ zoom: z })}
          />
          <SavedState />
        </View>
        <Meter />
        <Stage />
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  apart: { justifyContent: 'space-between' },
  pill: {
    alignSelf: 'flex-start',
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  pillText: { fontWeight: '400' },
  state: { fontWeight: '700', letterSpacing: 0.5 },
  // To the card's edges.
  wide: { marginHorizontal: -20 },
});
