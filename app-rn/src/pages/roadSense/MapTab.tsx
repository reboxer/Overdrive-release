// Shared: RoadSense → Map: opening the map, its routing key and the driver-cluster projection.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTimer } from '@hooks/useTimer';
import { put, readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { carrierApi, type Carrier } from '@api/endpoints/carrier';
import { navMapApi } from '@api/endpoints/navMap';
import { tr } from '@i18n/useT';
import { openMap } from '@platform/nativeScreens';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import FormField from '@components/forms/FormField';
import SettingHint from '@components/rows/SettingHint';
import SettingRow from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import GoogleCard from './GoogleCard';
import { Buttons, layoutOptions } from './parts';
import {
  change,
  inTurn,
  say,
  setClusterLayout,
  toastFailed,
  toastSaved,
  useRoadSense,
} from './roadSenseStore';
import { MapIcon, MonitorIcon, RouteIcon } from '@components/icons/lucide';

const ROUTING = ['routingKey'];
const CARRIER = ['clusterCarrier'];
const CLUSTER = ['clusterProjection'];

function RoutingCard() {
  const t = usePageColors();
  const { data, failed } = useRead(ROUTING, navMapApi.routing);
  const hasKey = !failed && !!data?.success && !!data.hasKey;
  // What is being typed stays.
  const [typed, setEndpoint] = useState<string>();
  const endpoint = typed ?? data?.endpoint ?? '';
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (
    write: () => Promise<{ success: boolean }>,
    done: () => void,
  ) => {
    setBusy(true);
    const reply = await inTurn(write);
    if (reply?.success) {
      setKey('');
      done();
      await readAgain(ROUTING);
      setEndpoint(undefined);
    } else toastFailed();
    setBusy(false);
  };
  const save = () => {
    if (!key.trim()) return showToast(say('routing_key_required'), 'error');
    run(() => navMapApi.saveRouting(endpoint.trim(), key.trim()), toastSaved);
  };
  const clear = () =>
    run(navMapApi.clearRouting, () =>
      showToast(say('routing_cleared'), 'success'),
    );
  return (
    <WCard
      icon={RouteIcon}
      title={say('routing_title')}
      headerEnd={
        <StatusBadge
          state={hasKey ? 'active' : 'inactive'}
          text={say(hasKey ? 'routing_status_set' : 'routing_status_unset')}
        />
      }
    >
      <SettingHint text={say('routing_help')} />
      <View style={[styles.guide, { backgroundColor: t.well }]}>
        <View style={styles.guideHead}>
          <Text
            style={[
              styles.guideTitle,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {say('routing_guide_title')}
          </Text>
          <WButton
            label={say('routing_get_key')}
            onPress={() => openUrl('https://client.stadiamaps.com/signup/')}
          />
        </View>
        {[1, 2, 3, 4].map(n => (
          <Text
            key={n}
            style={[
              styles.step,
              {
                color: t.onSurfaceVariant,
                fontSize: sizes.fs.label,
                lineHeight: sizes.fs.label * 1.6,
              },
            ]}
          >
            {n}. {say(`routing_step${n}`)}
          </Text>
        ))}
      </View>
      <FormField
        label={say('routing_endpoint')}
        hint={say('routing_endpoint_desc')}
        value={endpoint}
        onChangeText={setEndpoint}
        keyboardType="url"
        placeholder="https://api.stadiamaps.com/route/v1"
      />
      <FormField
        secret
        label={say('routing_key')}
        hint={say('routing_key_desc')}
        value={key}
        onChangeText={setKey}
        placeholder={say(hasKey ? 'routing_key_set_ph' : 'routing_key_ph')}
      />
      <Buttons>
        <WButton
          secondary
          label={say('routing_clear')}
          disabled={busy}
          onPress={clear}
        />
        <WButton label={say('routing_save')} disabled={busy} onPress={save} />
      </Buttons>
    </WCard>
  );
}

/** What the full cluster is doing, in words. */
function barsText(c: Carrier) {
  const on = c.config?.removeOemBars !== false;
  if (c.busy) return 'working';
  if (!on && !c.restartRecommended) return 'off';
  if (on && c.state === 'notInstalled' && c.reason === 'foreign_carrier')
    return 'foreign';
  if (c.restartRecommended && c.state !== 'pendingRestart') return 'restored';
  if (c.state === 'error' && c.reason === 'no_cluster_link') return 'no_link';
  return (
    {
      pendingRestart: 'restart',
      active: 'active',
      error: 'error',
      notInstalled: 'not_installed',
      unknown: 'checking',
      unavailable: 'checking',
    }[c.state ?? 'unknown'] ?? 'checking'
  );
}

/** Rows of the full cluster; nothing on cars and builds without it. */
function FullClusterRows() {
  const { data: c } = useRead(CARRIER, async () => {
    const r = await carrierApi.carrier();
    if (!r?.carrier) throw new Error('no answer');
    return r.carrier;
  });
  const [busy, setBusy] = useState(false);
  const again = useTimer();
  if (!c || c.state === 'unavailable') return null;
  const run = async (write: () => ReturnType<typeof carrierApi.setCarrier>) => {
    setBusy(true);
    const reply = await write().catch(() => null);
    setBusy(false);
    if (reply?.success && reply.carrier) {
      await put(CARRIER, reply.carrier);
      toastSaved();
    } else toastFailed();
    // It works on for a moment.
    again.start(() => readAgain(CARRIER), 3000);
  };
  const restore = async () => {
    const sure = await confirmDialog({
      title: say('map_cluster_bars_restore'),
      body: say('map_cluster_bars_restore_confirm'),
      confirmLabel: say('map_cluster_bars_restore'),
      cancelLabel: tr('common.cancel'),
    });
    if (sure) run(carrierApi.restoreCarrier);
  };
  const bars = c.config?.removeOemBars !== false;
  const locked = busy || !!c.busy;
  const canRestore =
    c.state === 'active' || c.state === 'pendingRestart' || c.state === 'error';
  return (
    <>
      <SwitchRow
        name={say('map_cluster_bars')}
        desc={say(`map_cluster_bars_${barsText(c)}`)}
        value={bars}
        disabled={locked}
        onChange={removeOemBars =>
          run(() => carrierApi.setCarrier({ removeOemBars }))
        }
      />
      <SwitchRow
        name={say('map_cluster_icons')}
        desc={say('map_cluster_icons_desc')}
        value={c.config?.hideVehicleIcons !== false}
        disabled={locked || !bars}
        onChange={hideVehicleIcons =>
          run(() => carrierApi.setCarrier({ hideVehicleIcons }))
        }
      />
      {(canRestore || c.restartRecommended) && (
        <SettingRow
          desc={say('map_cluster_bars_restart_hint')}
          control={
            canRestore ? (
              <WButton
                secondary
                label={say('map_cluster_bars_restore')}
                disabled={locked}
                onPress={restore}
              />
            ) : undefined
          }
        />
      )}
    </>
  );
}

function ClusterCard() {
  const c = useRoadSense(s => s.config);
  const { data, failed } = useRead(CLUSTER, async () => {
    const r = await navMapApi.cluster();
    return !!r.projecting;
  });
  const projecting = !failed && !!data;
  const [busy, setBusy] = useState(false);
  const project = async (on: boolean) => {
    setBusy(true);
    await put(CLUSTER, on);
    const reply = await (on
      ? navMapApi.startCluster()
      : navMapApi.stopCluster()
    ).catch(() => null);
    setBusy(false);
    if (reply?.success) {
      await put(CLUSTER, !!reply.projecting);
      toastSaved();
    } else {
      await put(CLUSTER, !on);
      toastFailed();
    }
  };
  const setAuto = async (autoProject: boolean) => {
    // The cluster shows one thing: Projection's own start-up cast has to go first.
    if (autoProject && c.projectionAuto) {
      const sure = await confirmDialog({
        title: say('map_cluster_auto_conflict_title'),
        body: say('map_cluster_auto_conflict_body'),
        confirmLabel: say('map_cluster_auto_conflict_confirm'),
        cancelLabel: tr('common.cancel'),
      });
      if (!sure) return;
      const freed = await change(
        'projection',
        { projectionAuto: false },
        { autoStartOnAcc: false },
        true,
      );
      if (!freed) return toastFailed();
    }
    change('navMap', { autoProject }, { autoProjectCluster: autoProject });
  };
  return (
    <WCard
      icon={MonitorIcon}
      title={say('map_cluster_title')}
      headerEnd={
        <StatusBadge
          state={projecting ? 'active' : 'inactive'}
          text={say(projecting ? 'map_cluster_projecting' : 'map_cluster_off')}
        />
      }
    >
      <SwitchRow
        name={say('map_cluster_project')}
        desc={say('map_cluster_project_desc')}
        value={projecting}
        disabled={busy}
        onChange={project}
      />
      <SwitchRow
        name={say('map_cluster_auto')}
        desc={say('map_cluster_auto_desc')}
        value={c.autoProject}
        onChange={setAuto}
      />
      <SwitchRow
        name={say('map_cluster_speed')}
        desc={say('map_cluster_speed_desc')}
        value={c.clusterSpeed}
        onChange={clusterSpeed =>
          change(
            'surveillance',
            { clusterSpeed },
            { clusterSpeedEnabled: clusterSpeed },
          )
        }
      />
      <SwitchRow
        name={say('map_cluster_adas_hide')}
        desc={say('map_cluster_adas_hide_desc')}
        value={c.clusterAdasHide}
        onChange={clusterAdasHide =>
          change(
            'surveillance',
            { clusterAdasHide },
            { clusterAdasHideEnabled: clusterAdasHide },
          )
        }
      />
      <FullClusterRows />
      <SelectRow
        last
        name={say('map_cluster_layout')}
        desc={say('map_cluster_layout_desc')}
        options={layoutOptions()}
        value={c.display.clusterLayout}
        onChange={setClusterLayout}
      />
    </WCard>
  );
}

export default function MapTab() {
  return (
    <>
      {openMap && (
        <WCard icon={MapIcon} title={say('map_title')}>
          <SettingRow
            last
            name={say('map_open')}
            desc={say('map_open_desc')}
            control={<WButton label={say('map_open_btn')} onPress={openMap} />}
          />
        </WCard>
      )}
      <RoutingCard />
      <GoogleCard />
      <ClusterCard />
    </>
  );
}

const styles = StyleSheet.create({
  guide: { padding: 16, borderRadius: 14, marginTop: 4 },
  guideHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 8,
  },
  guideTitle: { fontWeight: '600', flexShrink: 1 },
  step: { marginTop: 2 },
});
