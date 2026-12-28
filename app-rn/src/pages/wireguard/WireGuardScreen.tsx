// Shared: the WireGuard tunnel: how it is doing, the dashboard option, and its config. The config only goes to
// the car; the saved private key is never read back.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { wireGuardApi, type WireGuardResult } from '@api/endpoints/wireGuard';
import { readAgain } from '@api/queries';
import { tr } from '@i18n/useT';
import { canPickFile, pickFile } from '@platform/pickFile';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { confirm } from '@components/dialog/dialog';
import { useRead } from '@hooks/useRead';
import FormField from '@components/forms/FormField';
import { SettingDesc } from '@components/rows/SettingRow';
import TabbedPage from '@components/layout/TabbedPage';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { askedToSignIn } from '@auth/signInGate';
import { tunnelStatus } from '@lib/tunnelStatus';
import { SwitchRow } from '@components/rows/controlRows';
import { LinkInterlockedIcon } from '@components/icons/lucide';
const KEY = ['wireguard'];
const MAX_BYTES = 16 * 1024;
const say = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`wireguard.${key}`, vars);

export default function WireGuardScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useWebTokens();
  const { data: reply, failed } = useRead(
    KEY,
    async () => {
      const r = await wireGuardApi.status();
      if (!r) throw new Error('no answer');
      return r;
    },
    { every: 5000 },
  );
  const [config, setConfig] = useState('');
  const [busy, setBusy] = useState(false);

  /** True when the car took it. */
  const change = async (
    send: () => Promise<WireGuardResult | null>,
    done: string,
  ): Promise<boolean> => {
    let ok = false;
    setBusy(true);
    try {
      const r = await send();
      ok = !!r?.success;
      showToast(
        ok ? done : r?.error || tr('errors.save_failed'),
        ok ? 'success' : 'error',
      );
    } catch (e) {
      if (!askedToSignIn(e))
        showToast(
          say('network_error', {
            message: e instanceof Error ? e.message : String(e),
          }),
          'error',
        );
    }
    await readAgain(KEY);
    setBusy(false);
    return ok;
  };

  const choose = async () => {
    const file = await pickFile('.conf,text/plain');
    if (!file) return;
    if (file.size > MAX_BYTES) return showToast(say('file_too_large'), 'error');
    try {
      setConfig(await (file as Blob & { text(): Promise<string> }).text());
    } catch {
      showToast(say('file_unreadable'), 'error');
    }
  };
  const save = async () => {
    if (!config.trim()) return showToast(say('err_empty'), 'error');
    if (await change(() => wireGuardApi.save(config), say('toast_saved')))
      setConfig('');
  };
  const remove = async () => {
    const ok = await confirm({
      title: say('delete'),
      message: say('confirm_delete'),
      confirmLabel: tr('common.delete'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (ok) await change(wireGuardApi.remove, say('toast_deleted'));
  };

  const s = reply && tunnelStatus(reply);
  const title = failed
    ? say('status_unavailable')
    : s
    ? say(`status_${s.state}`, { endpoint: s.endpoint, error: s.error })
    : say('status_loading');
  const list = (key: string, values?: string[]) =>
    values?.length ? say(key, { value: values.join(', ') }) : null;
  const details =
    s && reply.configured && !failed
      ? [
          s.handshake && say(`handshake_${s.handshake.key}`, s.handshake),
          list('detail_address', s.addresses),
          list('detail_routes', s.routes),
          list('detail_dashboard', s.dashboard),
        ].filter(Boolean)
      : [];
  const dot = failed
    ? t.outline
    : s?.state === 'connected'
    ? t.online
    : s?.state === 'error'
    ? t.danger
    : s && s.state !== 'none' && s.state !== 'stopped'
    ? t.warning
    : t.outline;
  return (
    <TabbedPage header={header}>
      <WCard>
        <View style={styles.status}>
          <View style={[styles.dot, { backgroundColor: dot }]} />
          <Text
            accessibilityLiveRegion="polite"
            style={[
              styles.title,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {title}
          </Text>
        </View>
        {details.map(line => (
          <Text
            key={line as string}
            selectable
            style={[
              styles.detail,
              { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
            ]}
          >
            {line}
          </Text>
        ))}
      </WCard>
      <WCard>
        <SwitchRow
          last
          name={say('expose_label')}
          desc={[say('expose_warning'), say('expose_restart')]}
          value={!!reply?.expose_dashboard}
          disabled={!reply || busy}
          onChange={on =>
            change(() => wireGuardApi.setExposed(on), say('expose_saved'))
          }
        />
      </WCard>
      <WCard icon={LinkInterlockedIcon} title={say('card_title')}>
        <SettingDesc text={say('intro')} />
        {canPickFile && (
          <View style={styles.buttons}>
            <WButton
              secondary
              label={say('choose_file')}
              disabled={busy}
              onPress={choose}
            />
          </View>
        )}
        <FormField
          mono
          lines={10}
          label={say('field_config')}
          placeholder={'[Interface]\nPrivateKey = …\nAddress = …\n\n[Peer]\n…'}
          hint={say('key_note')}
          value={config}
          disabled={busy}
          onChangeText={setConfig}
        />
        <SettingDesc text={say('apply_note')} />
        <View style={styles.buttons}>
          <WButton label={say('save')} disabled={busy} onPress={save} />
          {reply?.configured && (
            <WButton
              danger
              label={say('delete')}
              disabled={busy}
              onPress={remove}
            />
          )}
        </View>
      </WCard>
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { flex: 1, fontWeight: '600' },
  detail: { marginTop: 6, marginStart: 22, lineHeight: 20 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
});
