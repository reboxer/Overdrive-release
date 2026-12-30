// Browser: the quick controls: six keys, then one row of pills that unfolds.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getQuickControls } from '@api/endpoints/keymap';
import { getRemotePaths } from '@api/endpoints/quickControls';
import { tr } from '@i18n/useT';
import { useRead } from '@hooks/useRead';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { send, useDash } from './dashStore';
import { hint } from '@platform/hint';
import { useDashColors, useDashSize, type Press } from './look';
import { CardHead, DashCard, Grip, ICON, Rows } from './parts';
import Spinner from '@components/feedback/Spinner';
import WButton from '@components/buttons/WButton';
import {
  LockOpenIcon,
  PowerIcon,
  PowerOffIcon,
  RotateCwIcon,
  RouteIcon,
  SquareLetterPIcon,
  VideoIcon,
  ZapIcon,
} from '@components/icons/lucide';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';

const TRUNK =
  '<path d="M21 16V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/>';
interface Key {
  id: string;
  icon: LineArt;
  path: string;
  body?: object;
}
const KEYS: Key[] = [
  { id: 'lock', icon: ICON.lock, path: '/api/vehicle/lock' },
  {
    id: 'flash',
    icon: ZapIcon,
    path: '/api/vehicle/flash',
  },
  {
    id: 'find',
    icon: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><path d="M11 8v3l2 2"/>',
    path: '/api/vehicle/find-car',
  },
  {
    id: 'unlock',
    icon: LockOpenIcon,
    path: '/api/vehicle/unlock',
  },
  {
    id: 'trunk_open',
    icon: `${TRUNK}<path d="M12 14V9"/><path d="m9 11 3-3 3 3"/>`,
    path: '/api/vehicle/trunk',
    body: { action: 'open' },
  },
  {
    id: 'trunk_close',
    icon: `${TRUNK}<path d="M12 9v5"/><path d="m9 12 3 3 3-3"/>`,
    path: '/api/vehicle/trunk',
    body: { action: 'close' },
  },
];
const POWER = {
  on: PowerIcon,
  off: PowerOffIcon,
};
const PAGES = [
  {
    route: 'live',
    icon: '<path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 0 8 8"/><circle cx="2" cy="12" r="2"/>',
  },
  {
    route: 'recordings',
    icon: VideoIcon,
  },
  {
    route: 'trips',
    icon: RouteIcon,
  },
  {
    route: 'parking',
    icon: SquareLetterPIcon,
  },
];
const LARGE = new Set(['lock', 'unlock']);
const LISTS_MS = 60000;
const PILL = 48;

function CommandKey({
  id,
  icon,
  label,
  look = 'key',
  title,
  onPress,
}: {
  id: string;
  icon?: LineArt;
  label: string;
  /** Lock is the main one; Unlock is as large; a pill is one of the row below. */
  look?: 'main' | 'big' | 'key' | 'pill';
  title?: string;
  onPress: () => void;
}) {
  const t = useDashColors();
  const { pairs, tiny } = useDashSize();
  const pending = useDash(s => !!s.pending[id]);
  const main = look === 'main';
  const big = main || look === 'big';
  const pill = look === 'pill';
  const ink = main ? t.onPrimaryContainer : t.onSurface;
  const icons = big ? (!pairs ? 52 : tiny ? 36 : 44) : 36;
  return (
    <Pressable
      ref={hint(title)}
      accessibilityRole="button"
      aria-busy={pending}
      onPress={() => !pending && onPress()}
      style={({ pressed, hovered }: Press) => [
        styles.key,
        { backgroundColor: main ? t.primaryContainer : t.well },
        big && styles.big,
        big && pairs && styles.bigBeside,
        pill && styles.pill,
        hovered && { boxShadow: `inset 0 0 0 99px ${t.hover}` },
        pressed && styles.down,
        pending && styles.pending,
      ]}
    >
      {icon && (
        <View
          style={[
            styles.icon,
            {
              width: icons,
              height: icons,
              borderRadius: pill ? 18 : icons > 36 ? 16 : 12,
              backgroundColor: main ? t.onMain : t.wellStrong,
            },
            pill && styles.pillIcon,
          ]}
        >
          <LineIcon icon={icon} size={big ? 26 : 20} color={ink} />
        </View>
      )}
      <Text
        style={[
          styles.label,
          { color: ink },
          big && {
            fontSize: !pairs ? 22 : tiny ? 15 : 17,
            lineHeight: !pairs ? 26.4 : 20.4,
            fontWeight: '700',
          },
          pill && styles.pillLabel,
        ]}
      >
        {label}
      </Text>
      {pending && (
        <Spinner instant size={18} color={ink} style={styles.spinner} />
      )}
    </Pressable>
  );
}

/** A second tap of a double tap must not answer the question the first one opened. */
function ignoreTapsBriefly() {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  document.addEventListener('click', stop, true);
  setTimeout(() => document.removeEventListener('click', stop, true), 450);
}

