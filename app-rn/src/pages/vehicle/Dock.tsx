// Shared: the tabs under the car, and the open one's controls above them.
import React, { useEffect, useRef } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { GUARDS } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import { useRead } from '@hooks/useRead';
import { isSimple, useUiMode } from '@hooks/uiMode';
import CustomNote from '@components/feedback/CustomNote';
import {
  loadSettings,
  useAutomations,
} from '@features/automations/automationsStore';
import {
  readCap,
  readCurrent,
  readSchedule,
  readV2l,
} from './stores/chargingStore';
import { followCamp, readCamp } from './stores/campStore';
import { HOLDER, useCustoms, useRevealed } from './stores/customStore';
import { readBooking } from './stores/climateStore';
import { readSound } from './stores/commands';
import { readDiag, useDiag } from './stores/diagStore';
import { Adas, Lights } from './panels/driving';
import { Charging } from './panels/charging';
import { Climate } from './panels/climate';
import { Diagnostics, Safety } from './panels/safety';
import { Seats, Windows } from './panels/cabin';
import { Security, Trunk } from './panels/access';
import { Sound, System } from './panels/system';
import { readStepUp } from './stores/stepUpStore';
import { useVehicle } from './stores/vehicleStore';
import { usePageSize } from '@components/layout/pageSize';
import { useTile } from '@theme/surface';
import { SeatFilledIcon, WindowsIcon } from '@components/icons/lineIcons';
import {
  CircleLetterPIcon,
  DoorOpenIcon,
  LightbulbIcon,
  LockIcon,
  RotateCwIcon,
  ShieldCheckIcon,
  SlidersVerticalIcon,
  ThermometerIcon,
  Volume2Icon,
  ZapIcon,
} from '@components/icons/lucide';

const car = sizes.button.height > 48;

const CURRENT_MS = 15000;
const CAMP_MS = 10000;
function ChargingTab() {
  useRead(['vehicle', 'current'], readCurrent, { every: CURRENT_MS });
  useRead(['vehicle', 'camp'], followCamp, { every: CAMP_MS });
  return <Charging />;
}

/** Simple hides these; its note must know when one isn't as delivered. */
async function readHidden() {
  await Promise.all([readCurrent(), readSound()]);
}

interface TabDef {
  id: string;
  icon: LineArt;
  label: string;
  body: React.ComponentType;
  tall?: boolean;
  /** Not in the Simple interface. */
  advanced?: boolean;
  /** Read when it opens. */
  read?: () => unknown;
}
const TABS: TabDef[] = [
  {
    id: 'security',
    icon: LockIcon,
    label: 'vehicle.tab_security',
    body: Security,
  },
  {
    id: 'trunk',
    icon: DoorOpenIcon,
    label: 'vehicle.tab_trunk',
    body: Trunk,
  },
  {
    id: 'climate',
    icon: ThermometerIcon,
    label: 'vehicle.tab_climate',
    body: Climate,
    tall: true,
    read: readBooking,
  },
  {
    id: 'seats',
    icon: SeatFilledIcon,
    label: 'vehicle.tab_seats',
    body: Seats,
  },
  {
    id: 'windows',
    icon: WindowsIcon,
    label: 'vehicle.tab_windows',
    body: Windows,
    tall: true,
  },
  {
    id: 'lights',
    icon: LightbulbIcon,
    label: 'vehicle.tab_lights',
    body: Lights,
  },
  {
    id: 'adas',
    icon: ShieldCheckIcon,
    label: 'vehicle.tab_adas',
    body: Adas,
    advanced: true,
  },
  {
    id: 'charging',
    icon: ZapIcon,
    label: 'vehicle_control.charging_tab',
    body: ChargingTab,
    tall: true,
    read: () => Promise.all([readSchedule(), readCap(), readV2l(), readCamp()]),
  },
  {
    id: 'sound',
    icon: Volume2Icon,
    label: 'vehicle.tab_sound',
    body: Sound,
    advanced: true,
    read: readSound,
  },
  {
    id: 'system',
    icon: RotateCwIcon,
    label: 'vehicle.tab_system',
    body: System,
    advanced: true,
  },
  {
    id: 'safety',
    icon: CircleLetterPIcon,
    label: 'automation.tab_safety',
    body: Safety,
    tall: true,
    read: () => Promise.all([loadSettings(), readStepUp()]),
  },
  {
    id: 'diagnostics',
    icon: SlidersVerticalIcon,
    label: 'vehicle.tab_remote_key_diag',
    body: Diagnostics,
    advanced: true,
    tall: true,
    read: readDiag,
  },
];

function useMarks(): Record<string, boolean> {
  const v = useVehicle(
    useShallow(s => ({
      locked: s.locked,
      lockScope: s.lockScope,
      trunkOpen: s.trunkOpen,
      acOn: s.acOn,
    })),
  );
  const guards = useAutomations(s => s.settings?.guards);
  const diag = useDiag(s => s.diag);
  return {
    security: v.locked === true && v.lockScope === 'vehicle',
    trunk: v.trunkOpen,
    climate: v.acOn,
    safety: !!guards && GUARDS.some(g => !guards[g]),
    diagnostics:
      !!diag && (diag.frameFormat === 'dynamic' || !diag.mcuReadyGate),
  };
}

