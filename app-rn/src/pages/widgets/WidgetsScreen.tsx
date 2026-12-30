// Shared: the glass widgets that float over the car's screen: which ones, where and how they look (widgets.html).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { useOnFocus } from '@hooks/useOnFocus';
import { getTyreLimits } from '@api/endpoints/tyreLimits';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { useRead } from '@hooks/useRead';
import LoadFailed from '@components/feedback/LoadFailed';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import Slider from '@components/forms/Slider';
import StatusBadge from '@components/feedback/StatusBadge';
import TabbedPage from '@components/layout/TabbedPage';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import { Arrow, PlainNote, RadioChips } from './parts';
import {
  arrange,
  CATALOG,
  change,
  load,
  move,
  pick,
  resetArrangement,
  setEnabled,
  stopFollowing,
  followArranging,
  useWidgets,
  type WidgetsConfig,
} from './widgetsStore';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CarIcon,
  LayoutDashboardIcon,
  MonitorIcon,
  SquareCheckBigIcon,
} from '@components/icons/lucide';

const ICON = {
  widgets: LayoutDashboardIcon,
  screen: MonitorIcon,
  list: SquareCheckBigIcon,
  shortcuts:
    '<circle cx="12" cy="12" r="9"/><path d="M12 7.5c.5 2.6 1.4 3.5 4 4-2.6.5-3.5 1.4-4 4-.5-2.6-1.4-3.5-4-4 2.6-.5 3.5-1.4 4-4z"/>',
  place: '<path d="M12 2v20M2 12h20"/><circle cx="12" cy="12" r="4"/>',
  car: CarIcon,
  up: ArrowUpIcon,
  down: ArrowDownIcon,
};
const UNITS = { kpa: 'kPa', psi: 'psi', bar: 'bar' };

const say = (key: string) => tr(`widgets.${key}`);
const options = (prefix: string, values: string[]) =>
  values.map(value => ({
    value,
    label: say(prefix + value.replace('-', '_')),
  }));

type Flag = {
  [K in keyof WidgetsConfig]: WidgetsConfig[K] extends boolean ? K : never;
}[keyof WidgetsConfig];

function FlagRow({
  flag,
  text,
  desc,
  last,
}: {
  flag: Flag;
  text: string;
  desc?: boolean;
  last?: boolean;
}) {
  const on = useWidgets(s => s.config[flag]);
  return (
    <SwitchRow
      name={say(text)}
      desc={desc ? [say(`${text}_desc`)] : []}
      last={last}
      value={on}
      onChange={v => change(flag, v)}
    />
  );
}

function ChoiceRow({
  field,
  text,
  choices,
}: {
  field: 'position' | 'theme' | 'motors';
  text: string;
  choices: { value: string; label: string }[];
}) {
  const value = useWidgets(s => s.config[field]);
  return (
    <SelectRow
      name={say(text)}
      desc={[say(`${text}_desc`)]}
      options={choices}
      value={value}
      onChange={v => change(field, v)}
    />
  );
}

/** `scale` and `tint` are kept as fractions and shown in percent. */
function SliderRow({
  field,
  text,
  desc,
  ...range
}: {
  field: 'offsetX' | 'offsetY' | 'scale' | 'tint';
  text: string;
  desc?: boolean;
  min: number;
  max: number;
  step: number;
}) {
  const percent = field === 'scale' || field === 'tint';
  const saved = useWidgets(s => s.config[field]);
  const value = percent ? Math.round(saved * 100) : saved;
  return (
    <SettingRow
      name={say(text)}
      desc={desc ? [say(`${text}_desc`)] : []}
      control={
        <Slider
          {...range}
          value={value}
          label={percent ? `${value}%` : `${value} dp`}
          onChange={v => change(field, percent ? v / 100 : v)}
        />
      }
    />
  );
}

function MainCard() {
  const { on, switching } = useWidgets(
    useShallow(s => ({
      on: s.config.enabled,
      switching: s.switching,
    })),
  );
  return (
    <WCard
      icon={ICON.widgets}
      title={say('master_title')}
      headerEnd={
        <StatusBadge
          state={on ? 'active' : 'inactive'}
          text={tr(on ? 'status.on' : 'status.off')}
        />
      }
    >
      <View style={styles.rows}>
        <SwitchRow
          last
          name={say('master_enable')}
          desc={say('master_enable_desc')}
          value={on}
          disabled={switching}
          onChange={setEnabled}
        />
      </View>
    </WCard>
  );
}

function ListCard() {
  const t = usePageColors();
  const chosen = useWidgets(s => s.config.widgets);
  const rows = [...chosen, ...CATALOG.filter(id => !chosen.includes(id))];
  return (
    <WCard icon={ICON.list} title={say('list_title')}>
      {rows.map((id, i) => {
        const at = chosen.indexOf(id);
        const name = say(`w_${id}`);
        return (
          <View
            key={id}
            style={[
              styles.row,
              i === 0 && styles.first,
              i < rows.length - 1 && [
                styles.line,
                { borderBottomColor: t.hairline },
              ],
            ]}
          >
            <Toggle label={name} value={at >= 0} onChange={v => pick(id, v)} />
            <View style={styles.info}>
              <Text
                style={[
                  styles.name,
                  { color: t.onSurface, fontSize: sizes.fs.body },
                ]}
              >
                {name}
              </Text>
              <SettingDesc narrow text={say(`w_${id}_desc`)} />
            </View>
            <View style={styles.order}>
              <Arrow
                icon={ICON.up}
                label={`${name}: ${say('move_up')}`}
                disabled={at <= 0}
                onPress={() => move(id, -1)}
              />
              <Arrow
                icon={ICON.down}
                label={`${name}: ${say('move_down')}`}
                disabled={at < 0 || at === chosen.length - 1}
                onPress={() => move(id, 1)}
              />
            </View>
          </View>
        );
      })}
      <PlainNote text={say('list_note')} />
    </WCard>
  );
}

