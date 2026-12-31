// Shared: place names on clips.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import WCard from '@components/cards/WCard';
import { tr } from '@i18n/useT';
import { SwitchRow } from '@components/rows/controlRows';
import { geocoding } from '../survGeneral';
import { useSurv } from '../survStore';
import { MapPinIcon } from '@components/icons/lucide';

export function GeoCard() {
  const { geo, hydrated } = useSurv(
    useShallow(s => ({ geo: s.geo, hydrated: s.hydrated })),
  );
  const locked = !hydrated || geo.busy;
  return (
    <WCard icon={MapPinIcon} title={tr('surveillance.geocoding_title')}>
      <SwitchRow
        mark="geo.enabled"
        name={tr('surveillance.geocoding_enabled_name')}
        desc={tr('surveillance.geocoding_enabled_desc')}
        value={geo.enabled}
        disabled={locked}
        onChange={v => geocoding.toggleEnabled(v)}
      />
      <SwitchRow
        mark="geo.online"
        name={tr('surveillance.geocoding_online_name')}
        desc={tr('surveillance.geocoding_online_desc')}
        value={geo.allowOnline}
        disabled={locked || !geo.enabled}
        onChange={v => geocoding.toggleOnline(v)}
      />
      <SettingRow
        stack
        mark="geo.url"
        name={tr('surveillance.geocoding_custom_url_name')}
        desc={tr('surveillance.geocoding_custom_url_desc')}
        control={
          <TextInputField
            keyboardType="url"
            value={geo.url}
            placeholder="https://nominatim.example.com"
            disabled={locked || !geo.enabled}
            onCommit={v => {
              geocoding.setUrl(v);
              geocoding.saveUrl();
            }}
          />
        }
      />
      <SwitchRow
        last
        mark="geo.embed"
        name={tr('surveillance.geocoding_embed_location_name')}
        desc={tr('surveillance.geocoding_embed_location_desc')}
        value={geo.embedLocation}
        disabled={locked}
        onChange={geocoding.toggleEmbed}
      />
    </WCard>
  );
}
