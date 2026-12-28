// Shared: the Surveillance page's General tab (surveillance.html data-tab="general"): operating and
// arm modes, ACC-OFF mode, parked power and keep-alive switches, assist-off profile, battery cutoff.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { AssistControl } from '@api/endpoints/surveillance';
import InfoNote from '@components/feedback/InfoNote';
import ModeCards from '@components/forms/ModeCards';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { clamp } from '@lib/values';
import GeneralCards from './general/GeneralCards';
import type { GeneralLink } from './general/parts';
import SettingHint from '@components/rows/SettingHint';
import { tr } from '@i18n/useT';
import { ChoiceRow, SliderRow, SwitchRow } from '@components/rows/controlRows';
import {
  ASSIST_CONTROLS,
  isInert,
  surv,
  useSurv,
  type AccOffMode,
} from './survStore';
import { FilmIcon, SparklesIcon } from '@components/icons/lucide';

const assistText = (): Record<AssistControl, [string, string]> => ({
  cpd: [
    tr('surveillance.assist_off_cpd'),
    tr('surveillance.assist_off_cpd_desc'),
  ],
  lda: [
    tr('surveillance.assist_off_lda'),
    tr('surveillance.assist_off_lda_desc'),
  ],
  elka: [
    tr('surveillance.assist_off_elka'),
    tr('surveillance.assist_off_elka_desc'),
  ],
  dms: [
    tr('surveillance.assist_off_dms'),
    tr('surveillance.assist_off_dms_desc'),
  ],
  slw: [
    tr('surveillance.assist_off_slw'),
    tr('surveillance.assist_off_slw_desc'),
  ],
  whileDriving: [
    tr('surveillance.assist_off_while_driving'),
    tr('surveillance.assist_off_while_driving_desc'),
  ],
});

function AssistOff() {
  const { assistOff, available, dmsAvail, hydrated } = useSurv(
    useShallow(s => ({
      assistOff: s.config.assistOff,
      available: s.config.assistOffAvailable === true,
      dmsAvail: s.config.assistOffDmsAvailable === true,
      hydrated: s.hydrated,
    })),
  );
  // DiLink 5 on another model: only driver monitoring and speed-limit warning apply.
  const dmsOnly = !available && dmsAvail;
  const d50f = (c: AssistControl) => c === 'dms' || c === 'slw';
  return (
    <View>
      <SettingHint
        text={
          dmsOnly
            ? tr('surveillance.assist_off_section_d50f')
            : tr('surveillance.assist_off_section')
        }
      />
      {ASSIST_CONTROLS.filter(c => !dmsOnly || d50f(c)).map(c => {
        const on = available || (dmsOnly && d50f(c));
        const [name, desc] = assistText()[c];
        return (
          <View key={c} style={!on && styles.unavailable}>
            <SwitchRow
              name={name}
              desc={[
                c === 'dms' && dmsOnly
                  ? tr('surveillance.assist_off_dms_desc_d50f')
                  : desc,
              ]}
              value={assistOff[c] === true}
              disabled={!on || !hydrated}
              onChange={v => surv.toggleAssistOff(c, v)}
            />
          </View>
        );
      })}
      {!available && !dmsOnly && (
        <SettingHint text={tr('surveillance.assist_off_unavailable_hint')} />
      )}
    </View>
  );
}

