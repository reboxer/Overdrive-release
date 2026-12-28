// Shared: the size of the driver's screen, shared with the map and the blind-spot view.
import React from 'react';
import { change } from '@api/queries';
import { useRead } from '@hooks/useRead';
import {
  CLUSTER_SIZES,
  getClusterSize,
  saveClusterSize,
} from '@api/endpoints/keymap';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { SelectRow } from '@components/rows/controlRows';

const NAMES: Record<number, string> = { 31: '1025', 30: '123', 29: '88' };

const SIZE = ['clusterSize'];

export default function ClusterSizeRow() {
  const { data: size } = useRead(SIZE, getClusterSize);
  const save = async (next: number) => {
    const ok = await change<number>(
      SIZE,
      () => next,
      async () => {
        await saveClusterSize(next);
        return true;
      },
    );
    if (ok) showToast(tr('road_sense.saved'), 'success');
    else showToast(tr('road_sense.save_failed'), 'error');
  };
  return (
    <SelectRow
      last
      name={tr('road_sense.map_cluster_layout')}
      desc={tr('road_sense.map_cluster_layout_desc')}
      disabled={size === null}
      options={CLUSTER_SIZES.map(s => ({
        value: s,
        label: tr(`road_sense.bs_layout_${NAMES[s]}`),
      }))}
      value={size ?? 31}
      onChange={save}
    />
  );
}
