// Browser: over the picture: listen to the cabin, commands to the car, the last minute's recording, full screen.
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useRead } from '@hooks/useRead';
import { getRemotePaths, sendCommand } from '@api/endpoints/quickControls';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { setImmersive, useImmersive } from '@hooks/immersive';
import { sizes } from '@theme/sizes';
import { confirm } from '@components/dialog/dialog';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import {
  toggleListening,
  useCabinAudio,
} from '@features/cabinAudio/cabinAudio';
import { GLASS } from '@theme/glass';
import Popover from '@components/buttons/Popover';
import {
  ChevronDownIcon,
  DoorClosedIcon,
  DoorOpenIcon,
  LightbulbIcon,
  LockIcon,
  LockOpenIcon,
  MaximizeIcon,
  MegaphoneIcon,
  PowerIcon,
  PowerOffIcon,
  RotateCcwClockIcon,
  Volume2Icon,
} from '@components/icons/lucide';

const ICON = {
  listen: Volume2Icon,
  down: ChevronDownIcon,
  rewind: RotateCcwClockIcon,
  full: MaximizeIcon,
};

interface Command {
  id: string;
  label: string;
  icon: LineArt;
  path: string;
  body?: object;
  /** Which way in it needs; none: always offered. */
  needs?: 'either' | 'cloud' | 'localKey';
  /** Its question: title, text and button. */
  ask?: [string, string, string];
  danger?: boolean;
  done: string;
  failed: string;
}

const COMMANDS: Command[] = [
  {
    id: 'lock',
    label: 'dashboard.cmd_lock',
    icon: LockIcon,
    path: 'lock',
    needs: 'either',
    done: 'vehicle.car_locked',
    failed: 'vehicle.lock_failed',
  },
  {
    id: 'unlock',
    label: 'dashboard.cmd_unlock',
    icon: LockOpenIcon,
    path: 'unlock',
    needs: 'either',
    ask: [
      'liveview.unlock_confirm_title',
      'liveview.unlock_confirm_body',
      'dashboard.cmd_unlock',
    ],
    danger: true,
    done: 'vehicle.car_unlocked',
    failed: 'vehicle.unlock_failed',
  },
  {
    id: 'flash',
    label: 'liveview.deterrent_flash',
    icon: LightbulbIcon,
    path: 'flash',
    needs: 'cloud',
    ask: [
      'liveview.deterrent_flash_confirm_title',
      'liveview.deterrent_flash_confirm_body',
      'liveview.deterrent_confirm_ok',
    ],
    done: 'liveview.deterrent_flash_sent',
    failed: 'liveview.deterrent_failed',
  },
  {
    id: 'horn',
    label: 'liveview.deterrent_horn',
    icon: MegaphoneIcon,
    path: 'find-car',
    needs: 'cloud',
    ask: [
      'liveview.deterrent_horn_confirm_title',
      'liveview.deterrent_horn_confirm_body',
      'liveview.deterrent_confirm_ok',
    ],
    danger: true,
    done: 'liveview.deterrent_horn_sent',
    failed: 'liveview.deterrent_failed',
  },
  {
    id: 'powerOn',
    label: 'vehicle.power_on',
    icon: PowerIcon,
    path: 'power-on',
    needs: 'localKey',
    ask: [
      'vehicle.power_on_confirm',
      'vehicle.power_on_confirm_body',
      'vehicle.power_on',
    ],
    done: 'dashboard.toast_command_sent',
    failed: 'dashboard.toast_command_failed',
  },
  {
    id: 'powerOff',
    label: 'vehicle.power_off',
    icon: PowerOffIcon,
    path: 'power-off',
    needs: 'localKey',
    ask: [
      'vehicle.power_off_confirm',
      'vehicle.power_off_confirm_body',
      'vehicle.power_off',
    ],
    danger: true,
    done: 'dashboard.toast_command_sent',
    failed: 'dashboard.toast_command_failed',
  },
  {
    id: 'trunkOpen',
    label: 'dashboard.cmd_trunk_open',
    icon: DoorOpenIcon,
    path: 'trunk',
    body: { action: 'open' },
    ask: [
      'liveview.trunk_open_confirm_title',
      'liveview.trunk_open_confirm_body',
      'dashboard.cmd_trunk_open',
    ],
    done: 'dashboard.toast_command_sent',
    failed: 'dashboard.toast_command_failed',
  },
  {
    id: 'trunkClose',
    label: 'dashboard.cmd_trunk_close',
    icon: DoorClosedIcon,
    path: 'trunk',
    body: { action: 'close' },
    ask: [
      'liveview.trunk_close_confirm_title',
      'liveview.trunk_close_confirm_body',
      'dashboard.cmd_trunk_close',
    ],
    danger: true,
    done: 'dashboard.toast_command_sent',
    failed: 'dashboard.toast_command_failed',
  },
];

