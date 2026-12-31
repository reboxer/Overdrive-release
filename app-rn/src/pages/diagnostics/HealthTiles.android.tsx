// Car: the four Health tiles: network and tunnel, clips and space left, the 360 camera, the battery.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BatteryHealth } from '@api/endpoints/performance';
import type { VoltBattery } from '@api/endpoints/dashboard';
import { tr } from '@i18n/useT';
import { carFileSize } from '@i18n/carFormat';
import { num } from '@i18n/number';
import type { ClipStorage, Health } from '@platform/diagnosticsNative';
import { useTheme, type Theme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';
import { healthPercent } from './batteryLook';
import { GAP, RADIUS } from './layout';

export type Dot = 'online' | 'starting' | 'offline' | 'neutral';

const dotColor = (t: Theme, dot: Dot) =>
  ({
    online: t.statusSuccess,
    starting: t.statusWarning,
    offline: t.outline,
    neutral: '#FFFFFF',
  }[dot]);

export function StatusDot({ dot }: { dot: Dot }) {
  const t = useTheme();
  return <View style={[styles.dot, { backgroundColor: dotColor(t, dot) }]} />;
}

function Tile({
  icon,
  label,
  value,
  dim,
  dot,
  onPress,
  onHold,
  children,
}: {
  icon: IconName;
  label: string;
  value: string;
  /** The value in the quieter text colour (camera and battery). */
  dim?: boolean;
  dot?: Dot;
  onPress?: () => void;
  onHold?: () => void;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress && 'button'}
      onPress={onPress}
      onLongPress={onHold}
      android_ripple={t.ripple}
      style={[styles.tile, { backgroundColor: t.surfaceContainerHigh }]}
    >
      <View style={styles.head}>
        <Icon name={icon} color={t.onSurfaceVariant} />
        {dot && <StatusDot dot={dot} />}
      </View>
      <Text
        style={[m3.labelMedium, styles.label, { color: t.onSurfaceVariant }]}
      >
        {tr(label)}
      </Text>
      <Text
        numberOfLines={2}
        style={[
          m3.headlineSmall,
          styles.value,
          { color: dim ? t.onSurfaceVariant : t.onSurface },
        ]}
      >
        {value}
      </Text>
      {children}
    </Pressable>
  );
}

const LOW_VOLTS = 11.5;
const CRITICAL_VOLTS = 10.5;

/** The voltage, its dot and whether it is low, as the website's status shows it. */
function voltsLook(b: VoltBattery | null): [string, Dot, low: boolean] {
  const volts =
    b?.available && !b.isStale && b.voltage && b.voltage >= 9 && b.voltage <= 16
      ? b.voltage
      : null;
  if (volts === null)
    return [tr('diagnostics.metric_pending'), 'neutral', false];
  return [
    tr('diagnostics.aux12v_value_volts', { n: num(volts, 1) }),
    volts < CRITICAL_VOLTS
      ? 'offline'
      : volts < LOW_VOLTS
      ? 'starting'
      : 'online',
    volts < LOW_VOLTS,
  ];
}

function cameraLook(h: Health | null): [text: string, dot: Dot] {
  if (h?.cameraService !== 'RUNNING')
    return [tr('diagnostics.camera_value_offline'), 'offline'];
  if (h.cameraId < 0)
    return [tr('diagnostics.camera_value_probing'), 'starting'];
  return [
    tr(`diagnostics.camera_value_camera_n${h.cameraManual ? '_manual' : ''}`, {
      n: h.cameraId,
    }),
    'online',
  ];
}

export default function HealthTiles({
  health,
  storage,
  battery,
  volts,
  onCamera,
  onVolts,
  onBattery,
  onBatteryHold,
}: {
  health: Health | null;
  storage: ClipStorage | null;
  battery: BatteryHealth | null;
  volts: VoltBattery | null;
  onCamera: () => void;
  onVolts: () => void;
  onBattery: () => void;
  /** For support, not shown anywhere. */
  onBatteryHold: () => void;
}) {
  const t = useTheme();
  const small = [m3.labelSmall, { color: t.onSurfaceVariant }];
  const pending = tr('diagnostics.metric_pending');
  const [cameraText, cameraDot] = cameraLook(health);
  const soh = healthPercent(battery);
  const [voltText, voltDot, low] = voltsLook(volts);
  const review = battery?.frameAnchor?.mismatch === true;
  const tunnel = health?.tunnel ?? 'offline';
  return (
    <>
      <View style={styles.row}>
        <Tile
          icon="traffic_monitor"
          label="diagnostics.health_network"
          value={
            health
              ? health.wifi ?? tr(`diagnostics.network_${health.network}`)
              : pending
          }
        >
          <View style={styles.tunnel}>
            <StatusDot
              dot={
                tunnel === 'connecting'
                  ? 'starting'
                  : tunnel === 'online'
                  ? 'online'
                  : 'offline'
              }
            />
            <Text numberOfLines={1} style={[small, styles.shrink]}>
              {tr('diagnostics.network_tunnel_label', {
                state: tr(`diagnostics.tunnel_state_${tunnel}`),
              })}
            </Text>
          </View>
        </Tile>
        <Tile
          icon="diagnostics"
          label="diagnostics.health_storage"
          value={
            storage
              ? tr('diagnostics.storage_used_line', {
                  clips: storage.clips,
                  size: carFileSize(storage.usedBytes),
                })
              : pending
          }
        >
          <Text numberOfLines={1} style={[small, styles.under]}>
            {storage
              ? tr('diagnostics.storage_free_line', {
                  size: carFileSize(storage.freeBytes),
                })
              : pending}
          </Text>
        </Tile>
      </View>
      <View style={styles.row}>
        <Tile
          icon="camera_probe"
          label="diagnostics.health_camera"
          value={cameraText}
          dim
          dot={cameraDot}
          onPress={onCamera}
        />
        <Tile
          icon="battery_health"
          label="diagnostics.health_battery"
          value={
            soh === null
              ? tr('diagnostics.battery_value_pending')
              : tr('diagnostics.battery_value_soh', { n: num(soh, 0) })
          }
          dim
          dot={
            soh === null
              ? 'neutral'
              : review
              ? 'starting'
              : soh >= 80
              ? 'online'
              : soh >= 50
              ? 'starting'
              : 'offline'
          }
          onPress={onBattery}
          onHold={onBatteryHold}
        >
          {review && (
            <Text
              style={[
                m3.labelSmall,
                styles.pill,
                {
                  backgroundColor: t.secondaryContainer,
                  color: t.onSecondaryContainer,
                },
              ]}
            >
              {tr('diagnostics.battery_needs_review')}
            </Text>
          )}
        </Tile>
      </View>
      <View style={styles.row}>
        <View style={styles.space} />
        <Tile
          icon="battery_health"
          label="diagnostics.health_aux12v"
          value={voltText}
          dot={voltDot}
          onPress={onVolts}
        >
          {low && (
            <Text
              numberOfLines={1}
              style={[m3.labelSmall, styles.under, { color: t.error }]}
            >
              {tr('diagnostics.aux12v_warning')}
            </Text>
          )}
        </Tile>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP },
  space: { flex: 1, padding: 20 },
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 128,
    padding: 20,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { marginTop: 14, letterSpacing: 0.7, textTransform: 'uppercase' },
  value: { marginTop: 2, fontVariant: ['tabular-nums'], fontWeight: '700' },
  tunnel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  shrink: { flexShrink: 1 },
  under: { marginTop: 6, fontVariant: ['tabular-nums'] },
  pill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
});
