// Car: settings every projected app shares, in a panel that slides in over the page.
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useBackKey } from '@hooks/useBackKey';
import { useFade } from '@hooks/useFade';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { usePageWidth, useUpright } from '@components/layout/pageSize';
import Icon from '@components/icons/Icon';
import Card from '@components/cards/Card';
import M3Slider from '@components/forms/M3Slider';
import SegmentedButtons from '@components/buttons/SegmentedButtons';
import { openAppTools } from './apps/appTools';
import {
  canResize,
  cluster,
  isDiLink5,
  isHosted,
  SLIDERS,
  useCluster,
  type ClusterState,
  type SliderKey,
} from './clusterSession';
import { openLayouts } from './layouts/layouts';
import { openMapArea } from './mapArea';
import { Btn, OpenRow, SwitchLine, Words, SquareButton } from './parts';
import { ms } from '@components/motion/motion';

const WIDTH = 440;
const SLIDE_MS = 200;
const FACTORY_MINI = 'factory_mini';

const say = (name: string) => tr(`projection.${name}`);
const choices = (prefix: string, keys: string[]) =>
  keys.map(key => ({ key, label: say(`${prefix}_${key}`) }));

function Line() {
  const t = useTheme();
  return <View style={[styles.line, { backgroundColor: t.outlineVariant }]} />;
}

function Hdmi() {
  const { hdmi, casting, layoutBusy, castInFlight } = useCluster();
  if (!hdmi.supported) return null;
  const name = hdmi.experiment ? 'di5_hdmi_experiment' : 'sealion7_hdmi';
  return (
    <Card style={styles.card}>
      <SwitchLine
        title={say(`${name}_title`)}
        desc={say(`${name}_description`)}
        value={hdmi.enabled}
        onChange={on => cluster.setHdmi(on)}
        disabled={casting || layoutBusy || castInFlight || hdmi.saving}
      />
    </Card>
  );
}

function Common() {
  const s = useCluster();
  return (
    <>
      <Card style={styles.card}>
        <Words title={say('window_title')} desc={say('window_settings_desc')} />
        <SwitchLine
          title={say('lock_aspect')}
          value={s.aspectLocked}
          onChange={on => cluster.setAspectLocked(on)}
          disabled={!canResize(s)}
        />
      </Card>
      <Card style={styles.card}>
        <Words title={say('scale_title')} desc={say('scale_desc')} />
        <SegmentedButtons
          options={choices('scale', ['fit', 'fill', 'zoom'])}
          value={['fit', 'fill', 'zoom'][s.scaleMode]}
          onChange={key =>
            cluster.setScale(['fit', 'fill', 'zoom'].indexOf(key))
          }
        />
        <Line />
        <SwitchLine
          title={say('autostart_title')}
          desc={say('autostart_desc')}
          value={s.autoStart}
          onChange={on => cluster.setAutoStart(on)}
        />
        <Line />
        <SwitchLine
          title={say('speed_overlay_title')}
          desc={say('speed_overlay_desc')}
          value={s.speed}
          onChange={on => cluster.setOverlay('speed', on)}
        />
        <Line />
        <SwitchLine
          title={say('adas_hide_title')}
          desc={say('adas_hide_desc')}
          value={s.adas}
          onChange={on => cluster.setOverlay('adas', on)}
        />
      </Card>
    </>
  );
}

function transportLine(s: ClusterState): string {
  if (!s.transport) return '';
  if (!isHosted(s))
    return tr('projection.transport_active', {
      transport: s.transport,
      source: s.transportSource,
    });
  if (s.hdmi.enabled)
    return say(`sealion7_hdmi_${s.casting ? 'active' : 'idle'}`);
  return tr(
    s.casting
      ? 'projection.aaos_map_cast_active'
      : 'projection.aaos_map_cast_idle',
  );
}

function PercentSlider({ id, disabled }: { id: SliderKey; disabled: boolean }) {
  const t = useTheme();
  const saved = useCluster().sliders[id];
  const [drag, setDrag] = useState<number | null>(null);
  const [, label, min, max] = SLIDERS.find(s => s[0] === id)!;
  const value = drag ?? saved;
  return (
    <View>
      <Text style={[m3.bodyMedium, { color: t.onSurface }]}>
        {tr('projection.scale_value', { label: tr(label), value })}
      </Text>
      <M3Slider
        label={tr(label)}
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={setDrag}
        onRelease={v => {
          setDrag(null);
          cluster.setSlider(id, v);
        }}
      />
    </View>
  );
}

