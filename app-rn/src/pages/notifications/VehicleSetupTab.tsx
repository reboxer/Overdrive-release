// Shared: the Vehicle setup tab: which side the driver sits on, and the tyre limits.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  getDriveSide,
  saveDriveSide,
  type DriveSide,
} from '@api/endpoints/tyreLimits';
import { change, queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import ChoiceCards from '@components/forms/ChoiceCards';
import { SettingDesc } from '@components/rows/SettingRow';
import WCard from '@components/cards/WCard';
import { askedToSignIn, useSignInGate } from '@auth/signInGate';
import TyreLimitsCard from './tyres/TyreLimitsCard';
import { CarIcon } from '@components/icons/lucide';

const SIDE = ['driveSide'];
const readSide = () =>
  getDriveSide().catch(e => {
    if (!askedToSignIn(e)) showToast(tr('notif.drive_load_failed'), 'error');
    throw e;
  });

function DriveSideCard() {
  /** null: not known, neither is marked. */
  const { data: side, reading } = useRead(SIDE, readSide);
  const [busy, setBusy] = useState(false);
  const pick = async (next: DriveSide) => {
    if (next === side) return;
    setBusy(true);
    // Neither may have been marked before.
    if (!side) queries.setQueryData(SIDE, next);
    const ok = await change<DriveSide>(
      SIDE,
      () => next,
      () => saveDriveSide(next).then(() => true),
    );
    setBusy(false);
    if (ok) showToast(tr('notif.drive_saved'), 'success');
    else if (!useSignInGate.getState().needed)
      showToast(tr('notif.drive_save_failed'), 'error');
  };
  return (
    <WCard icon={CarIcon} title={tr('notif.vehicle_layout')}>
      <SettingDesc text={tr('notif.vehicle_layout_sub')} />
      <View style={styles.choices}>
        <ChoiceCards<DriveSide>
          options={(['lhd', 'rhd'] as const).map(value => ({
            value,
            label: tr(`notif.drive_${value}`),
            desc: tr(`notif.drive_${value}_sub`),
          }))}
          value={side}
          disabled={busy || (!side && reading)}
          onChange={pick}
        />
      </View>
    </WCard>
  );
}

export default function VehicleSetupTab() {
  return (
    <>
      <DriveSideCard />
      <TyreLimitsCard />
    </>
  );
}

const styles = StyleSheet.create({ choices: { marginTop: 14 } });
