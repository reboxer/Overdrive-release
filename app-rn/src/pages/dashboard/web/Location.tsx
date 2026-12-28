// Browser: the Dashboard's map, and the way to the car.
import React from 'react';
import { useIsFocused } from '@react-navigation/native';
import { tr } from '@i18n/useT';
import { directions, FollowMap } from '@features/carMap/LocationCard';
import { useCarMap } from '@features/carMap/useCarMap';
import { statusForMap, useDash } from './dashStore';
import { Ico } from './parts';
import { SendIcon } from '@components/icons/lucide';

export default function Location({ head }: { head: React.ReactNode }) {
  const focused = useIsFocused();
  const ready = useDash(s => s.status !== null);
  const map = useCarMap(focused && ready, statusForMap);
  return (
    <>
      <div className="db-map">
        <FollowMap map={map} bare={false} />
      </div>
      {head}
      <button
        type="button"
        className="db-go"
        onClick={() => {
          const g = useDash.getState().status?.gps;
          directions(g?.hasLocation ? [g.lat!, g.lng!] : null);
        }}
      >
        <Ico d={SendIcon} size={18} />
        {tr('dashboard.directions')}
      </button>
    </>
  );
}
