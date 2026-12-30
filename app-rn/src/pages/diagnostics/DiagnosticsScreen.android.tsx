// Car: the Diagnostics hub (DiagnosticsFragment): how the car's parts are doing, and the tools to look closer.
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { dashboardApi } from '@api/endpoints/dashboard';
import { performanceApi } from '@api/endpoints/performance';
import { tr } from '@i18n/useT';
import { diagnosticsNative } from '@platform/diagnosticsNative';
import { replayFirstRun } from '@app/car/guide/firstRun';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { useRead } from '@hooks/useRead';
import { showBatteryHealth } from './batteryHealth';
import { openCameraMapping } from './cameraMapping';
import { showDaemonStorage } from './daemonStorage';
import HealthTiles from './HealthTiles';
import { GAP } from './layout';
import ToolCard from './ToolCard';
import { openTrafficMonitor } from './trafficMonitor';
import VehicleSetupCard from './VehicleSetupCard';
import { useUpright } from '@components/layout/pageSize';
import Overline from '@components/feedback/Overline';

const EVERY_MS = 5000;

export default function DiagnosticsScreen() {
  const t = useTheme();
  const upright = useUpright();
  const navigation = useNavigation();
  const { data: health } = useRead(['health'], diagnosticsNative.health, {
    every: EVERY_MS,
  });
  // No answer counts as no data, never as the last number.
  const { data: battery, again: readBattery } = useRead(
    ['batteryHealth'],
    () => performanceApi.batteryHealth().catch(() => null),
    { every: EVERY_MS },
  );
  const { data: status } = useRead(
    ['status', 'volts'],
    () => dashboardApi.status(),
    { every: EVERY_MS },
  );
  // Walks the clips on disk, so only when the page is opened.
  const { data: storage } = useRead(['clipStorage'], diagnosticsNative.storage);

  const go = (route: string) => () => navigation.navigate(route as never);
  const openBattery = () => showBatteryHealth().then(readBattery);
  return (
    <View style={[styles.page, { backgroundColor: t.background }]}>
      <Text
        style={[m3.bodyMedium, styles.subtitle, { color: t.onSurfaceVariant }]}
      >
        {tr('diagnostics.hero_subtitle')}
      </Text>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.end}
      >
        <Overline
          text={tr('diagnostics.health_section')}
          style={styles.first}
        />
        <View style={styles.cards}>
          <HealthTiles
            health={health}
            storage={storage}
            battery={battery}
            volts={status?.battery ?? null}
            onCamera={() => openCameraMapping()}
            onVolts={() =>
              navigation.navigate(
                ...(['performance', { tab: 'batt12v' }] as never),
              )
            }
            onBattery={openBattery}
            onBatteryHold={replayFirstRun}
          />
        </View>
        <Overline
          text={tr('diagnostics.tools_section')}
          style={styles.section}
        />
        <View style={styles.cards}>
          <View style={styles.row}>
            <ToolCard
              icon="traffic_monitor"
              title="diagnostics.section_traffic"
              onPress={openTrafficMonitor}
              spot="diagnostics.traffic"
            />
            <ToolCard
              icon="camera_probe"
              title="diagnostics.section_camera_probe"
              onPress={() => openCameraMapping()}
              spot="diagnostics.camera"
            />
          </View>
          <View style={styles.row}>
            <ToolCard
              icon="console"
              title="diagnostics.section_adb_console"
              onPress={go('adbConsole')}
            />
            <ToolCard
              icon="battery_health"
              title="diagnostics.section_battery"
              onPress={openBattery}
            />
          </View>
          <View style={styles.row}>
            <ToolCard
              icon="diagnostics"
              title="diagnostics.section_module_faults"
              summary="diagnostics.module_faults_summary"
              onPress={go('moduleFaults')}
            />
          </View>
          <View style={upright ? styles.row : styles.cards}>
            <ToolCard
              icon="settings"
              title="rail.settings"
              onPress={go('settings')}
            />
            <ToolCard
              icon="recording_storage"
              title="diagnostics.section_daemon_storage"
              onPress={showDaemonStorage}
            />
          </View>
          <VehicleSetupCard
            cameraService={health ? health.cameraService : undefined}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 20, paddingHorizontal: 24 },
  subtitle: { marginBottom: 20 },
  end: { paddingBottom: 24 },
  first: { marginBottom: 8 },
  section: { marginTop: 20, marginBottom: 8 },
  cards: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
});
