// Shared: RoadSense → Warnings: how, how loud and how early it warns of known hazards.
import React, { useState } from 'react';
import { tr } from '@i18n/useT';
import SettingRow from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { ChoiceRow, SelectRow, SwitchRow } from '@components/rows/controlRows';
import type { Channel, WarnMode } from './config';
import { Gated, percent, SavedSliderRow } from './parts';
import { change, say, testChime, useRoadSense } from './roadSenseStore';
import { TriangleExclamationPointIcon } from '@components/icons/lucide';

const MODES: WarnMode[] = ['visual', 'audio', 'both'];
const CHANNELS: Channel[] = ['navigation', 'media', 'voice', 'alarm'];
const SEVERITIES = [
  ['severityMinor', 'warnSeverityMinor', 'severity_minor'],
  ['severityModerate', 'warnSeverityModerate', 'severity_moderate'],
  ['severitySevere', 'warnSeveritySevere', 'severity_severe'],
] as const;

export default function WarningsTab() {
  const c = useRoadSense(s => s.config);
  const [testing, setTesting] = useState(false);
  const off = !c.enabled;
  const on = c.enabled && c.warnEnabled;
  const test = async () => {
    setTesting(true);
    await testChime();
    setTesting(false);
  };
  return (
    <Gated on={c.enabled}>
      <WCard
        icon={TriangleExclamationPointIcon}
        title={say('warn_title')}
        headerEnd={
          <StatusBadge
            state={on ? 'active' : 'inactive'}
            text={tr(on ? 'status.on' : 'status.off')}
          />
        }
      >
        <SwitchRow
          name={say('warn_enable')}
          desc={say('warn_enable_desc')}
          value={c.warnEnabled}
          disabled={off}
          onChange={warnEnabled =>
            change('roadSense', { warnEnabled }, { warnEnabled })
          }
        />
        <ChoiceRow
          name={say('warn_mode')}
          desc={say('warn_mode_desc')}
          options={MODES.map(m => ({
            value: m,
            label: say(`warn_mode_${m}`),
          }))}
          value={c.warnMode}
          disabled={off}
          onChange={warnMode => change('roadSense', { warnMode }, { warnMode })}
        />
        <SelectRow
          name={say('warn_channel')}
          desc={say('warn_channel_desc')}
          options={CHANNELS.map(m => ({
            value: m,
            label: say(`warn_channel_${m}`),
          }))}
          value={c.warnChannel}
          disabled={off}
          onChange={warnChannel =>
            change(
              'roadSense',
              { warnChannel },
              { warnAudioChannel: warnChannel },
            )
          }
        />
        <SavedSliderRow
          text={say('warn_volume')}
          desc={say('warn_volume_desc')}
          value={c.warnVolume}
          range={[10, 100, 5]}
          format={percent}
          ends={[say('warn_volume_min'), say('warn_volume_max')]}
          disabled={off}
          onSave={warnVolume =>
            change('roadSense', { warnVolume }, { warnAudioVolume: warnVolume })
          }
        />
        <SettingRow
          name={say('warn_test')}
          desc={say('warn_test_desc')}
          control={
            <WButton
              secondary
              label={say('warn_test_btn')}
              disabled={off || testing}
              onPress={test}
            />
          }
        />
        <SavedSliderRow
          text={say('warn_lead')}
          desc={say('warn_lead_desc')}
          value={c.warnLead}
          range={[2, 8, 1]}
          format={n => say('unit_seconds', { n })}
          ends={[say('warn_lead_min'), say('warn_lead_max')]}
          disabled={off}
          onSave={warnLead =>
            change('roadSense', { warnLead }, { warnLeadSeconds: warnLead })
          }
        />
        <SavedSliderRow
          text={say('warn_conf')}
          desc={say('warn_conf_desc')}
          value={c.warnConfidence}
          range={[0, 100, 1]}
          format={percent}
          ends={[say('warn_conf_min'), say('warn_conf_max')]}
          disabled={off}
          onSave={warnConfidence =>
            change(
              'roadSense',
              { warnConfidence },
              { warnConfidenceThreshold: warnConfidence / 100 },
            )
          }
        />
        <SettingRow
          last
          name={say('warn_severity_title')}
          desc={say('warn_severity_desc')}
        />
        {SEVERITIES.map(([field, key, text], i) => (
          <SwitchRow
            key={key}
            last={i === SEVERITIES.length - 1}
            name={say(text)}
            value={c[field]}
            disabled={off}
            onChange={v => change('roadSense', { [field]: v }, { [key]: v })}
          />
        ))}
      </WCard>
    </Gated>
  );
}
