// Shared: the Telegram bot: its token, the paired account, and when it runs.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '@hooks/useNow';
import type { TelegramStatus } from '@api/endpoints/telegram';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import Hero from '@components/layout/Hero';
import LineIcon from '@components/icons/LineIcon';
import FormField from '@components/forms/FormField';
import InfoBox from '@components/feedback/InfoBox';
import InfoNote from '@components/feedback/InfoNote';
import LoadFailed from '@components/feedback/LoadFailed';
import { SettingDesc } from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import StatusLine from '@components/rows/StatusLine';
import TabbedPage from '@components/layout/TabbedPage';
import TextLink from '@components/buttons/TextLink';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import TelegramBadge from './TelegramBadge';
import { useSavedTab } from '@hooks/savedTab';
import { SwitchRow } from '@components/rows/controlRows';
import {
  clearBot,
  connectBot,
  makePin,
  setAutoStart,
  unpair,
  useTelegram,
  useTelegramStatus,
} from './telegramStore';
import {
  CircleCheckBigIcon,
  ClockIcon,
  LockIcon,
  SendIcon,
  UserIcon,
} from '@components/icons/lucide';

const say = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`telegram.${key}`, vars);
const TABS = ['bot', 'pair', 'preferences'] as const;
type TabId = (typeof TABS)[number];

function BotTab({ status }: { status: TelegramStatus | null }) {
  const { busy, botMessage } = useTelegram(
    useShallow(s => ({ busy: s.busy, botMessage: s.botMessage })),
  );
  const [token, setToken] = useState('');
  const connect = async () => {
    if (await connectBot(token)) setToken('');
  };
  return (
    <WCard icon={SendIcon} title={say('bot_title')}>
      <SettingDesc text={say('bot_hint')} />
      <FormField
        secret
        label={say('token')}
        placeholder={status?.configured ? say('token_keep') : undefined}
        hint={say('token_supporting')}
        autoComplete="off"
        value={token}
        disabled={busy}
        onChangeText={setToken}
      />
      <View style={styles.buttons}>
        <WButton
          label={say('connect_test')}
          disabled={busy}
          onPress={connect}
        />
        {status?.configured && (
          <WButton
            secondary
            label={say('clear_token')}
            disabled={busy}
            onPress={clearBot}
          />
        )}
      </View>
      <StatusLine message={botMessage} />
    </WCard>
  );
}

/** The PIN and the time it has left. */
function Pin({ pin, expiresAt }: { pin: string; expiresAt: number }) {
  const t = useWebTokens();
  const seconds = Math.max(0, Math.floor((expiresAt - useNow()) / 1000));
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(
    2,
    '0',
  )}`;
  return (
    <>
      <View style={[styles.pin, { backgroundColor: t.primarySoft }]}>
        <Text selectable style={[styles.digits, { color: t.primary }]}>
          {pin}
        </Text>
      </View>
      <Text
        style={[
          styles.left,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {seconds > 0 ? say('pin_expires_in', { time }) : say('pin_expired')}
      </Text>
    </>
  );
}

function PairTab({ status }: { status: TelegramStatus | null }) {
  const t = useWebTokens();
  const { busy, pinMessage } = useTelegram(
    useShallow(s => ({ busy: s.busy, pinMessage: s.pinMessage })),
  );
  if (status?.paired)
    return (
      <WCard
        icon={UserIcon}
        title={say('owner_title')}
        headerEnd={<StatusBadge state="active" text={say('badge_paired')} />}
      >
        <InfoBox
          rows={[
            {
              label: say('owner_name'),
              value: status.ownerFirstName || tr('common.unknown'),
            },
            {
              label: say('owner_handle'),
              value: status.ownerUsername ? `@${status.ownerUsername}` : '—',
            },
            {
              label: say('owner_chat_id'),
              value: String(status.ownerChatId ?? '—'),
            },
          ]}
        />
        <View style={styles.block}>
          <WButton
            full
            danger
            label={say('unpair')}
            disabled={busy}
            onPress={unpair}
          />
        </View>
      </WCard>
    );
  if (!status?.configured)
    return (
      <WCard>
        <View style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: t.primarySoft }]}>
            <LineIcon icon={SendIcon} size={28} color={t.primary} />
          </View>
          <Text
            style={[
              styles.emptyText,
              { color: t.onSurfaceVariant, fontSize: sizes.fs.body },
            ]}
          >
            {say('pair_empty')}
          </Text>
        </View>
      </WCard>
    );
  return (
    <WCard icon={LockIcon} title={say('pair_title')}>
      <SettingDesc text={say('pair_intro')} />
      {!!status.pendingPin && !!status.pendingPinExpiresAt && (
        <Pin pin={status.pendingPin} expiresAt={status.pendingPinExpiresAt} />
      )}
      <View style={styles.block}>
        <WButton
          full
          label={say('generate_pin')}
          disabled={busy}
          onPress={makePin}
        />
      </View>
      <StatusLine message={pinMessage} />
    </WCard>
  );
}

function PreferencesTab({ status }: { status: TelegramStatus | null }) {
  const navigation = useNavigation();
  const busy = useTelegram(s => s.busy);
  const go = (route: string, params?: object) =>
    navigation.navigate(...([route, params] as never));
  return (
    <>
      <WCard>
        <TextLink
          text="{link}"
          link={say('delivery_pointer')}
          onPress={() => go('notifications', { tab: 'telegram' })}
        />
      </WCard>
      <WCard icon={ClockIcon} title={say('daemon_title')}>
        <SwitchRow
          last
          name={say('auto_start_acc_off')}
          desc={say('auto_start_acc_off_desc')}
          value={!!status?.autoStartAccOff}
          disabled={!status || busy}
          onChange={setAutoStart}
        />
        {status?.daemonAlwaysOn && <InfoNote text={say('always_on_note')} />}
        <View style={styles.block}>
          <TextLink
            text={say('daemon_start_pointer', { daemons: '{link}' })}
            link={tr('nav.daemons')}
            onPress={() => go('daemons')}
          />
        </View>
      </WCard>
    </>
  );
}

export default function TelegramScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const [tab, , pressTab] = useSavedTab<TabId>('telegram', TABS);
  const { data: status, failed } = useTelegramStatus();
  const bot = status?.configured && (status.botFirstName || status.botUsername);
  const Tab = { bot: BotTab, pair: PairTab, preferences: PreferencesTab }[tab];
  return (
    <TabbedPage<TabId>
      header={
        <>
          {header}
          {bot && tab === 'bot' && (
            <Hero
              icon={(size, color) => (
                <LineIcon icon={CircleCheckBigIcon} size={size} color={color} />
              )}
              title={bot}
              desc={status.botUsername ? `@${status.botUsername}` : ''}
            />
          )}
        </>
      }
      badge={<TelegramBadge />}
      tabs={TABS.map(id => ({ id, label: say(`tab_${id}`) }))}
      active={tab}
      onChange={pressTab}
    >
      {failed && !status && <LoadFailed text={say('load_failed')} />}
      <Tab status={status} />
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  block: { marginTop: 14 },
  pin: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  digits: {
    fontFamily: 'monospace',
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: 8,
  },
  left: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: 16, paddingVertical: 24 },
  emptyIcon: { padding: 14, borderRadius: 28 },
  emptyText: { maxWidth: 440, textAlign: 'center' },
});
