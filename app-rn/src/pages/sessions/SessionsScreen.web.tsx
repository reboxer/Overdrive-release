// Browser: Signed-in browsers: this one, the others, and the tokens iPhone Shortcuts use.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sessionsApi, type BrowserSession } from '@api/endpoints/sessions';
import { queries, readAgain } from '@api/queries';
import { tr } from '@i18n/useT';
import { setSession } from '@platform/auth';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { useRead } from '@hooks/useRead';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import TabbedPage from '@components/layout/TabbedPage';
import { askedToSignIn, useSignInGate } from '@auth/signInGate';
import { browserLabel, when } from './sessionText';
import ShortcutTokensCard from './ShortcutTokensCard';
import { MonitorIcon } from '@components/icons/lucide';

const KEY = ['sessions'];
const ICON = {
  screen: MonitorIcon,
  screens:
    '<rect x="2" y="3" width="14" height="10" rx="2"/><rect x="8" y="11" width="14" height="10" rx="2"/>',
};

const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`sessions.${key}`, args);

export default function SessionsScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useWebTokens();
  const { data: sessions, failed } = useRead(KEY, sessionsApi.list, {
    every: 60000,
  });
  /** The session being signed out, or "others". */
  const [busy, setBusy] = useState<string | null>(null);

  const leave = () => {
    setSession(null);
    queries.setQueryData(KEY, null);
    useSignInGate.setState({ needed: true });
  };

  const run = async (
    id: string,
    body: string,
    work: () => Promise<unknown>,
  ) => {
    const yes = await confirmDialog({
      title: say('sign_out'),
      body,
      confirmLabel: say('sign_out'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!yes) return;
    setBusy(id);
    try {
      if ((await work()) === true) return leave();
      showToast(say('signed_out'), 'success');
      await readAgain(KEY);
    } catch (e) {
      if (!askedToSignIn(e)) showToast(say('action_failed'), 'error');
    } finally {
      setBusy(null);
    }
  };
  const signOut = (s: BrowserSession) =>
    run(s.id, say('confirm_sign_out'), () => sessionsApi.revoke(s.id));
  const signOutOthers = () =>
    run('others', say('confirm_sign_out_others'), async () => {
      await sessionsApi.revokeOthers();
    });

  const current = sessions?.find(s => s.current);
  const others = (sessions ?? [])
    .filter(s => !s.current)
    .sort((a, b) => (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0));
  const thisBrowser =
    browserLabel(navigator.userAgent) || say('unknown_device');
  const quiet = [
    styles.quiet,
    { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
  ];

  return (
    <TabbedPage header={header}>
      <WCard icon={ICON.screen} title={say('this_browser_title')}>
        {sessions ? (
          <SettingRow
            last
            name={current?.label || thisBrowser}
            desc={[
              current
                ? `${say('created', {
                    date: when(current.createdAt),
                  })} · ${say('expires', {
                    date: when(current.expiresAt),
                  })}`
                : say('untracked_desc'),
            ]}
            control={
              <WButton
                secondary
                label={say(current ? 'sign_out' : 'sign_in_again')}
                disabled={busy !== null}
                onPress={() => (current ? signOut(current) : leave())}
              />
            }
          />
        ) : (
          <SettingRow last name="—" />
        )}
      </WCard>
      <WCard
        icon={ICON.screens}
        title={say('others_title')}
        headerEnd={
          <Text
            style={[
              styles.count,
              { backgroundColor: t.cssWell2, color: t.onSurfaceVariant },
            ]}
          >
            {others.length}
          </Text>
        }
      >
        <SettingDesc text={say('subtitle')} />
        <View style={styles.gap} />
        <SettingDesc text={say('legacy_note')} />
        {others.map(s => (
          <SettingRow
            key={s.id}
            name={s.label || say('unknown_device')}
            desc={[
              `${say('last_seen', { date: when(s.lastSeenAt) })} · ${say(
                'created',
                { date: when(s.createdAt) },
              )}`,
            ]}
            control={
              <WButton
                secondary
                label={say('sign_out')}
                disabled={busy !== null}
                onPress={() => signOut(s)}
              />
            }
          />
        ))}
        {sessions && !others.length && (
          <Text style={quiet}>{say('empty')}</Text>
        )}
        {failed && <Text style={quiet}>{say('load_failed')}</Text>}
        {others.length > 0 && (
          <SettingRow
            last
            name={say('sign_out_others')}
            desc={say('sign_out_others_desc')}
            control={
              <WButton
                danger
                label={say('sign_out_all')}
                disabled={busy !== null}
                onPress={signOutOthers}
              />
            }
          />
        )}
      </WCard>
      <ShortcutTokensCard />
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  gap: { height: 6 },
  quiet: { paddingTop: 14, paddingBottom: 4 },
  count: {
    minWidth: 28,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
});
