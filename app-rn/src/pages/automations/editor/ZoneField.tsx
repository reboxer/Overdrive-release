// Shared: choosing a Safe Location, or making one on the spot.
import React, { useEffect } from 'react';
import { useRead } from '@hooks/useRead';
import { createZone, getZones, type Zones } from '@api/endpoints/safeLocations';
import { queries } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { formDialog } from '@components/dialog/formDialog';
import FormField from '@components/forms/FormField';
import SettingHint from '@components/rows/SettingHint';
import { missing, withCurrent } from '@features/automations/rules/schema';
import Field, { Select, type FieldProps } from './fields';

const say = (key: string) => tr(`automation.zone_${key}`);
const NEW = '__new__';
const ZONES = ['zones'];

/** What is wrong with it, or the zone. */
function read(v: { name: string; lat: string; lng: string; radius: string }) {
  const name = v.name.trim();
  const lat = parseFloat(v.lat);
  const lng = parseFloat(v.lng);
  const radiusM = parseInt(v.radius, 10);
  if (!name) return say('err_name');
  const onEarth = Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (!onEarth || (lat === 0 && lng === 0)) return say('err_coords');
  if (!(radiusM >= 15 && radiusM <= 5000)) return say('err_radius');
  return { name, lat, lng, radiusM };
}

async function askZone(here: Zones['here']): Promise<string | null> {
  let made: string | null = null;
  await formDialog({
    title: say('new').replace(/^\+\s*/, ''),
    confirmLabel: say('save'),
    initial: {
      name: '',
      lat: String(here?.lat ?? ''),
      lng: String(here?.lng ?? ''),
      radius: '100',
    },
    render: (v, change) => (
      <>
        <FormField
          autoFocus
          maxLength={40}
          label={say('name')}
          value={v.name}
          onChangeText={name => change({ name })}
        />
        <FormField
          label={say('lat')}
          placeholder="12.971599"
          value={v.lat}
          onChangeText={lat => change({ lat })}
        />
        <FormField
          label={say('lng')}
          placeholder="77.594566"
          value={v.lng}
          onChangeText={lng => change({ lng })}
        />
        <FormField
          keyboardType="numeric"
          label={say('radius')}
          value={v.radius}
          onChangeText={radius => change({ radius })}
        />
      </>
    ),
    submit: async v => {
      const zone = read(v);
      if (typeof zone === 'string') {
        showToast(zone, 'error');
        return false;
      }
      try {
        made = await createZone(zone);
        return true;
      } catch (e) {
        showToast((e as Error).message || say('err_save'), 'error');
        return false;
      }
    },
  });
  return made;
}

export default function ZoneField({ spec, value, onChange }: FieldProps) {
  /** Null while loading; false when the car can't list them, and a name can still be typed. */
  const { data, failed } = useRead(ZONES, getZones);
  const zones = data ?? (failed ? false : null);
  const add = async () => {
    const name = await askZone(zones ? zones.here : undefined);
    if (name === null) return;
    queries.setQueryData<Zones>(
      ZONES,
      z => z && { ...z, names: [...z.names, name] },
    );
    onChange(name);
  };
  // Outside every zone is what an empty one means.
  useEffect(() => {
    if (zones && !value) onChange('none');
    // Once, when the list is in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!zones]);
  const listed = (zones ? zones.names : []).map(n => ({ value: n, label: n }));
  return (
    <>
      {zones === false ? (
        <Field spec={spec} value={value} onChange={onChange} />
      ) : (
        <Select
          label={spec.label}
          options={[
            ...withCurrent(
              [...listed, { value: 'none', label: say('none') }],
              value,
              missing,
            ),
            { value: NEW, label: say('new') },
          ]}
          value={value}
          onChange={v => (v === NEW ? add() : onChange(v))}
        />
      )}
      <SettingHint text={say('hint')} />
    </>
  );
}
