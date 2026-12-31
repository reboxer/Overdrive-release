// Shared: the tokens Muse signs in with: a new one, and those there are.
import React, { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import {
  museApi,
  MuseError,
  type MuseScope,
  type MuseStatus,
  type MuseToken,
} from '@api/endpoints/muse';
import { readAgain } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { confirm } from '@components/dialog/dialog';
import Note from '@components/feedback/Note';
import FormField from '@components/forms/FormField';
import ModeCards from '@components/forms/ModeCards';
import { useNarrow } from '@components/layout/layout';
import { SelectRow } from '@components/rows/controlRows';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import CreatedToken, { type Created } from './CreatedToken';
import {
  mostTokens,
  plain,
  say,
  tokenLabel,
  tokensOf,
} from '@features/muse/museText';
import TokenRow from './TokenRow';
import { attempt, showTokens, STATUS } from '@features/muse/useMuse';
import {
  EyeIcon,
  KeyIcon,
  SlidersHorizontalIcon,
} from '@components/icons/lucide';

const LIVES = [0, 7, 30, 90, 365];
const ICONS = { read: EyeIcon, control: SlidersHorizontalIcon };

const sure = (key: string, button: string, label?: string) =>
  confirm({
    title: say(`${key}_confirm_title`, label ? { label } : {}),
    message: say(`${key}_confirm_body`),
    confirmLabel: say(button),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });

function NewToken({
  status,
  onMade,
}: {
  status: MuseStatus | null;
  onMade: (made: Created) => void;
}) {
  const narrow = useNarrow();
  const [label, setLabel] = useState('');
  const [scope, setScope] = useState<MuseScope>('read');
  const [days, setDays] = useState(90);
  const [busy, setBusy] = useState(false);
  const max = mostTokens(status);
  const full = tokensOf(status).length >= max;

  const create = async () => {
    if (busy || !status || full) return;
    setBusy(true);
    const typed = plain(label, 40);
    const made = await attempt(
      () =>
        museApi.create(typed, scope, days).catch(e => {
          // Another browser made the last one.
          if (e instanceof MuseError && e.status === 409)
            throw new Error(say('tokens_full', { max }));
          throw e;
        }),
      'create_failed',
    );
    setBusy(false);
    if (!made?.token) return;
    setLabel('');
    onMade({ ...made, label: typed || say('default_label'), scope });
  };
  return (
    <>
      <FormField
        inside
        label={say('label_field')}
        hint={say('label_hint')}
        value={label}
        maxLength={40}
        onChangeText={setLabel}
        onSubmitEditing={create}
      />
      <Heading text={say('scope_label')} />
      <ModeCards
        columns={narrow ? 1 : 2}
        value={scope}
        onChange={setScope}
        options={(['read', 'control'] as const).map(value => ({
          value,
          name: say(`scope_${value}`),
          desc: say(`scope_${value}_desc`),
          icon: ICONS[value],
        }))}
      />
      <SelectRow
        last
        name={say('expiry_name')}
        desc={say('expiry_desc')}
        value={days}
        onChange={setDays}
        options={LIVES.map(value => ({
          value,
          label: say(`expiry_${value || 'never'}`),
        }))}
      />
      <View style={styles.start}>
        <WButton
          label={say('create')}
          disabled={!status || full || busy}
          onPress={create}
        />
      </View>
      {full && <Note spoken text={say('tokens_full', { max })} />}
    </>
  );
}

function Heading({ text }: { text: string }) {
  const t = usePageColors();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.heading, { color: t.onSurface, fontSize: sizes.fs.body }]}
    >
      {text}
    </Text>
  );
}

export default function TokensCard({
  status,
  failed,
  onListAt,
}: {
  status: MuseStatus | null;
  failed: boolean;
  /** Where the list starts, from the card's top. */
  onListAt: (y: number) => void;
}) {
  const [made, setMade] = useState<Created | null>(null);
  const [asked, setAsked] = useState<Record<string, MuseScope>>({});
  const [busy, setBusy] = useState(false);
  const tokens = tokensOf(status);

  // A token leaves the screen with the page.
  const focused = useIsFocused();
  if (made && !focused) setMade(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') setMade(null);
    });
    return () => sub.remove();
  }, []);

  const setScope = async (tok: MuseToken, scope: MuseScope) => {
    setAsked(a => ({ ...a, [tok.id]: scope }));
    const r = await attempt(
      () => museApi.setScope(tok.id, scope),
      'scope_failed',
    );
    if (r) {
      const now = { ...tok, scope, ...r.info };
      await showTokens(all => all.map(x => (x.id === tok.id ? now : x)));
      const key =
        now.scope !== 'control'
          ? 'scope_now_read'
          : status?.allowControl
          ? 'scope_now_control'
          : 'scope_now_control_off';
      showToast(say(key), 'success');
    }
    setAsked(({ [tok.id]: _, ...others }) => others);
  };

  const revoke = async (tok: MuseToken) => {
    if (!(await sure('revoke', 'revoke', tokenLabel(tok)))) return;
    setBusy(true);
    try {
      await museApi.revoke(tok.id);
      showToast(say('revoked'), 'success');
      await showTokens(all => all.filter(x => x.id !== tok.id));
    } catch (e) {
      // Revoked elsewhere, or expired.
      const gone = e instanceof MuseError && e.status === 404;
      if (gone) await showTokens(all => all.filter(x => x.id !== tok.id));
      showToast(
        gone
          ? say('revoke_gone')
          : (e as Error).message || say('revoke_failed'),
        gone ? 'info' : 'error',
      );
    }
    readAgain(STATUS);
    setBusy(false);
  };

  const revokeAll = async () => {
    if (!(await sure('revoke_all', 'revoke_all'))) return;
    setBusy(true);
    if (await attempt(museApi.revokeAll, 'revoke_failed')) {
      await showTokens(() => []);
      showToast(say('revoked_all'), 'success');
    }
    setBusy(false);
  };
  return (
    <WCard icon={KeyIcon} title={say('tokens_title')}>
      <SettingDesc text={say('tokens_desc')} />
      <Heading text={say('create_title')} />
      <NewToken status={status} onMade={setMade} />
      {made && (
        <CreatedToken
          made={made}
          status={status}
          onDone={() => setMade(null)}
        />
      )}
      <View onLayout={e => onListAt(e.nativeEvent.layout.y)}>
        <Heading text={say('tokens_list_title')} />
      </View>
      {!status && (
        <Note
          text={failed ? say('tokens_load_failed') : tr('common.loading')}
        />
      )}
      {status && !tokens.length && <Note text={say('tokens_empty')} />}
      {tokens.map(tok => (
        <TokenRow
          key={tok.id}
          token={tok}
          asked={asked[tok.id]}
          busy={busy}
          onScope={scope => setScope(tok, scope)}
          onRevoke={() => revoke(tok)}
        />
      ))}
      {tokens.length > 0 && (
        <SettingRow
          last
          name={say('revoke_all_name')}
          desc={say('revoke_all_desc')}
          control={
            <WButton
              danger
              secondary
              label={say('revoke_all')}
              disabled={busy}
              onPress={revokeAll}
            />
          }
        />
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: 18, marginBottom: 8, fontWeight: '600' },
  start: { flexDirection: 'row', marginVertical: 12 },
});