export default function Dock({
  open,
  toEnd,
  onOpen,
}: {
  open: string | null;
  /** Show the end of the tab: where the climate schedule is. */
  toEnd?: boolean;
  onOpen: (id: string | null) => void;
}) {
  const t = usePageColors();
  const tile = useTile();
  const { width, height } = usePageSize();
  const system = useVehicle(s => s.system);
  const simple = useUiMode(isSimple);
  const newInterface = useUiMode(s => s.newInterface);
  const customs = useCustoms();
  const revealed = useRevealed(s => s.revealed);
  const held = customs.map(c => HOLDER[c]);
  const shown = (x: TabDef) =>
    (x.id !== 'system' || system) &&
    (!simple || !x.advanced || (revealed && held.includes(x.id)));
  const marks = useMarks();
  const panel = useRef<ScrollView>(null);
  const row = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  const tab = TABS.find(x => x.id === open && shown(x));
  const low = height <= 500;

  useEffect(() => {
    TABS.find(x => x.id === open)?.read?.();
    if (open)
      row.current?.scrollTo({
        x: Math.max(0, (places.current[open] ?? 0) - 80),
      });
  }, [open]);
  useEffect(() => {
    if (open === 'system' && !system) onOpen(null);
  }, [open, system, onOpen]);
  useRead(['vehicle', 'hidden'], readHidden, {
    every: CURRENT_MS,
    off: !simple,
  });
  useEffect(() => {
    if (newInterface) readDiag();
  }, [newInterface]);
  const reveal = (show: boolean) => {
    useRevealed.setState({ revealed: show });
    if (show && !held.includes(open ?? '')) onOpen(held[0]);
  };
  const settle = () => {
    if (toEnd) panel.current?.scrollToEnd({ animated: false });
  };

  const Body = tab?.body;
  return (
    <View style={[styles.dock, width <= 768 && styles.edge, tile]}>
      {Body && (
        <ScrollView
          key={open}
          ref={panel}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={settle}
          style={[
            { maxHeight: tab.tall ? (low ? 220 : 390) : low ? 160 : 200 },
            Platform.OS === 'web' &&
              ({
                scrollbarWidth: 'thin',
                scrollbarColor: `${t.outline} transparent`,
              } as object),
          ]}
          contentContainerStyle={styles.panel}
        >
          <Body />
        </ScrollView>
      )}
      <View style={styles.note}>
        <CustomNote
          count={customs.length}
          tabs={TABS.filter(x => held.includes(x.id)).map(x => tr(x.label))}
          shown={revealed}
          onToggle={reveal}
        />
      </View>
      <ScrollView
        ref={row}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[
          styles.tabs,
          !!Body && { borderTopWidth: 1, borderTopColor: t.outlineVariant },
        ]}
        contentContainerStyle={[
          styles.row,
          // As wide as the dock, so the tabs share the room there is.
          { minWidth: Math.min(width, 320) },
        ]}
      >
        {TABS.filter(shown).map(x => {
          const on = x.id === open;
          const color = on ? t.onSecondaryContainer : t.onSurfaceVariant;
          return (
            <Pressable
              key={x.id}
              accessibilityRole="tab"
              accessibilityLabel={tr(x.label)}
              accessibilityState={{ selected: on, expanded: on }}
              onLayout={e => {
                places.current[x.id] = e.nativeEvent.layout.x;
              }}
              onPress={() => onOpen(on ? null : x.id)}
              style={styles.tab}
            >
              <View
                // Drawn anew: Android loses the round corners when the background changes.
                key={on ? 'on' : 'off'}
                style={[
                  styles.chip,
                  on && { backgroundColor: t.secondaryContainer },
                ]}
              >
                <LineIcon icon={x.icon} size={car ? 22 : 20} color={color} />
                {marks[x.id] && (
                  <View
                    style={[
                      styles.mark,
                      {
                        borderColor: t.tile,
                        backgroundColor:
                          x.id === 'safety' ? t.warning : t.primary,
                      },
                    ]}
                  />
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[styles.label, { color: on ? t.onSurface : color }]}
              >
                {tr(x.label)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { borderRadius: 24, overflow: 'hidden' },
  // At the screen's edge.
  edge: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  panel: { paddingVertical: 14, paddingHorizontal: 12 },
  note: { paddingHorizontal: 12, paddingBottom: 8 },
  tabs: { flexGrow: 0 },
  row: {
    flexGrow: 1,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 2,
  },
  tab: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minWidth: car ? 72 : 64,
    minHeight: car ? 56 : 52,
  },
  chip: {
    paddingVertical: car ? 4 : 6,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  mark: {
    position: 'absolute',
    top: 2,
    end: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
  },
  label: { fontSize: sizes.fs.caption, fontWeight: '600' },
});
