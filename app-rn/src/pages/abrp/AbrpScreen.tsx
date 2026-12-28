// Shared: live data for the route planner (ABRP): the vehicle as it was last sent, the settings, and the token.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStateFor } from '@hooks/useStateFor';
import type { AbrpConfig, AbrpTelemetry } from '@api/endpoints/abrp';
import { clockTime } from '@i18n/dateText';
import { interval } from '@i18n/interval';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { distText, speedText, useCarUnits } from '@hooks/useCarUnits';
import ChoiceCards from '@components/forms/ChoiceCards';
import FormField, { FormGroup } from '@components/forms/FormField';
import InfoBox from '@components/feedback/InfoBox';
import InfoNote from '@components/feedback/InfoNote';
import SliderField from '@components/forms/SliderField';
import StatusLine from '@components/rows/StatusLine';
import TabbedPage from '@components/layout/TabbedPage';
import { useWebTokens } from '@theme/webTokens';
import ValueTable from '@components/rows/ValueTable';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useSavedTab } from '@hooks/savedTab';
import { SwitchRow } from '@components/rows/controlRows';
import ProgressBar from '@components/feedback/ProgressBar';
import { useAbrp, type Abrp } from './useAbrp';
import {
  ActivityIcon,
  CarIcon,
  DropletIcon,
  KeyIcon,
  TabletIcon,
} from '@components/icons/lucide';

const say = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`abrp.${key}`, vars);
const TABS = ['status', 'token', 'telemetry'] as const;
type TabId = (typeof TABS)[number];

/** A number with its unit, or dashes. */
const val = (n: number | undefined | null, unit: string, d = 1) =>
  `${n == null ? '--' : n.toFixed(d)}${unit}`;

function VehicleCard({ data = {} }: { data?: AbrpTelemetry }) {
  const t = useWebTokens();
  const units = useCarUnits();
  const known = data.soc != null || data.utc != null;
  const state = data.is_charging
    ? { text: say('charging'), color: t.primary }
    : data.is_parked
    ? { text: say('parked'), color: t.onSurfaceVariant }
    : { text: say('driving'), color: t.online };
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const strong = { color: t.onSurface, fontWeight: '600' as const };
  const side: [string, string?][] = [
    [val(data.power, ' kW')],
    [data.speed == null ? '--' : speedText(data.speed, units)],
    [val(data.ext_temp, ' °C'), say('temp_ext')],
    [val(data.batt_temp, ' °C'), say('temp_battery')],
  ];
  return (
    <WCard
      icon={CarIcon}
      title={say('vehicle')}
      headerEnd={
        <Text style={[styles.bold, small, known && { color: state.color }]}>
          {known ? state.text : '--'}
        </Text>
      }
    >
      <View style={styles.vehicle}>
        <View style={styles.flex}>
          <Text style={[styles.soc, { color: t.onSurface }]}>
            {val(data.soc, '%')}
          </Text>
          <Text style={small}>{say('state_of_charge')}</Text>
        </View>
        <View style={styles.side}>
          {side.map(([value, name], i) => (
            <Text key={i} style={small}>
              <Text style={strong}>{value}</Text>
              {name && ` ${name}`}
            </Text>
          ))}
        </View>
      </View>
      <ProgressBar percent={data.soc ?? 0} style={styles.bar} />
      <View style={styles.foot}>
        <Text style={small}>
          {data.odometer == null ? '--' : distText(data.odometer, units)}
        </Text>
        {!!data.is_charging && (
          <Text style={[small, { color: t.primary }]}>
            {say(data.is_dcfc ? 'dc_fast_charging' : 'charging')}
          </Text>
        )}
        <Text style={small}>
          {data.soh == null
            ? say('soh_unknown')
            : say('soh_value', { value: data.soh.toFixed(1) })}
        </Text>
      </View>
    </WCard>
  );
}