function MainCard() {
  const { c, cameraMode, hydrated, btPending } = useSurv(
    useShallow(s => ({
      c: s.config,
      cameraMode: s.cameraMode,
      hydrated: s.hydrated,
      btPending: s.pending.bluetooth,
    })),
  );
  const inert = isInert(c);
  const wakeOnly = c.keepUsbPowerControl === 'android_wake_only';
  const cloudSupported = c.di5CloudKeepAliveSupported === true;
  const cloudReady =
    c.di5CloudKeepAliveCloudReady === true || c.bydCloudEnabled === true;
  const showDi5Notice =
    cameraMode === 'dilink5' &&
    c.operatingMode === 'onAndOff' &&
    c.di5ParkedKeepAlive !== true;
  const soc = clamp(Number(c.lowSocCutoffPercent) || 0, 0, 30);
  const locked = !hydrated || inert;

  return (
    <WCard>
      <ChoiceRow
        name={tr('surveillance.operating_mode')}
        desc={tr('surveillance.operating_mode_desc')}
        hint={
          inert
            ? tr('surveillance.operating_mode_hint_on_only')
            : tr('surveillance.operating_mode_hint_on_off')
        }
        options={[
          {
            value: 'onAndOff',
            label: tr('surveillance.operating_mode_on_off'),
          },
          {
            value: 'onOnly',
            label: tr('surveillance.operating_mode_on_only'),
          },
        ]}
        value={c.operatingMode}
        disabled={!hydrated}
        onChange={v => surv.setOperatingMode(v)}
      />
      {showDi5Notice && (
        <View style={styles.notice}>
          <InfoNote text={tr('surveillance.di5_sentry_keepalive_note')} />
          <View style={styles.noticeBtn}>
            <WButton
              label={tr('surveillance.di5_sentry_keepalive_enable')}
              disabled={locked}
              onPress={() => surv.toggleDi5ParkedKeepAlive(true)}
            />
          </View>
        </View>
      )}
      {inert && (
        <InfoNote
          text={tr('surveillance.operating_mode_postoff_disabled_note')}
        />
      )}
      <ChoiceRow
        dim={inert}
        name={tr('surveillance.arm_mode')}
        desc={tr('surveillance.arm_mode_desc')}
        hint={
          c.armMode === 'power'
            ? tr('surveillance.arm_hint_power')
            : tr('surveillance.arm_hint_lock')
        }
        options={[
          { value: 'lock', label: tr('surveillance.arm_lock') },
          { value: 'power', label: tr('surveillance.arm_power') },
        ]}
        value={c.armMode}
        disabled={locked}
        onChange={v => surv.setArmMode(v)}
      />
      <SettingRow
        dim={inert}
        stack
        name={tr('surveillance.accoff_mode')}
        desc={tr('surveillance.accoff_mode_desc')}
        control={
          <ModeCards<AccOffMode>
            columns={2}
            busy={!hydrated}
            value={c.accOffMode}
            onChange={v => surv.setAccOffMode(v)}
            options={[
              {
                value: 'smart',
                name: tr('surveillance.accoff_smart'),
                desc: tr('surveillance.accoff_hint_smart'),
                icon: SparklesIcon,
              },
              {
                value: 'continuous',
                name: tr('surveillance.accoff_continuous'),
                desc: tr('surveillance.accoff_hint_continuous'),
                icon: FilmIcon,
              },
            ]}
          />
        }
      />
      <SwitchRow
        dim={inert}
        name={
          wakeOnly
            ? tr('surveillance.keep_usb_wake_name')
            : tr('surveillance.keep_usb_power')
        }
        desc={[
          wakeOnly
            ? tr('surveillance.keep_usb_wake_desc')
            : tr('surveillance.keep_usb_power_desc'),
        ]}
        hint={
          wakeOnly ? tr('surveillance.keep_usb_wake_capability_note') : null
        }
        value={c.keepUsbPowerOnAccOff !== false}
        disabled={locked}
        onChange={v => surv.toggleKeepUsbPower(v)}
        label={tr('surveillance.keep_usb_power')}
      />
      <SwitchRow
        dim={inert}
        name={tr('surveillance.mobile_data_keepalive')}
        desc={tr('surveillance.mobile_data_keepalive_desc')}
        value={c.mobileDataKeepAlive === true}
        disabled={locked}
        onChange={v => surv.toggleMobileDataKeepAlive(v)}
      />
      <SwitchRow
        name={tr('surveillance.bluetooth_keepalive')}
        desc={[
          tr('surveillance.bluetooth_keepalive_desc'),
          tr('remote_access.parked_bluetooth_audio_warning'),
        ]}
        value={c.bluetoothKeepAlive === true}
        disabled={!hydrated || btPending}
        onChange={v => surv.toggleBluetooth(v)}
      />
      {cloudSupported && (
        <SwitchRow
          dim={inert}
          name={tr('surveillance.di5_cloud_keepalive')}
          desc={tr('surveillance.di5_cloud_keepalive_desc')}
          hint={
            !cloudReady && !inert
              ? tr('surveillance.di5_cloud_keepalive_requires_cloud')
              : null
          }
          value={c.di5CloudKeepAlive === true}
          disabled={locked || (!cloudReady && c.di5CloudKeepAlive !== true)}
          onChange={v => surv.toggleDi5CloudKeepAlive(v)}
        />
      )}
      <SwitchRow
        dim={inert}
        name={tr('surveillance.di5_parked_keepalive')}
        desc={tr('surveillance.di5_parked_keepalive_desc')}
        value={c.di5ParkedKeepAlive === true}
        disabled={locked}
        onChange={v => surv.toggleDi5ParkedKeepAlive(v)}
      />
      <AssistOff />
      {c.keepUsbPowerOnAccOff === false && (
        <InfoNote warning text={tr('surveillance.usb_off_storage_notice')} />
      )}
      <SwitchRow
        dim={inert}
        name={tr('surveillance.low_power_mode')}
        desc={tr('surveillance.low_power_mode_desc')}
        value={c.lowPowerWhileParked === true}
        disabled={locked}
        onChange={v => surv.toggleLowPowerMode(v)}
      />
      <SliderRow
        dim={inert}
        last
        name={tr('surveillance.low_soc_cutoff')}
        desc={tr('surveillance.low_soc_cutoff_desc')}
        hint={tr('surveillance.low_soc_cutoff_hint')}
        min={0}
        max={30}
        value={soc}
        label={soc === 0 ? tr('surveillance.low_soc_cutoff_off') : `${soc}%`}
        disabled={locked}
        onChange={v => surv.previewLowSocCutoff(v)}
        onRelease={v => surv.saveLowSocCutoff(v)}
      />
    </WCard>
  );
}

export default function GeneralTab({
  onOpen,
}: {
  onOpen: (l: GeneralLink) => void;
}) {
  return (
    <>
      <MainCard />
      <GeneralCards onOpen={onOpen} />
    </>
  );
}

const styles = StyleSheet.create({
  notice: { marginTop: 4, marginBottom: 8 },
  noticeBtn: { alignSelf: 'flex-start', marginTop: 8 },
  unavailable: { opacity: 0.6 },
});