async function switchPower(on: boolean) {
  const key = on ? 'power_on' : 'power_off';
  ignoreTapsBriefly();
  const sure = await confirmDialog({
    title: tr(`vehicle.${key}_confirm`),
    body: tr(`vehicle.${key}_confirm_body`),
    confirmLabel: tr(`vehicle.${key}`),
    cancelLabel: tr('common.cancel'),
    danger: !on,
  });
  if (sure) send(key, `/api/vehicle/${on ? 'power-on' : 'power-off'}`);
}

async function reboot() {
  ignoreTapsBriefly();
  const sure = await confirmDialog({
    title: tr('vehicle.ivi_reboot_confirm_title'),
    body: tr('vehicle.ivi_reboot_confirm_body'),
    confirmLabel: tr('vehicle.ivi_reboot'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (sure)
    send(
      'reboot',
      '/api/system/ivi-reboot',
      { confirm: 'REBOOT' },
      {
        sent: 'vehicle.ivi_reboot_requested',
        failed: 'vehicle.ivi_reboot_failed',
      },
    );
}

/** The pills fold to one row while they don't fit in it. */
function Pills({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const folded = overflows && !open;
  return (
    <View style={[styles.pills, folded && styles.folded]}>
      <View
        onLayout={e =>
          // Unfolded, More itself may take the last row.
          !open && setOverflows(e.nativeEvent.layout.height > PILL + 4)
        }
        style={styles.wrap}
      >
        {children}
        {open && (
          <WButton
            secondary
            label={tr('common.less')}
            onPress={() => setOpen(false)}
          />
        )}
      </View>
      {folded && (
        <View style={styles.more}>
          <WButton
            secondary
            label={tr('common.more')}
            onPress={() => setOpen(true)}
          />
        </View>
      )}
    </View>
  );
}

export default function Commands() {
  const navigation = useNavigation();
  const { pairs } = useDashSize();
  const { data: own } = useRead(['quickControls'], getQuickControls, {
    every: LISTS_MS,
  });
  const { data: paths } = useRead(['remotePaths'], getRemotePaths, {
    every: LISTS_MS,
  });
  const canReboot = useDash(
    s => s.car.iviRebootAvailable === true || s.car.dilink5 === true,
  );
  // Two by two, Lock and Unlock lead together.
  const keys = pairs
    ? [...KEYS].sort(
        (a, b) => Number(LARGE.has(b.id)) - Number(LARGE.has(a.id)),
      )
    : KEYS;
  return (
    <DashCard>
      <CardHead
        kicker={tr('dashboard.kicker_commands')}
        title={tr('dashboard.card_commands')}
        end={<Grip />}
      />
      <Rows of={pairs ? [2, 2, 2] : [3, 3]} gap={10} first={pairs ? 1 : 1.25}>
        {keys.map(k => (
          <CommandKey
            key={k.id}
            id={k.id}
            icon={k.icon}
            label={tr(`dashboard.cmd_${k.id}`)}
            look={k.id === 'lock' ? 'main' : LARGE.has(k.id) ? 'big' : 'key'}
            onPress={() => send(k.id, k.path, k.body)}
          />
        ))}
      </Rows>
      <Pills>
        {paths?.localKey && (
          <>
            <CommandKey
              id="power_on"
              look="pill"
              icon={POWER.on}
              label={tr('vehicle.power_on')}
              onPress={() => switchPower(true)}
            />
            <CommandKey
              id="power_off"
              look="pill"
              icon={POWER.off}
              label={tr('vehicle.power_off')}
              onPress={() => switchPower(false)}
            />
          </>
        )}
        {canReboot && (
          <CommandKey
            id="reboot"
            look="pill"
            icon={RotateCwIcon}
            label={tr('vehicle.ivi_reboot')}
            title={tr('vehicle.ivi_reboot_title')}
            onPress={reboot}
          />
        )}
        {own?.map(b => (
          <CommandKey
            key={b.id}
            id={`own:${b.id}`}
            look="pill"
            label={b.label || b.id}
            onPress={() =>
              send(
                `own:${b.id}`,
                `/api/quick-controls/fire/${encodeURIComponent(b.id)}`,
              )
            }
          />
        ))}
        {PAGES.map(p => (
          <CommandKey
            key={p.route}
            id={p.route}
            look="pill"
            icon={p.icon}
            label={tr(`dashboard.cmd_${p.route}`)}
            onPress={() => navigation.navigate(p.route as never)}
          />
        ))}
      </Pills>
    </DashCard>
  );
}

const styles = StyleSheet.create({
  key: {
    flexGrow: 1,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 92,
    padding: 14,
    borderRadius: 16,
  },
  big: { padding: 16 },
  bigBeside: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    minHeight: 80,
    padding: 12,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: PILL,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 24,
  },
  down: { transform: [{ scale: 0.98 }] },
  pending: { opacity: 0.8 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  pillIcon: { marginStart: -10 },
  label: { flexShrink: 1, fontSize: 15, fontWeight: '600', lineHeight: 18 },
  pillLabel: { fontSize: 13, lineHeight: 15.6 },
  spinner: { position: 'absolute', top: 14, end: 14 },
  pills: { marginTop: 10 },
  folded: { maxHeight: PILL, overflow: 'hidden', paddingEnd: 104 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  more: { position: 'absolute', top: 0, end: 0 },
});
