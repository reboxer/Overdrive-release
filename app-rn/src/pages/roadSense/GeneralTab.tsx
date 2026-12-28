// Shared: RoadSense → General: the master switch, detection, calibration and the overlay.
import React from 'react';
import { tr } from '@i18n/useT';
import StatusBadge from '@components/feedback/StatusBadge';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { toMultiplier } from './config';
import { Gated, percent, SavedSliderRow } from './parts';
import {
  change,
  say,
  setEnabled,
  setOverlay,
  useRoadSense,
} from './roadSenseStore';
import {
  ActivityIcon,
  MonitorIcon,
  PenLineIcon,
  RoadIcon,
} from '@components/icons/lucide';

export default function GeneralTab() {
  const c = useRoadSense(s => s.config);
  const off = !c.enabled;
  return (
    <>
      <WCard
        icon={RoadIcon}
        title={say('master_title')}
        headerEnd={
          <StatusBadge
            state={off ? 'inactive' : 'active'}
            text={tr(off ? 'status.off' : 'status.on')}
          />
        }
      >
        <SwitchRow
          last
          name={say('master_enable')}
          desc={say('master_enable_desc')}
          value={c.enabled}
          onChange={setEnabled}
        />
      </WCard>
      <Gated on={c.enabled}>
        <WCard icon={ActivityIcon} title={say('detect_title')}>
          <SavedSliderRow
            last
            text={say('detect_sensitivity')}
            desc={say('detect_sensitivity_desc')}
            value={c.sensitivity}
            range={[0, 100, 5]}
            format={percent}
            ends={[
              say('detect_sensitivity_min'),
              say('detect_sensitivity_max'),
            ]}
            disabled={off}
            onSave={sensitivity =>
              change(
                'roadSense',
                { sensitivity },
                { detectionSensitivity: toMultiplier(sensitivity) },
              )
            }
          />
        </WCard>
        <WCard icon={PenLineIcon} title={say('calibration_title')}>
          <SwitchRow
            last
            name={say('calibration_enable')}
            desc={say('calibration_enable_desc')}
            value={c.calibration}
            disabled={off}
            onChange={calibration =>
              change(
                'roadSense',
                { calibration },
                { calibrationMode: calibration },
              )
            }
          />
        </WCard>
        <WCard icon={MonitorIcon} title={say('overlay_title')}>
          <SwitchRow
            last
            name={say('overlay_show')}
            desc={say('overlay_show_desc')}
            value={c.overlay}
            disabled={off}
            onChange={setOverlay}
          />
        </WCard>
      </Gated>
    </>
  );
}
