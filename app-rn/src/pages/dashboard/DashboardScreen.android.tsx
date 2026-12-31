// Car: the Dashboard (DashboardFragment, layout-land): the hero across the top, then Quick actions and Remote access
// beside the AI insight, Today's recordings and Recent activity. Data from the car API (useDashboard).
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@theme/colors';
import { tr } from '@i18n/useT';
import { useUpright } from '@components/layout/pageSize';
import { stockPicture } from '@features/carPicture/stockPicture';
import ActivityCard from './ActivityCard';
import AiInsight from './AiInsight';
import HeroCard, { type StatusChip } from './HeroCard';
import { QuickActions, RecordingsCard } from './MetricTiles';
import RemoteCard from './RemoteCard';
import VehicleDialog from './VehicleDialog';
import type { SelectedModel } from '@api/endpoints/dashboard';
import {
  clipsToday,
  pending,
  pictureModelId,
  remote,
  remoteChip,
  services as servicesOf,
  tunnelPlaceholder,
  vehicleLine,
} from '@lib/dashboardModel';
import { useDashboard } from './useDashboard';

/** The picked model, or the platform's default while none is picked, in the owner's colours. */
function paintFor(m: SelectedModel | null) {
  const modelId = pictureModelId(m);
  if (!modelId) return null;
  return {
    modelId,
    color: m?.color?.trim() || null,
    interior: m?.interior?.trim() || null,
  };
}

export default function DashboardScreen() {
  const t = useTheme();
  const upright = useUpright();
  const navigation = useNavigation();
  const { data, refreshVehicle } = useDashboard();
  const [vehicleDialog, setVehicleDialog] = useState(false);
  const go = (route: string) => navigation.navigate(route as never);

  const services = servicesOf(data.daemons);
  const tunnels = remote(data.daemons);
  const recording =
    data.vehicle.kind === 'ready' &&
    (data.vehicle.vehicle.recordingCameras ?? 0) > 0;
  const chips: StatusChip[] = [
    {
      label: remoteChip(tunnels.kind),
      tone: tunnels.kind === 'online' ? 'live' : 'idle',
    },
    {
      label: services
        ? tr('dashboard.dash_status_services', {
            running: services.running,
            total: services.total,
          })
        : pending(),
      tone: services?.tone ?? 'idle',
      action: services?.alert
        ? {
            label: tr('dashboard.dash_status_view'),
            onPress: () => go('daemons'),
          }
        : undefined,
    },
    {
      label: tr(
        recording
          ? 'dashboard.chip_recording_active'
          : 'dashboard.dash_status_recording_idle',
      ),
      tone: recording ? 'live' : 'idle',
    },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.page}
    >
      <HeroCard
        vehicle={data.vehicle}
        vehicleLine={vehicleLine(data.model, data.nominalKwh)}
        art={stockPicture(pictureModelId(data.model))}
        paint={paintFor(data.model)}
        chips={chips}
        onVehiclePress={() => setVehicleDialog(true)}
      />
      <VehicleDialog
        visible={vehicleDialog}
        onClose={() => setVehicleDialog(false)}
        onSaved={refreshVehicle}
      />
      <View style={[styles.columns, upright && styles.stack]}>
        <View style={!upright && styles.column}>
          <QuickActions services={services} go={go} />
          <RemoteCard
            kind={tunnels.kind}
            available={tunnels.available}
            placeholder={tunnelPlaceholder(data.daemons)}
          />
        </View>
        <View style={!upright && styles.column}>
          {data.ai && <AiInsight insight={data.ai} />}
          <RecordingsCard
            clips={
              data.stats === undefined ? undefined : clipsToday(data.stats)
            }
            recording={recording}
            storage={data.storage}
            onPress={() => go('recordings')}
          />
          <ActivityCard rows={data.activity} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24 },
  columns: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  stack: { flexDirection: 'column', alignItems: 'stretch' },
  column: { flex: 1 },
});