function ServiceCard({ config, status, saving, save }: Abrp) {
  return (
    <WCard icon={ActivityIcon} title={say('service_control')}>
      <SwitchRow
        last
        name={say('enable_label')}
        desc={say('enable_desc')}
        value={!!config?.enabled}
        disabled={!config || saving}
        onChange={enabled => save({ enabled })}
      />
      <InfoBox
        rows={[
          {
            label: say('status_label'),
            value: say(status?.running ? 'connected' : 'disconnected'),
          },
          {
            label: say('last_upload'),
            value: status?.lastUploadTime
              ? clockTime(status.lastUploadTime)
              : say('never'),
          },
          {
            label: say('uploads'),
            value: say('upload_count', {
              total: status?.totalUploads ?? 0,
              failed: status?.failedUploads ?? 0,
            }),
          },
        ]}
      />
    </WCard>
  );
}

/** The sliders move here first and are saved when let go. */
function SendingCards({ config, status, saving, save }: Abrp) {
  const [draft, setDraft] = useStateFor<AbrpConfig>(config, () => ({}));
  const c = { ...config, ...draft };
  const min = c.min_interval_seconds || 5;
  const max = c.max_interval_seconds || 120;
  const grace = c.app_grace_seconds ?? 90;
  const off = !config || saving;
  const slide = (
    key: 'min_interval_seconds' | 'max_interval_seconds' | 'app_grace_seconds',
  ) => ({
    disabled: off,
    onChange: (v: number) => setDraft(d => ({ ...d, [key]: v })),
    onRelease: (v: number) => {
      const next = { min_interval_seconds: min, max_interval_seconds: max };
      if (key === 'app_grace_seconds') return save({ [key]: v });
      next[key] = v;
      next.max_interval_seconds = Math.max(
        next.max_interval_seconds,
        next.min_interval_seconds,
      );
      return save(next);
    },
  });
  const appKey = {
    foreground: 'app_state_foreground',
    background: 'app_state_background',
    'not running': 'app_state_not_running',
  }[status?.abrp_app_state ?? ''];
  return (
    <>
      <WCard icon={DropletIcon} title={say('data_saving')}>
        <SwitchRow
          last
          name={say('change_only')}
          desc={say('change_only_desc')}
          value={!!config && c.change_only !== false}
          disabled={off}
          onChange={change_only => save({ change_only })}
        />
        <SliderField
          label={say('min_interval')}
          text={interval(min)}
          value={min}
          min={1}
          max={30}
          {...slide('min_interval_seconds')}
        />
        <SliderField
          label={say('max_interval')}
          text={interval(max)}
          value={max}
          min={30}
          max={1800}
          step={30}
          {...slide('max_interval_seconds')}
        />
      </WCard>
      <WCard icon={TabletIcon} title={say('app_gate')}>
        <SwitchRow
          last
          name={say('gate_on_app')}
          desc={say('gate_on_app_desc')}
          value={!!c.gate_on_app}
          disabled={off}
          onChange={gate_on_app => save({ gate_on_app })}
        />
        {c.gate_on_app && (
          <>
            <FormGroup label={say('app_mode')}>
              <ChoiceCards
                options={(['foreground', 'running'] as const).map(value => ({
                  value,
                  label: say(`app_mode_${value}`),
                }))}
                value={c.app_active_mode ?? 'foreground'}
                disabled={off}
                onChange={app_active_mode => save({ app_active_mode })}
              />
            </FormGroup>
            <SliderField
              label={say('app_grace')}
              text={interval(grace)}
              value={grace}
              min={0}
              max={600}
              step={10}
              {...slide('app_grace_seconds')}
            />
            <InfoBox
              rows={[
                {
                  label: say('app_status'),
                  value:
                    status?.appGate && status.abrp_app_state
                      ? (appKey ? say(appKey) : status.abrp_app_state) +
                        (status.abrp_app_active ? ' ✓' : '')
                      : '--',
                },
              ]}
            />
          </>
        )}
      </WCard>
    </>
  );
}

