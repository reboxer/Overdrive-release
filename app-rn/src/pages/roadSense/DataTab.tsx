// Shared: RoadSense → Data: sharing hazards with other drivers, and deleting what is stored.
import React, { useState } from 'react';
import { useStateFor } from '@hooks/useStateFor';
import { roadSenseApi } from '@api/endpoints/roadSense';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import FormField from '@components/forms/FormField';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { Gated } from './parts';
import { change, say, useRoadSense } from './roadSenseStore';
import { CloudIcon, DatabaseIcon } from '@components/icons/lucide';

function DeleteRow({
  where,
  off,
  last,
}: {
  where: 'local' | 'cloud';
  off: boolean;
  last?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    const sure = await confirmDialog({
      title: say(`delete_${where}_title`),
      body: say(`confirm_delete_${where}`),
      confirmLabel: say(`delete_${where}_btn`),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!sure) return;
    setBusy(true);
    const reply = await (where === 'local'
      ? roadSenseApi.deleteLocal()
      : roadSenseApi.deleteCloud()
    ).catch(() => null);
    setBusy(false);
    if (reply?.success) showToast(say(`delete_${where}_done`), 'success');
    else showToast(say('delete_failed'), 'error');
  };
  return (
    <SettingRow
      last={last}
      name={say(`delete_${where}_title`)}
      desc={[say(`delete_${where}_desc`)]}
      control={
        <WButton
          danger
          label={say(`delete_${where}_btn`)}
          disabled={off || busy}
          onPress={remove}
        />
      }
    />
  );
}

export default function DataTab() {
  const c = useRoadSense(s => s.config);
  const [url, setUrl] = useStateFor(c.workerUrl, () => c.workerUrl);
  const off = !c.enabled;
  const saveUrl = () => {
    const workerUrl = url.trim();
    if (workerUrl !== c.workerUrl)
      change('roadSense', { workerUrl }, { syncWorkerUrl: workerUrl });
  };
  return (
    <Gated on={c.enabled}>
      <WCard icon={CloudIcon} title={say('crowd_title')}>
        <InfoNote text={say('crowd_note')} />
        <SwitchRow
          name={say('crowd_upload')}
          desc={say('crowd_upload_desc')}
          value={c.crowdUpload}
          disabled={off}
          onChange={crowdUpload =>
            change('roadSense', { crowdUpload }, { crowdUpload })
          }
        />
        <SwitchRow
          name={say('crowd_download')}
          desc={say('crowd_download_desc')}
          value={c.crowdDownload}
          disabled={off}
          onChange={crowdDownload =>
            change('roadSense', { crowdDownload }, { crowdDownload })
          }
        />
        <SettingRow
          last
          name={say('crowd_worker_url')}
          desc={say('crowd_worker_url_desc')}
        >
          <FormField
            name={say('crowd_worker_url')}
            value={url}
            onChangeText={setUrl}
            onBlur={saveUrl}
            keyboardType="url"
            placeholder="https://roadsense.example.workers.dev"
            disabled={off}
          />
        </SettingRow>
      </WCard>
      <WCard icon={DatabaseIcon} title={say('data_title')}>
        <DeleteRow where="local" off={off} />
        <DeleteRow where="cloud" off={off} last />
      </WCard>
    </Gated>
  );
}