function Actions({ small }: { small: boolean }) {
  const t = usePageColors();
  const { data: paths } = useRead(['remotePaths'], getRemotePaths);
  const [busy, setBusy] = useState<string | null>(null);
  const running = useRef(false);

  const run = async (c: Command) => {
    if (running.current) return;
    running.current = true;
    try {
      if (
        c.ask &&
        !(await confirm({
          title: tr(c.ask[0]),
          message: tr(c.ask[1]),
          confirmLabel: tr(c.ask[2]),
          cancelLabel: tr('common.cancel'),
          danger: c.danger,
        }))
      )
        return;
      setBusy(c.id);
      const r = await sendCommand(`/api/vehicle/${c.path}`, c.body);
      showToast(
        r.message || r.error || tr(r.success ? c.done : c.failed),
        r.success
          ? 'success'
          : /^(auth_required|rate_limited)$/.test(r.outcome ?? '')
          ? 'info'
          : 'error',
      );
    } finally {
      running.current = false;
      setBusy(null);
    }
  };
  const offered = COMMANDS.filter(
    ({ needs }) =>
      !needs ||
      (needs === 'either' ? paths?.cloud || paths?.localKey : paths?.[needs]),
  );
  return (
    <Popover
      label={tr('liveview.actions')}
      style={small ? styles.round34 : styles.wide}
      trigger={
        <>
          <LineIcon
            icon={ICON.down}
            size={18}
            color={busy ? GLASS.warning : GLASS.text}
          />
          {!small && (
            <Text style={[styles.text, { fontSize: sizes.fs.label }]}>
              {tr('liveview.actions')}
            </Text>
          )}
        </>
      }
    >
      {close =>
        offered.map(c => (
          <Pressable
            key={c.id}
            accessibilityRole="menuitem"
            disabled={busy !== null}
            onPress={() => {
              close();
              run(c);
            }}
            style={({ pressed }) => [
              styles.command,
              pressed && { backgroundColor: t.wellStrong },
              busy !== null && styles.off,
            ]}
          >
            <LineIcon icon={c.icon} size={18} color={t.onSurface} />
            <Text
              style={[
                styles.commandText,
                { color: t.onSurface, fontSize: sizes.fs.label },
              ]}
            >
              {tr(c.label)}
            </Text>
          </Pressable>
        ))
      }
    </Popover>
  );
}

const LISTEN: Record<string, string> = {
  idle: 'liveview.listen_cabin',
  connecting: 'liveview.listener_starting',
  waiting: 'liveview.listener_waiting',
  live: 'liveview.stop_listening',
  paused: 'liveview.listening_paused',
};

function Round({
  icon,
  label,
  small,
  onPress,
  color = GLASS.text,
  fill,
  pressed,
}: {
  icon: LineArt;
  label: string;
  small: boolean;
  onPress: () => void;
  color?: string;
  fill?: string;
  pressed?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-pressed={pressed}
      onPress={onPress}
      style={[
        styles.round,
        small ? styles.round34 : styles.round38,
        color !== GLASS.text && { borderColor: fill ?? color },
        !!fill && { backgroundColor: fill },
      ]}
    >
      <LineIcon icon={icon} size={18} color={color} />
    </Pressable>
  );
}

function toggleFull(on: boolean) {
  setImmersive(on);
  if (on) document.documentElement.requestFullscreen?.().catch(() => undefined);
  else if (document.fullscreenElement)
    document.exitFullscreen().catch(() => undefined);
}

export default function Extras({ small }: { small: boolean }) {
  const t = usePageColors();
  const navigation = useNavigation<any>();
  const focused = useIsFocused();
  const cabin = useCabinAudio(s => s.state);
  const full = useImmersive();
  useEffect(() => {
    if (!focused) return;
    // Left with the browser's own Escape; where it has no full screen, the key does it.
    const left = () => {
      if (!document.fullscreenElement) setImmersive(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggleFull(false);
    };
    document.addEventListener('fullscreenchange', left);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('fullscreenchange', left);
      document.removeEventListener('keydown', key);
      toggleFull(false);
    };
  }, [focused]);
  const waits = /connecting|waiting|paused/.test(cabin);
  return (
    <>
      <Round
        small={small}
        icon={ICON.listen}
        label={tr(LISTEN[cabin])}
        pressed={cabin !== 'idle'}
        onPress={toggleListening}
        color={
          cabin === 'live' ? t.onPrimary : waits ? GLASS.warning : undefined
        }
        fill={cabin === 'live' ? t.primary : undefined}
      />
      <Actions small={small} />
      <Round
        small={small}
        icon={ICON.rewind}
        label={tr('tlview.rewind')}
        onPress={() =>
          navigation.navigate('recordings', {
            view: 'timeline',
            t: String(Date.now() - 60000),
          })
        }
      />
      <Round
        small={small}
        icon={ICON.full}
        label={tr('events.player_fullscreen')}
        pressed={full}
        onPress={() => toggleFull(!full)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  round: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
    borderColor: GLASS.border,
    backgroundColor: GLASS.pill,
  },
  round34: { width: 34, height: 34 },
  round38: { width: 38, height: 38 },
  wide: { height: 38, paddingHorizontal: 12, gap: 6 },
  text: { fontWeight: '600', color: GLASS.text },
  command: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  commandText: { fontWeight: '600' },
  off: { opacity: 0.5 },
});
