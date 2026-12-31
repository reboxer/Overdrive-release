// Shared: the visit under way: the apps that are hidden, what is back already, and ending it.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ServiceModeStatus } from '@api/endpoints/serviceMode';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow from '@components/rows/SettingRow';
import { KeyChips, PinNote } from './ExitKeys';
import { useHide } from './hideStore';
import { say } from './texts';
import { ClipboardListIcon } from '@components/icons/lucide';

const HOME: Record<string, string> = {
  kept: 'kept',
  handing: 'overdrive',
  restoring: 'restoring',
  deferred: 'deferred',
};

/** Who has the home screen. */
function homeText({ home, restoring }: ServiceModeStatus): string {
  const state = HOME[home?.state ?? ''];
  if (state) return say(`hide_home_${state}`);
  if (home?.stockHome === true) return say('hide_home_byd');
  if (home?.stockHome === false)
    return say(restoring ? 'hide_home_overdrive_back' : 'hide_home_overdrive');
  return say('hide_home_unknown');
}

function keptText({ keep }: ServiceModeStatus): string {
  const kept = (['dashcam', 'cabin_audio', 'alerts'] as const).filter(
    k => keep?.[k],
  );
  return kept.length
    ? kept.map(k => say(`hide_keep_${k}`)).join(', ')
    : say('hide_kept_none');
}

function HiddenRows({ status }: { status: ServiceModeStatus }) {
  const exitKeys = useHide(s => s.exitKeys);
  const { restoring: back, entryHidden, cluster } = status;
  const icon = back
    ? entryHidden
      ? 'icon_not_back'
      : 'icon_back'
    : entryHidden
    ? 'icon_hidden'
    : 'icon_pending';
  return (
    <>
      <SettingRow
        name={say('hide_status_overdrive')}
        desc={say(back ? 'hide_status_returning' : 'hide_status_hidden')}
      />
      <SettingRow
        name={say('hide_status_icon')}
        desc={say(`hide_status_${icon}`)}
      />
      <SettingRow name={say('hide_status_home')} desc={homeText(status)} />
      <SettingRow name={say('hide_status_kept')} desc={keptText(status)} />
      {!back && (
        <>
          <SettingRow
            name={say('hide_status_cluster')}
            desc={say(
              cluster === 'stock' || cluster === 'overdrive'
                ? `hide_cluster_${cluster}`
                : 'hide_home_unknown',
            )}
          />
          <SettingRow last name={say('hide_combo')} />
          <KeyChips keys={exitKeys} />
          <PinNote />
        </>
      )}
    </>
  );
}

export default function VisitCard({
  status,
  busy,
  onEnd,
}: {
  status: ServiceModeStatus;
  busy: boolean;
  onEnd: () => void;
}) {
  const { active, hidden, lastError, hiddenPackages: packages = [] } = status;
  const rescue =
    'sh ' +
    (status.rescueScriptPath ||
      '/data/local/tmp/overdrive-service-mode-rescue.sh');
  return (
    <WCard icon={ClipboardListIcon} title={say('visit_title')}>
      {hidden && <HiddenRows status={status} />}
      {packages.map((p, i) => (
        <SettingRow
          key={p}
          name={p}
          last={i === packages.length - 1 && !active}
        />
      ))}
      {!!lastError && (
        <View style={styles.note}>
          <InfoNote warning text={lastError} />
        </View>
      )}
      {!!status.enabled && (packages.length > 0 || hidden) && (
        <View style={styles.note}>
          <InfoNote
            text={say(hidden ? 'manual_recovery_hidden' : 'manual_recovery', {
              command: rescue,
            })}
          />
        </View>
      )}
      {active && (
        <SettingRow
          name={say('end_title')}
          desc={say(hidden ? 'hide_end_desc' : 'end_desc')}
          last
          control={
            <WButton
              label={say('end_restore')}
              disabled={busy}
              onPress={onEnd}
            />
          }
        />
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({ note: { marginTop: 12 } });