function DiLink5() {
  const t = useTheme();
  const s = useCluster();
  const mini = s.path === FACTORY_MINI;
  return (
    <>
      <Line />
      <Words
        title={say('path_title')}
        desc={say(mini ? 'path_factory_mini_hint' : 'path_desc')}
      />
      <SegmentedButtons
        options={choices('path', ['auto', 'hosted', 'direct', FACTORY_MINI])}
        value={s.path}
        onChange={path => cluster.setPath(path)}
      />
      {!mini && (
        <SegmentedButtons
          options={choices('target', ['standard', 'full'])}
          value={s.target}
          onChange={target => cluster.setTarget(target)}
        />
      )}
      {!mini && (
        <>
          <Words title={say('hosted_geometry_title')} />
          {SLIDERS.map(([id]) => (
            <PercentSlider
              key={id}
              id={id}
              disabled={
                id === 'di5DirectScalePercent'
                  ? s.path === 'hosted'
                  : s.path === 'direct'
              }
            />
          ))}
        </>
      )}
      <Text style={[styles.note, { color: t.onSurfaceVariant }]}>
        {tr('projection.path_active', {
          path: s.pathActive,
          panel: s.displays[0],
          content: s.displays[1],
        })}
      </Text>
    </>
  );
}

function Advanced() {
  const t = useTheme();
  const s = useCluster();
  const [open, setOpen] = useState(false);
  const turn = useFade(open, SLIDE_MS);
  const rotate = turn.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const hosted = isHosted(s);
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        android_ripple={t.ripple}
        onPress={() => setOpen(!open)}
        style={styles.header}
      >
        <Words title={say('advanced_title')} desc={say('advanced_desc')} />
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Icon name="expand" size={24} color={t.onSurfaceVariant} />
        </Animated.View>
      </Pressable>
      {open && (
        <>
          {!hosted && (
            <>
              <Line />
              <Words
                title={say('transport_title')}
                desc={say('transport_desc')}
              />
              <SegmentedButtons
                options={choices('transport', ['auto', 'legacy', 'dilink5'])}
                value={s.transportConfigured}
                onChange={key => cluster.setTransport(key)}
              />
            </>
          )}
          {isDiLink5(s) && <DiLink5 />}
          <Text style={[styles.note, { color: t.onSurfaceVariant }]}>
            {transportLine(s)}
          </Text>
          {hosted && s.mapArea?.available && !s.hdmi.enabled && (
            <Btn
              label={tr('projection.aaos_map_area_button')}
              onPress={() => openMapArea()}
            />
          )}
        </>
      )}
    </Card>
  );
}

function Tools({ onClose }: { onClose: () => void }) {
  const s = useCluster();
  const pkg = (s.casting && s.castPackage) || s.selected;
  return (
    <>
      <Card>
        <OpenRow
          icon="settings"
          title={say('tools_dialog_title')}
          desc={say('tools_description')}
          onPress={() => {
            onClose();
            openAppTools(pkg);
          }}
        />
      </Card>
      <Card>
        <OpenRow
          icon="dashboard"
          title={tr('projection.cluster_layouts_title')}
          desc={say('layouts_desc')}
          onPress={() => {
            onClose();
            openLayouts();
          }}
        />
      </Card>
    </>
  );
}

export default function SettingsPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTheme();
  const hosted = isHosted(useCluster());
  const page = usePageWidth();
  const width = useUpright() ? page : WIDTH;
  const [slide] = useState(() => new Animated.Value(0));
  /** Drawn while open and until it has slid away. */
  const [drawn, setDrawn] = useState(open);
  useEffect(() => {
    if (open) setDrawn(true);
    Animated.timing(slide, {
      toValue: open ? 1 : 0,
      duration: ms(SLIDE_MS),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !open) setDrawn(false);
    });
  }, [open, slide]);
  useBackKey(open, onClose);
  if (!drawn && !open) return null;
  const translateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [width, 0],
  });
  return (
    <View
      pointerEvents={open ? 'auto' : 'none'}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View style={[styles.scrim, { opacity: slide }]}>
        <Pressable
          accessibilityLabel={tr('common.dialog_close')}
          onPress={onClose}
          style={styles.fill}
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.panel,
          {
            width,
            backgroundColor: t.surfaceContainerHigh,
            transform: [{ translateX }],
          },
        ]}
      >
        <View style={styles.top}>
          <Text
            accessibilityRole="header"
            style={[m3.titleLarge, styles.fill, { color: t.onSurface }]}
          >
            {say('settings_title')}
          </Text>
          <SquareButton
            icon="clear"
            label={tr('common.dialog_close')}
            onPress={onClose}
          />
        </View>
        <ScrollView contentContainerStyle={styles.cards}>
          <Hdmi />
          {!hosted && <Common />}
          <Tools onClose={onClose} />
          <Advanced />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    end: 0,
    elevation: 8,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: 24,
    paddingTop: 16,
    paddingEnd: 12,
    paddingBottom: 8,
  },
  cards: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  card: { padding: 16, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { height: 1, marginVertical: 4 },
  note: { fontSize: 13, lineHeight: 17 },
});
