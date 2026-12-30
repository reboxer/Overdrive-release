// Shared: which driver-assistance features are turned off every time the car turns on.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import SettingHint from '@components/rows/SettingHint';
import { tr } from '@i18n/useT';
import { assistRows, setDmsMode, toggleAssistOff } from '../survAssist';
import { useSurv } from '../survStore';

export default function AssistRows() {
  const { c, hydrated } = useSurv(
    useShallow(s => ({ c: s.config, hydrated: s.hydrated })),
  );
  const { title, rows, dmsMode, note } = assistRows(c);
  return (
    <View>
      {title && <SettingHint text={title} />}
      {rows.map(({ control, works, name, desc }) => (
        <View key={control} style={!works && styles.unavailable}>
          <SwitchRow
            mark={`assist.${control}`}
            name={name}
            desc={[desc]}
            value={c.assistOff[control] === true}
            disabled={!works || !hydrated}
            onChange={v => toggleAssistOff(control, v)}
          />
          {control === 'dms' && dmsMode && (
            <SelectRow
              mark="assist.dmsMode"
              name={tr('surveillance.assist_off_dms_mode')}
              desc={tr('surveillance.assist_off_dms_mode_desc')}
              value={c.assistOff.dmsMode}
              disabled={!hydrated}
              onChange={setDmsMode}
              options={(['all', 'distraction'] as const).map(value => ({
                value,
                label: tr(`surveillance.assist_off_dms_mode_${value}`),
              }))}
            />
          )}
        </View>
      ))}
      {note && <SettingHint text={note} />}
    </View>
  );
}

const styles = StyleSheet.create({ unavailable: { opacity: 0.6 } });
