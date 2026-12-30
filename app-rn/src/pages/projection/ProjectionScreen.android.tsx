// Car: Projection: pick an app and it goes to the driver cluster; then its live mirror, the dock under it and
// the settings panel. A native screen of its own look, not a web page.
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useImmersiveWhile } from '@hooks/immersive';
import { useBackKey } from '@hooks/useBackKey';
import { useInFront } from '@hooks/useInFront';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { SquareButton } from './parts';
import { AppPicker } from './apps/AppTiles';
import { Commands, type MirrorRef } from './ClusterMirrorView';
import { cluster, isLive, useCluster } from './clusterSession';
import Dock from './Dock';

import SettingsPanel from './SettingsPanel';
import Stage from './Stage';
import { useUpright } from '@components/layout/pageSize';
import Overline from '@components/feedback/Overline';

const GAP = 12;
const STAGE_MIN = 160;

function PickerTop({ onSettings }: { onSettings: () => void }) {
  const t = useTheme();
  const { notice } = useCluster();
  const upright = useUpright();
  return (
    <View style={styles.picker}>
      <View style={[styles.hero, { backgroundColor: t.surfaceContainer }]}>
        <View
          style={[
            styles.cluster,
            upright && styles.small,
            { borderColor: t.outlineVariant },
          ]}
        >
          <Overline text={tr('projection.cluster_label')} />
        </View>
        <View style={styles.words}>
          <Text style={[styles.title, { color: t.onSurface }]}>
            {tr('projection.picker_title')}
          </Text>
          <Text style={[m3.bodyMedium, { color: t.onSurfaceVariant }]}>
            {tr('projection.picker_hint')}
          </Text>
        </View>
        <SquareButton
          icon="settings"
          label={tr('projection.settings_title')}
          onPress={onSettings}
        />
      </View>
      {!!notice && (
        <View style={[styles.notice, { backgroundColor: t.errorContainer }]}>
          <Icon name="error" size={24} color={t.onErrorContainer} />
          <Text
            accessibilityLiveRegion="polite"
            style={[m3.bodyMedium, styles.words, { color: t.onErrorContainer }]}
          >
            {notice}
          </Text>
        </View>
      )}
    </View>
  );
}

export default function ProjectionScreen() {
  const s = useCluster();
  const live = isLive(s);
  const front = useInFront();
  const [full, setFull] = useState(false);
  const [settings, setSettings] = useState(false);
  const [view, setView] = useState({ width: 0, height: 0 });
  const [dock, setDock] = useState(0);
  const mirror = useRef<MirrorRef>(null);

  useEffect(() => {
    if (!front) return;
    cluster.open();
    return () => {
      cluster.close();
      // The rest of the app never stays without its rail.
      setFull(false);
    };
  }, [front]);

  // The way out of full screen is in the dock, which goes with the mirror.
  const filling = full && live && front;
  if (full && !live) setFull(false);
  useImmersiveWhile(filling);
  useBackKey(filling, () => setFull(false));

  const goFull = (on: boolean) => {
    if (on) {
      setSettings(false);
      if (cluster.state.adjusting) cluster.toggleAdjust();
    }
    setFull(on);
  };
  const openSettings = () => {
    setFull(false);
    setSettings(true);
  };

  const padX = filling ? GAP : 24;
  const padTop = filling ? GAP : 20;
  // As wide as the page, but the dock stays in view under it.
  const height = Math.max(STAGE_MIN, view.height - padTop - (dock + GAP) - GAP);
  const width = Math.round(
    Math.min(view.width - 2 * padX, (height * s.panel[0]) / s.panel[1]),
  );
  return (
    <View style={styles.page}>
      <View
        onLayout={({ nativeEvent: { layout } }) =>
          setView({ width: layout.width, height: layout.height })
        }
        style={styles.area}
      >
        {live ? (
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: padX,
              paddingTop: padTop,
              paddingBottom: filling ? GAP : 24,
              ...(filling && styles.filled),
            }}
          >
            <View style={styles.live}>
              {width > 0 && (
                <Stage width={width} active={front} mirror={mirror} />
              )}
              <Dock
                full={full}
                onFull={goFull}
                onSettings={openSettings}
                onKey={code =>
                  mirror.current && Commands.key(mirror.current, code)
                }
                onLayout={e => setDock(e.nativeEvent.layout.height)}
              />
            </View>
          </ScrollView>
        ) : (
          <AppPicker
            width={view.width}
            header={<PickerTop onSettings={openSettings} />}
          />
        )}
      </View>
      <SettingsPanel
        open={settings && front}
        onClose={() => setSettings(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  area: { flex: 1 },
  filled: { flexGrow: 1, justifyContent: 'center' },
  live: { alignItems: 'center', gap: GAP },
  picker: { gap: 12 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    padding: 16,
    borderRadius: 12,
  },
  cluster: {
    width: 208,
    height: 78,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },
  small: { width: 160, height: 60 },
  words: { flex: 1, gap: 4 },
  title: { fontSize: 16, lineHeight: 24, ...medium },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 12,
  },
});