function TokenCard({ config, saving, message, saveToken, removeToken }: Abrp) {
  const t = useWebTokens();
  const [token, setToken] = useState('');
  const [changing, setChanging] = useState(false);
  const stored = config?.user_token;
  const save = async () => {
    if (!(await saveToken(token))) return;
    setToken('');
    setChanging(false);
  };
  return (
    <WCard icon={KeyIcon} title={say('card_token')}>
      {stored && !changing ? (
        <>
          <Text
            style={[
              styles.token,
              {
                color: t.onSurface,
                backgroundColor: t.cssWell,
                fontSize: sizes.fs.body,
              },
            ]}
          >
            {stored}
          </Text>
          <View style={styles.buttons}>
            <WButton
              secondary
              label={tr('common.edit')}
              disabled={saving}
              onPress={() => setChanging(true)}
            />
            <WButton
              danger
              label={tr('common.delete')}
              disabled={saving}
              onPress={removeToken}
            />
          </View>
        </>
      ) : (
        <>
          <FormField
            secret
            name={say('card_token')}
            placeholder={say('token_placeholder')}
            autoComplete="off"
            value={token}
            disabled={saving}
            onChangeText={setToken}
          />
          <View style={styles.buttons}>
            <WButton
              label={say('save_test')}
              disabled={saving}
              onPress={save}
            />
            {changing && (
              <WButton
                secondary
                label={tr('common.cancel')}
                disabled={saving}
                onPress={() => setChanging(false)}
              />
            )}
          </View>
        </>
      )}
      <StatusLine message={message} />
    </WCard>
  );
}

function TelemetryCard({ data = {} }: { data?: AbrpTelemetry }) {
  const units = useCarUnits();
  const yesNo = (v?: boolean | number) =>
    v == null ? '--' : tr(v ? 'common.yes' : 'common.no');
  return (
    <WCard icon={ActivityIcon} title={say('live_telemetry')}>
      <ValueTable
        rows={[
          ['utc', data.utc == null ? '--' : clockTime(data.utc * 1000)],
          ['soc', val(data.soc, '%')],
          ['power', val(data.power, ' kW')],
          ['speed', data.speed == null ? '--' : speedText(data.speed, units)],
          ['lat', val(data.lat, '', 6)],
          ['lon', val(data.lon, '', 6)],
          ['is_charging', yesNo(data.is_charging)],
          ['is_dcfc', yesNo(data.is_dcfc)],
          ['is_parked', yesNo(data.is_parked)],
          ['elevation', val(data.elevation, ' m')],
          ['heading', val(data.heading, '°')],
          ['ext_temp', val(data.ext_temp, ' °C')],
          ['batt_temp', val(data.batt_temp, ' °C')],
          [
            'odometer',
            data.odometer == null ? '--' : distText(data.odometer, units, 1),
          ],
          ['soh', val(data.soh, '%')],
          ['capacity', val(data.capacity, ' kWh', 2)],
        ]}
      />
    </WCard>
  );
}

export default function AbrpScreen({ header }: { header: React.ReactNode }) {
  const [tab, , pressTab] = useSavedTab<TabId>('abrp', TABS);
  const abrp = useAbrp();
  const data = abrp.status?.lastTelemetry;
  return (
    <TabbedPage<TabId>
      header={header}
      tabs={TABS.map(id => ({ id, label: say(`tab_${id}`) }))}
      active={tab}
      onChange={pressTab}
    >
      {abrp.failed && <InfoNote warning text={tr('errors.load_failed')} />}
      {tab === 'status' && (
        <>
          <VehicleCard data={data} />
          <ServiceCard {...abrp} />
          <SendingCards {...abrp} />
        </>
      )}
      {tab === 'token' && <TokenCard {...abrp} />}
      {tab === 'telemetry' && <TelemetryCard data={data} />}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '600' },
  vehicle: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  soc: { fontSize: 36, fontWeight: '700', fontVariant: ['tabular-nums'] },
  side: { alignItems: 'flex-end', gap: 6 },
  bar: { marginTop: 16 },
  foot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  token: {
    marginTop: 8,
    padding: 14,
    borderRadius: 8,
    overflow: 'hidden',
    fontFamily: 'monospace',
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
});
