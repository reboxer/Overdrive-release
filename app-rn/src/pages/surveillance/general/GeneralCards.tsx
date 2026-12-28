// Shared: the General tab's cards under the main one: Surveillance Schedule, Parking Intelligence,
// Screen Deterrent, Cloud Deterrent, Impact Detection and Place Tagging.
import React from 'react';
import ParkingSettingsCard from '@features/parking/ParkingSettingsCard';
import type { GeneralLink } from './parts';
import { ScheduleCard } from './ScheduleCard';
import { ScreenDeterrentCard } from './ScreenDeterrentCard';
import { CloudDeterrentCard } from './CloudDeterrentCard';
import { ImpactCard } from './ImpactCard';
import { GeoCard } from './GeoCard';

export default function GeneralCards({
  onOpen,
}: {
  onOpen: (l: GeneralLink) => void;
}) {
  return (
    <>
      <ScheduleCard />
      <ParkingSettingsCard onOpenPage={() => onOpen('parking')} />
      <ScreenDeterrentCard />
      <CloudDeterrentCard onOpen={onOpen} />
      <ImpactCard onOpen={onOpen} />
      <GeoCard />
    </>
  );
}
