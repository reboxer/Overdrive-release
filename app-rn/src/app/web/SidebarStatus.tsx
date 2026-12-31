// Browser: the bottom of the sidebar: language, whether the car answers, a few states, and its charge.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { NetworkStatus } from '@api/endpoints/browserDashboard.web';
import { tr } from '@i18n/useT';
import {
  useDash,
  useCarStatus,
  type Health,
} from '@pages/dashboard/web/dashStore';
import { num } from '@pages/dashboard/web/format';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import LanguageMenu from './LanguageMenu';
import { PULSE } from './motion';
import VehicleCard from './VehicleCard';
import PrivateCover from '@components/privacy/PrivateCover';
import { usePageColors } from '@theme/colors';
import { Battery12vIcon, SignalBarsIcon } from '@components/icons/lineIcons';
import { HouseIcon, WifiIcon, WifiOffIcon } from '@components/icons/lucide';

const NETWORKS: Record<string, [label: string, icon: LineArt]> = {
  wifi: ['status.wifi', WifiIcon],
  cellular: ['status.mobile_data', SignalBarsIcon],
};

function network(n?: NetworkStatus): [string, LineArt] {
  if (!n) return ['status.network', WifiIcon];
  return NETWORKS[n.type ?? ''] ?? ['status.no_network', WifiOffIcon];
}

function Tile({
  label,
  value,
  icon,
  valueIcon,
  color,
}: {
  label: string;
  value: string;
  icon?: LineArt;
  valueIcon?: LineArt;
  color?: string;
}) {
  const t = usePageColors();
  return (
    <View style={[styles.tile, { backgroundColor: t.well }]}>
      <View style={styles.row}>
        {icon && <LineIcon icon={icon} size={14} color={t.outline} />}
        <Text
          numberOfLines={1}
          style={[styles.tileLabel, { color: t.onSurfaceVariant }]}
        >
          {label}
        </Text>
      </View>
      <View style={[styles.row, styles.tileValueRow]}>
        {valueIcon && (
          <LineIcon icon={valueIcon} size={14} color={color ?? t.onSurface} />
        )}
        <Text
          numberOfLines={1}
          style={[styles.tileValue, { color: color ?? t.onSurface }]}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}

/** Which car it is, or that it stopped answering. */
function Device({ health, id }: { health: Health; id?: string }) {
  const t = usePageColors();
  const live = health === 'live' && id !== undefined;
  const gone = health === 'disconnected';
  return (
    <View style={[styles.device, { backgroundColor: t.well }]}>
      <View
        style={[
          styles.dot,
          { backgroundColor: live ? t.online : t.outline },
          live && PULSE,
        ]}
      />
      <Text style={[styles.deviceLabel, { color: t.outline }]}>
        {tr('status.device')}
      </Text>
      {health === 'live' ? (
        <View style={styles.shrink}>
          <Text
            numberOfLines={1}
            style={[styles.deviceId, { color: t.onSurface }]}
          >
            {id || '--'}
          </Text>
          <PrivateCover />
        </View>
      ) : (
        <Text
          numberOfLines={1}
          style={[
            styles.pill,
            {
              color: gone ? t.bad : t.warning,
              backgroundColor: gone ? t.dangerBg : t.warningSoft,
            },
          ]}
        >
          {tr(`status.${health}`)}
        </Text>
      )}
    </View>
  );
}

/** carFirst: the phone's menu shows the car on top. */
export default function SidebarStatus({ carFirst }: { carFirst?: boolean }) {
  const t = usePageColors();
  const { status, health } = useDash(
    useShallow(s => ({ status: s.status, health: s.health })),
  );
  useCarStatus();

  const onOff = (on?: boolean) => ({
    value: tr(on ? 'status.on' : 'status.off'),
    color: on ? t.online : t.outline,
  });
  const volts = Number(status?.battery?.voltage);
  const voltsKnown =
    volts > 0 &&
    status?.battery?.available !== false &&
    status?.battery?.isStale !== true;
  const safe = status?.safeZoneSuppressed || status?.inSafeZone;
  const [netLabel, netIcon] = network(status?.network);
  const address = status?.network?.ip;
  return (
    <View style={styles.footer}>
      {carFirst && <VehicleCard />}
      <LanguageMenu />
      <View style={styles.grid}>
        <Device
          health={health}
          id={status ? status.deviceId ?? '' : undefined}
        />
        <Tile
          label={tr('status.acc')}
          {...(status ? onOff(status.acc) : { value: '--' })}
        />
        <Tile
          icon={Battery12vIcon}
          label={tr('status.battery_12v')}
          value={voltsKnown ? `${num(volts, 1)}V` : '--'}
        />
        <Tile
          label={tr('status.sentry')}
          {...(safe
            ? {
                value: tr('status.safe'),
                valueIcon: HouseIcon,
                color: t.tertiary,
              }
            : onOff(status?.gpuSurveillance))}
        />
        <Tile
          icon={netIcon}
          label={tr(netLabel)}
          value={address || '--'}
          color={address ? t.online : undefined}
        />
      </View>
      {!carFirst && <VehicleCard />}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { padding: 16, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  device: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: 39,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  deviceLabel: { flex: 1, fontSize: 13 },
  shrink: { flexShrink: 1 },
  deviceId: { fontSize: 13, fontWeight: '600' },
  pill: {
    flexShrink: 1,
    textTransform: 'uppercase',
    fontSize: 10,
    fontWeight: '600',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 10,
    overflow: 'hidden',
  },
  tile: {
    flexGrow: 1,
    flexBasis: '40%',
    minWidth: 0,
    height: 57,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  tileLabel: { flexShrink: 1, fontSize: 12, lineHeight: 15 },
  tileValueRow: { marginTop: 2 },
  tileValue: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19.5,
  },
});
