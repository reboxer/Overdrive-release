// Browser: surveillance, recording, GPS, connection and auto-start, as chips in the hero.
import { ago } from '@i18n/dateText';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Loop from '@components/motion/Loop';
import { liveRing } from '@components/motion/motion';
import { usePageColors } from '@theme/colors';
import { hint } from '@platform/hint';
import { TOUCH, type Press } from './look';
import { useNavigation } from '@react-navigation/native';
import { dayAndTime } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import type { AutoStart, CarStatus } from '@api/endpoints/browserDashboard.web';
import { clockAt } from '@lib/clip';
import type { Health } from './dashStore';
import {
  ClockIcon,
  EthernetPortIcon,
  HouseIcon,
  NavigationIcon,
  NavigationOffIcon,
  ShieldIcon,
  ShieldOffIcon,
  SignalIcon,
} from '@components/icons/lucide';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';

const WIFI = '<path d="M12 20h.01"/>';
const BARS = [
  '<path d="M8.5 16.43a5 5 0 0 1 7 0"/>',
  '<path d="M5 12.86a10 10 0 0 1 14 0"/>',
  '<path d="M2 8.82a15 15 0 0 1 20 0"/>',
];
const ICONS = {
  shieldOff: ShieldOffIcon,
  home: HouseIcon,
  nav: NavigationIcon,
  navOff: NavigationOffIcon,
  wifiOff: `${WIFI}${BARS[0]}<path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2.01-1.52"/><path d="M2 8.82a15 15 0 0 1 4.18-2.64"/><path d="M22 8.82a15 15 0 0 0-11.29-3.76"/><path d="m2 2 20 20"/>`,
  signal: SignalIcon,
  ethernet: EthernetPortIcon,
  position: ClockIcon,
};

interface ChipLook {
  text: string;
  tone?: 'good' | 'warn' | 'alert';
  /** None: a pulsing dot. */
  icon?: LineArt;
}

function Chip({ text, tone, icon, to }: ChipLook & { to?: string }) {
  const t = usePageColors();
  const navigation = useNavigation();
  const [ink, face] = {
    good: [t.primary, t.primarySoft],
    warn: [t.warning, t.warningSoft],
    alert: [t.bad, t.badSoft],
    plain: [t.onSurfaceVariant, t.well],
  }[tone ?? 'plain'];
  const look = [styles.chip, { backgroundColor: face }];
  const inside = (
    <>
      {icon ? (
        <LineIcon icon={icon} size={14} color={ink} />
      ) : (
        <Loop
          motion={liveRing(ink)}
          style={[styles.live, { backgroundColor: ink }]}
        />
      )}
      <Text
        numberOfLines={1}
        style={[styles.text, { color: ink }, tone && styles.toned]}
      >
        {text}
      </Text>
    </>
  );
  return to ? (
    <Pressable
      ref={hint(text)}
      accessibilityRole="button"
      onPress={() => navigation.navigate(to as never)}
      style={({ hovered }: Press) => [
        look,
        hovered && { boxShadow: `inset 0 0 0 1px ${ink}` },
      ]}
    >
      {inside}
    </Pressable>
  ) : (
    <View ref={hint(text)} style={look}>
      {inside}
    </View>
  );
}

const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`dashboard.${key}`, args);

function guard(s: CarStatus): ChipLook {
  if (s.safeZoneSuppressed || s.inSafeZone)
    return {
      text: s.safeZoneName
        ? say('chip_safe_zone_named', { name: s.safeZoneName })
        : say('chip_safe_zone'),
      icon: ICONS.home,
    };
  return s.gpuSurveillance
    ? { text: say('chip_surveillance_armed'), tone: 'good' }
    : { text: say('chip_surveillance_off'), icon: ICONS.shieldOff };
}