function PlacementCard() {
  const arranged = useWidgets(s => s.arranged);
  return (
    <WCard icon={ICON.place} title={say('placement_title')}>
      <View style={styles.rows}>
        <SettingRow
          name={say('arrange')}
          desc={[say('arrange_desc'), arranged && say('arranged_note')]}
          control={
            <View style={styles.order}>
              {arranged && (
                <WButton
                  secondary
                  label={say('arrange_reset')}
                  onPress={resetArrangement}
                />
              )}
              <WButton
                secondary
                label={say('arrange_open')}
                onPress={arrange}
              />
            </View>
          }
        />
        <ChoiceRow
          field="position"
          text="position"
          choices={options('pos_', [
            'bottom-left',
            'bottom-center',
            'bottom-right',
            'top-left',
            'top-right',
            'left',
            'right',
          ])}
        />
        <SliderRow field="offsetX" text="offset_x" min={0} max={600} step={4} />
        <SliderRow field="offsetY" text="offset_y" min={0} max={600} step={4} />
        <SliderRow field="scale" text="size" min={60} max={130} step={5} />
        <ChoiceRow
          field="theme"
          text="theme"
          choices={options('theme_', ['auto', 'night', 'day'])}
        />
        <SliderRow field="tint" text="tint" desc min={70} max={95} step={1} />
        <FlagRow flag="reduceMotion" text="reduce_motion" desc last />
      </View>
    </WCard>
  );
}

function VehicleCard() {
  const t = usePageColors();
  const navigation = useNavigation();
  const { data, failed } = useRead(['tyreLimits'], getTyreLimits);
  const unit = data && !failed ? UNITS[data.pressureUnit ?? 'kpa'] ?? '' : '';
  return (
    <WCard icon={ICON.car} title={say('vehicle_title')}>
      <View style={styles.rows}>
        <ChoiceRow
          field="motors"
          text="motors"
          choices={[
            { value: 'auto', label: say('motors_auto') },
            { value: 'fwd', label: say('motors_front') },
            { value: 'rwd', label: say('motors_rear') },
            { value: 'awd', label: say('motors_dual') },
          ]}
        />
        <SettingRow
          name={say('units')}
          desc={say('units_desc')}
          control={
            <View style={styles.order}>
              <Text
                style={[
                  styles.name,
                  { color: t.primary, fontSize: sizes.fs.label },
                ]}
              >
                {unit}
              </Text>
              <WButton
                secondary
                label={say('units_change')}
                onPress={() =>
                  navigation.navigate(
                    ...(['notifications', { tab: 'vehicle' }] as never),
                  )
                }
              />
            </View>
          }
        />
        <FlagRow flag="chargingOnlyWhenActive" text="charging_auto" />
        <FlagRow flag="showBlindSpot" text="blind_spot" desc />
        <FlagRow flag="terrain" text="terrain" desc last />
      </View>
    </WCard>
  );
}

function Cards() {
  const mode = useWidgets(s => s.config.mode);
  return (
    <>
      <MainCard />
      <WCard icon={ICON.screen} title={say('where_title')}>
        <RadioChips
          options={[
            { value: 'home', label: say('mode_home') },
            { value: 'global', label: say('mode_global') },
          ]}
          value={mode}
          onChange={v => change('mode', v)}
        />
        <PlainNote text={say('mode_note')} />
      </WCard>
      <ListCard />
      <WCard icon={ICON.shortcuts} title={say('floating_title')}>
        <View style={styles.rows}>
          <FlagRow flag="floatingShortcuts" text="floating" desc last />
        </View>
      </WCard>
      <PlacementCard />
      <VehicleCard />
    </>
  );
}

export default function WidgetsScreen() {
  const { loaded, failed, following } = useWidgets(
    useShallow(s => ({
      loaded: s.loaded,
      failed: s.failed,
      following: s.following,
    })),
  );
  // Read on every visit (the car's screen may have changed it), and until it is in.
  useRead(['widgets'], load, { every: loaded ? false : 5000 });
  useRead(['widgets', 'arranging'], followArranging, {
    every: 3000,
    off: !following,
  });
  useOnFocus(() => stopFollowing);
  return (
    <TabbedPage>
      {failed && <LoadFailed text={say('load_failed')} />}
      {loaded && <Cards />}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  first: { paddingTop: 0 },
  // The card's padding is the space to its first and last row.
  rows: { marginVertical: -16 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  info: { flex: 1, minWidth: 0 },
  name: { fontWeight: '600' },
  order: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
