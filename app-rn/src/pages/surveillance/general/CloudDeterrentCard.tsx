// Shared: flashing the lights or the horn through the cloud.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import SettingRow from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import TimePicker from '@components/forms/TimePicker';
import WCard from '@components/cards/WCard';
import SettingHint from '@components/rows/SettingHint';
import { tr } from '@i18n/useT';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import { deterrent } from '../survGeneral';
import { useSurv } from '../survStore';
import {
  type GeneralLink,
  ICON,
  actionBadge,
  actions,
  CloudWarning,
} from './parts';

export function CloudDeterrentCard({
  onOpen,
}: {
  onOpen: (l: GeneralLink) => void;
}) {
  const c = useSurv(s => s.config);
  const action = c.deterrentAction || 'silent';
  const active = action !== 'silent';
  const startMin = Number.isInteger(c.deterrentScheduleStartMin)
    ? c.deterrentScheduleStartMin
    : 1200;
  const endMin = Number.isInteger(c.deterrentScheduleEndMin)
    ? c.deterrentScheduleEndMin
    : 360;
  return (
    <WCard
      icon={ICON.siren}
      title={tr('surveillance.deterrent_title')}
      headerEnd={
        <StatusBadge
          state={active ? 'active' : 'inactive'}
          text={
            actionBadge()[action] || tr('surveillance.deterrent_silent_badge')
          }
        />
      }
    >
      <SelectRow
        name={tr('surveillance.deterrent_on_motion')}
        desc={tr('surveillance.deterrent_on_motion_desc')}
        options={actions()}
        value={action}
        onChange={v => deterrent.setAction(v)}
      />
      {active && (
        <>
          <SelectRow
            name={tr('surveillance.deterrent_trigger')}
            desc={tr('surveillance.deterrent_trigger_desc')}
            value={c.deterrentTrigger || 'any'}
            onChange={v => deterrent.setTrigger(v)}
            options={[
              {
                value: 'any',
                label: tr('surveillance.deterrent_trigger_any'),
              },
              {
                value: 'person',
                label: tr('surveillance.deterrent_trigger_person'),
              },
              {
                value: 'person_or_vehicle',
                label: tr('surveillance.deterrent_trigger_person_vehicle'),
              },
            ]}
          />
          <SelectRow
            name={tr('surveillance.deterrent_zone')}
            desc={tr('surveillance.deterrent_zone_desc')}
            value={c.deterrentZone || 'follow'}
            onChange={v => deterrent.setZone(v)}
            options={[
              {
                value: 'follow',
                label: tr('surveillance.deterrent_zone_follow'),
              },
              { value: 'close', label: tr('surveillance.det_close') },
              { value: 'normal', label: tr('surveillance.det_normal') },
              { value: 'extended', label: tr('surveillance.det_extended') },
            ]}
          />
          <SwitchRow
            name={tr('surveillance.deterrent_schedule')}
            desc={tr('surveillance.deterrent_schedule_desc')}
            value={c.deterrentScheduleEnabled === true}
            onChange={v =>
              deterrent.setSchedule({ deterrentScheduleEnabled: v })
            }
          />
          {c.deterrentScheduleEnabled === true && (
            <SettingRow
              name={tr('surveillance.deterrent_schedule_hours')}
              control={
                <View style={styles.times}>
                  <TimePicker
                    label={tr('surveillance.deterrent_schedule_start_aria')}
                    everyMinute
                    hour={Math.floor(startMin / 60)}
                    min={startMin % 60}
                    onChange={(h, m) =>
                      deterrent.setSchedule({
                        deterrentScheduleStartMin: h * 60 + m,
                      })
                    }
                  />
                  <Text>–</Text>
                  <TimePicker
                    label={tr('surveillance.deterrent_schedule_end_aria')}
                    everyMinute
                    hour={Math.floor(endMin / 60)}
                    min={endMin % 60}
                    onChange={(h, m) =>
                      deterrent.setSchedule({
                        deterrentScheduleEndMin: h * 60 + m,
                      })
                    }
                  />
                </View>
              }
            />
          )}
        </>
      )}
      <SettingHint text={tr('surveillance.deterrent_hint_v2')} />
      {active && !c.bydCloudEnabled && (
        <CloudWarning
          text={tr('surveillance.deterrent_warning_v2')}
          link={tr('surveillance.deterrent_warning_link')}
          onOpen={() => onOpen('bydCloud')}
        />
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  times: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
});