function position(s: CarStatus): ChipLook {
  const g = s.gps ?? {};
  if (!g.hasLocation) return { text: say('chip_gps_none'), icon: ICONS.navOff };
  if (g.isCached || g.isStale || g.isFixStale) {
    const age = Number(g.fixAgeMs || g.ageMs) || 0;
    return {
      text:
        age > 0
          ? say('chip_gps_cached_age', { age: ago(Date.now() - age) })
          : say('chip_gps_cached'),
      tone: 'warn',
      icon: ICONS.nav,
    };
  }
  const m = Number(g.accuracy);
  if (!(m > 0)) return { text: say('chip_gps_live'), icon: ICONS.nav };
  const value =
    s.distanceUnit === 'mi'
      ? `${Math.max(1, Math.round(m * 3.28084))} ft`
      : `${Math.max(1, Math.round(m))} m`;
  return { text: say('chip_gps_accuracy', { value }), icon: ICONS.nav };
}

function connection(s: CarStatus, health: Health): ChipLook {
  if (health === 'disconnected')
    return {
      text: tr('status.disconnected'),
      tone: 'alert',
      icon: ICONS.wifiOff,
    };
  if (health === 'stale')
    return { text: tr('status.stale'), tone: 'warn', icon: ICONS.position };
  const n = s.network ?? {};
  if (n.type === 'wifi') {
    const strength = n.signal ?? 100;
    const bars = strength >= 67 ? 3 : strength >= 34 ? 2 : 1;
    return {
      text: n.ssid ? say('chip_wifi', { ssid: n.ssid }) : tr('status.wifi'),
      icon: WIFI + BARS.slice(0, bars).join(''),
    };
  }
  if (n.type === 'cellular')
    return { text: say('chip_mobile'), icon: ICONS.signal };
  if (n.type === 'ethernet')
    return { text: say('chip_ethernet'), icon: ICONS.ethernet };
  return { text: say('chip_offline'), tone: 'warn', icon: ICONS.wifiOff };
}

/** Whether the car lets the app start by itself, as last seen. */
function autoStart(a: AutoStart, health: Health): ChipLook {
  if (health !== 'live')
    return {
      text: say('autostart_offline'),
      tone: 'warn',
      icon: ICONS.position,
    };
  const at = Number(a.checkedAt);
  const timed = at > 0;
  const state = timed ? a.state : undefined;
  const busy = a.reapply === 'pending' || a.reapply === 'failed';
  const known = state === 'allowed' || state === 'blocked';
  const key =
    state === 'allowed'
      ? a.auto
        ? 'reapplied'
        : 'allowed'
      : state === 'blocked'
      ? 'blocked'
      : busy
      ? `reapply_${a.reapply}`
      : 'unknown';
  const when = timed && (known || !busy) ? ` · ${dayAndTime(at)}` : '';
  return {
    text: say(`autostart_${key}`) + when,
    tone: state === 'allowed' ? undefined : 'warn',
    icon: ICONS.position,
  };
}

export default function Chips({
  status: s,
  health,
  clipMs,
}: {
  status: CarStatus | null;
  health: Health;
  /** How long the clip being recorded is, when known. */
  clipMs: number | null;
}) {
  if (!s)
    return (
      <View style={styles.chips}>
        <Chip
          text={say('chip_surveillance_pending')}
          icon={ShieldIcon}
          to="surveillance"
        />
        <Chip text={say('chip_gps_pending')} icon={ICONS.nav} />
        <Chip
          {...(health === 'live'
            ? { text: say('chip_network_pending'), icon: WIFI + BARS.join('') }
            : connection({}, health))}
          to="network"
        />
      </View>
    );
  return (
    <View style={styles.chips}>
      <Chip {...guard(s)} to="surveillance" />
      {s.recordingStatus?.isRecording && (
        <Chip
          text={
            clipMs === null
              ? say('chip_recording')
              : say('chip_recording_time', { time: clockAt(clipMs) })
          }
          tone="alert"
          to="recordings"
        />
      )}
      <Chip {...position(s)} />
      <Chip {...connection(s, health)} to="network" />
      {s.autoStartObservation && (
        <Chip {...autoStart(s.autoStartObservation, health)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 18 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    height: TOUCH ? 40 : 30,
    paddingHorizontal: TOUCH ? 14 : 10,
    borderRadius: 20,
  },
  text: { flexShrink: 1, fontSize: 13, fontWeight: '500' },
  toned: { fontWeight: '600' },
  live: { width: 8, height: 8, marginEnd: 2, borderRadius: 4 },
});
