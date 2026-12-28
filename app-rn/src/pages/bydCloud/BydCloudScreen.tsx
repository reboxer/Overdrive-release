// Shared: BYD Cloud: the account, what the cloud last sent, and removing it.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { CloudPush } from '@api/endpoints/bydCloud';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import InfoBox, { type InfoRow } from '@components/feedback/InfoBox';
import InfoNote from '@components/feedback/InfoNote';
import { SettingDesc } from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import StatusLine from '@components/rows/StatusLine';
import TabbedPage from '@components/layout/TabbedPage';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import AccountTab from './AccountTab';
import BydCloudBadge from './BydCloudBadge';
import {
  clearAccount,
  setMerge,
  signInAgain,
  useBydCloud,
  useCloudStatus,
} from './bydCloudStore';
import { useSavedTab } from '@hooks/savedTab';
import { SwitchRow } from '@components/rows/controlRows';
import {
  DatabaseIcon,
  TriangleExclamationPointIcon,
  UserIcon,
  WifiIcon,
} from '@components/icons/lucide';

const say = (key: string, vars: Record<string, number> = {}) =>
  tr(`surveillance.${key}`, vars);
const TABS = ['account', 'status', 'advanced'] as const;
type TabId = (typeof TABS)[number];

function pushBadge({ connected, lastMessageAge: age = -1 }: CloudPush) {
  if (!connected) return 'offline';
  if (age < 0) return 'waiting';
  return age < 120 ? 'live' : age < 600 ? 'ok' : 'stale';
}

function pushRows(p: CloudPush): InfoRow[] {
  const age = p.lastMessageAge ?? -1;
  const known = (v?: string) => (v && v !== 'unknown' ? v : undefined);
  const lock = known(p.lockState);
  const charging = known(p.chargingState);
  const rows: [string, string | undefined][] = [
    [
      tr('abrp.last_upload'),
      age >= 60
        ? say('byd_age_minutes', { n: Math.floor(age / 60) })
        : age >= 0
        ? say('byd_age_seconds', { n: age })
        : undefined,
    ],
    [
      tr('vehicle.lock'),
      lock === 'locked' || lock === 'unlocked' ? tr(`vehicle.${lock}`) : lock,
    ],
    [
      tr('abrp.state_of_charge'),
      p.socPercent == null ? undefined : `${p.socPercent}%`,
    ],
    [
      tr('abrp.charging'),
      charging === 'charging' || charging === 'not_charging'
        ? say(`byd_charge_${charging}`)
        : charging,
    ],
  ];
  return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

function Empty({ text }: { text: string }) {
  const t = useWebTokens();
  return (
    <WCard>
      <Text
        style={[
          styles.empty,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.body },
        ]}
      >
        {text}
      </Text>
    </WCard>
  );
}

function StatusTab() {
  const { data: status } = useCloudStatus();
  const busy = useBydCloud(s => s.busy);
  const push = status?.cloudPush;
  if (!status?.verified) return <Empty text={tr('byd_cloud.empty_status')} />;
  const badge = push && pushBadge(push);
  return (
    <>
      <WCard icon={UserIcon} title={tr('byd_cloud.account_info_title')}>
        <InfoBox
          rows={[
            { label: say('byd_vin'), value: status.vin || '—' },
            { label: say('byd_account'), value: status.username || '—' },
          ]}
        />
      </WCard>
      {push && badge && (
        <>
          <WCard
            icon={WifiIcon}
            title={say('byd_cloud_push')}
            headerEnd={
              <StatusBadge
                state={
                  badge === 'live' || badge === 'ok' ? 'active' : 'inactive'
                }
                text={say(`byd_badge_${badge}`)}
              />
            }
          >
            {badge === 'waiting' && (
              <SettingDesc text={say('byd_waiting_tbox')} />
            )}
            {pushRows(push).length > 0 && <InfoBox rows={pushRows(push)} />}
          </WCard>
          <WCard icon={DatabaseIcon} title={say('byd_cloud_merge_card')}>
            <SwitchRow
              last
              name={say('byd_cloud_merge')}
              desc={say('byd_cloud_merge_desc')}
              value={!!push.cloudDataMerge}
              disabled={busy !== null}
              onChange={setMerge}
            />
          </WCard>
        </>
      )}
    </>
  );
}

function AdvancedTab() {
  const { data: status } = useCloudStatus();
  const busy = useBydCloud(s => s.busy);
  if (!status?.verified) return <Empty text={tr('byd_cloud.empty_advanced')} />;
  return (
    <WCard
      icon={TriangleExclamationPointIcon}
      title={tr('byd_cloud.danger_zone')}
    >
      <SettingDesc text={tr('byd_cloud.clear_hint')} />
      <View style={styles.button}>
        <WButton
          danger
          label={say('byd_clear')}
          disabled={busy !== null}
          onPress={clearAccount}
        />
      </View>
    </WCard>
  );
}

export default function BydCloudScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const [tab, , pressTab] = useSavedTab<TabId>('byd-cloud', TABS);
  const { data: status, failed } = useCloudStatus();
  const { busy, message } = useBydCloud(
    useShallow(s => ({
      busy: s.busy,
      message: s.message,
    })),
  );
  const Tab = { account: AccountTab, status: StatusTab, advanced: AdvancedTab }[
    tab
  ];
  return (
    <TabbedPage<TabId>
      header={header}
      badge={<BydCloudBadge />}
      tabs={TABS.map(id => ({ id, label: tr(`byd_cloud.tab_${id}`) }))}
      active={tab}
      onChange={pressTab}
    >
      {failed && !status && (
        <InfoNote warning text={tr('offline.car_unreachable')} />
      )}
      {!!status?.verified && !!status.signedOutElsewhere && (
        <WCard>
          <InfoNote warning text={tr('byd_cloud.signed_out_elsewhere')} />
          <View style={styles.button}>
            <WButton
              label={tr('byd_cloud.sign_in_again')}
              disabled={busy !== null}
              onPress={signInAgain}
            />
          </View>
        </WCard>
      )}
      <Tab />
      {tab !== 'account' && <StatusLine message={message} />}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  empty: { paddingVertical: 24, textAlign: 'center' },
  button: { alignItems: 'flex-start', marginTop: 14 },
});
