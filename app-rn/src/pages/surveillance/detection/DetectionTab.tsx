// Shared: the Surveillance page's Detection tab (surveillance.html data-tab="detection"): Safe
// Locations, Detection Settings (Apply), Developer (Apply) and the per-camera detection-zone grid.
import React from 'react';
import { useSurv } from '../survStore';
import { SafeLocationsCard } from './SafeLocationsCard';
import { Dimmed } from './parts';
import { DetectionCard, DeveloperCard } from './DetectionCard';
import { ZonesCard } from './ZonesCard';

export default function DetectionTab() {
  const continuous = useSurv(s => s.config.accOffMode === 'continuous');
  return (
    <>
      <SafeLocationsCard />
      <Dimmed on={continuous}>
        <DetectionCard />
      </Dimmed>
      <Dimmed on={continuous}>
        <DeveloperCard />
      </Dimmed>
      <Dimmed on={continuous}>
        <ZonesCard />
      </Dimmed>
    </>
  );
}
