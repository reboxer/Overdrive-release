// Car: sending a service's log (DaemonsFragment.onDownloadLogClicked): upload it for a short code, or share the file.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { words } from '@i18n/appText';
import { copyText } from '@platform/clipboard';
import { daemonLogsNative, type LogAbout } from '@platform/daemonLogsNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { openDialog, showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import Spinner from '@components/feedback/Spinner';

const nameOf = (id: string) => tr(`daemons.name_${id}`);

function Header({
  icon,
  title,
  sub,
}: {
  icon: IconName;
  title: string;
  sub?: string;
}) {
  const t = useTheme();
  return (
    <View style={styles.header}>
      <Icon name={icon} size={40} color={t.primary} />
      <View style={styles.flex}>
        <Text
          accessibilityRole="header"
          style={[m3.headlineSmall, { color: t.onSurface }]}
        >
          {title}
        </Text>
        {!!sub && (
          <Text style={[m3.bodySmall, { color: t.onSurfaceVariant }]}>
            {sub}
          </Text>
        )}
      </View>
    </View>
  );
}

function Way({ id, icon }: { id: 'upload' | 'share'; icon: IconName }) {
  const t = useTheme();
  const dialog = useDialogControl();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => dialog.close(id)}
      android_ripple={{ color: t.outlineVariant }}
      style={[
        styles.way,
        {
          backgroundColor: t.surfaceContainerHighest,
          borderColor: t.outlineVariant,
        },
      ]}
    >
      <Icon
        name={icon}
        size={28}
        color={id === 'upload' ? t.primary : t.onSurfaceVariant}
      />
      <View style={styles.flex}>
        <Text style={[m3.titleMedium, { color: t.onSurface }]}>
          {tr(`daemons.logs_send_${id}`)}
        </Text>
        <Text style={[m3.bodySmall, { color: t.onSurfaceVariant }]}>
          {tr(`daemons.logs_send_${id}_desc`)}
        </Text>
      </View>
      <Icon name="chevron_right" size={20} color={t.onSurfaceVariant} />
    </Pressable>
  );
}

function Choose({ id, log }: { id: string; log: LogAbout }) {
  const t = useTheme();
  const guide = [m3.bodySmall, styles.guide, { color: t.onSurfaceVariant }];
  return (
    <View style={[styles.box, { backgroundColor: t.surfaceContainerHigh }]}>
      <Header
        icon="download_log"
        title={tr('daemons.logs_send_title_plain')}
        sub={tr('daemons.logs_send_subtitle', { name: nameOf(id) })}
      />
      {!!log.key && (
        <>
          <Text style={guide}>
            {tr(`daemons.logs_desc_${log.key}_component`)}
          </Text>
          <Text style={[guide, styles.lastGuide]}>
            {tr('daemons.logs_when_to_send_prefix') +
              tr(`daemons.logs_desc_${log.key}_send_when`)}
          </Text>
        </>
      )}
      {log.canUpload && <Way id="upload" icon="cloud" />}
      <Way id="share" icon="share" />
    </View>
  );
}

function Uploading() {
  const t = useTheme();
  return (
    <View
      style={[
        styles.box,
        styles.uploading,
        { backgroundColor: t.surfaceContainerHigh },
      ]}
    >
      <Spinner size={32} color={t.primary} />
      <View style={styles.flex}>
        <Text style={[m3.titleMedium, { color: t.onSurface }]}>
          {tr('daemons.logs_uploading_title')}
        </Text>
        <Text style={[m3.bodySmall, { color: t.onSurfaceVariant }]}>
          {tr('daemons.logs_uploading_subtitle')}
        </Text>
      </View>
    </View>
  );
}

async function copyCode(code: string) {
  await copyText(code);
  showToast(tr('common.toast_url_copied_short'), 'success');
}

/** The code is what support needs: a tap on it copies too, and keeps the dialog open. */
function Uploaded({ code }: { code: string }) {
  const t = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: t.surfaceContainerHigh }]}>
      <Header icon="check_circle" title={tr('daemons.logs_uploaded_title')} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tr('daemons.logs_copy_code')}, ${code}`}
        onPress={() => copyCode(code)}
        style={[styles.code, { backgroundColor: t.primaryContainer }]}
      >
        <Text
          style={[
            styles.codeText,
            styles.flex,
            { color: t.onPrimaryContainer },
          ]}
        >
          {code}
        </Text>
        <Icon name="copy" size={24} color={t.onPrimaryContainer} />
      </Pressable>
      <Text style={[m3.bodyMedium, { color: t.onSurfaceVariant }]}>
        {tr('daemons.logs_uploaded_instructions')}
      </Text>
      <View style={styles.privacy}>
        <Icon name="check" size={24} color={t.primary} />
        <Text
          style={[m3.bodySmall, styles.flex, { color: t.onSurfaceVariant }]}
        >
          {tr('daemons.logs_uploaded_privacy')}
        </Text>
      </View>
    </View>
  );
}

async function upload(id: string) {
  // It runs to its end either way, and closing this would lose the code.
  const progress = openDialog({
    dismissable: false,
    wide: true,
    bleed: true,
    content: <Uploading />,
  });
  const reply = await daemonLogsNative
    .upload(id)
    .catch(() => ({ code: undefined, error: null }));
  progress.close();
  const { code } = reply;
  if (!code) {
    showToast(
      tr('daemons.toast_log_upload_failed', {
        error: reply.error ?? tr('common.errors_network'),
      }),
      'error',
    );
    return;
  }
  await showDialog({
    wide: true,
    bleed: true,
    content: <Uploaded code={code} />,
    actions: [
      { id: 'done', label: tr('daemons.logs_done') },
      {
        id: 'copy',
        label: tr('daemons.logs_copy_code'),
        primary: true,
        onPress: () => copyCode(code),
      },
    ],
  });
}

export async function sendLog(id: string) {
  const log = await daemonLogsNative.about(id).catch(() => null);
  if (!log) return;
  const way = await showDialog({
    wide: true,
    bleed: true,
    content: <Choose id={id} log={log} />,
    actions: [{ id: 'cancel', label: tr('common.action_cancel') }],
  });
  if (way === 'upload') await upload(id);
  if (way === 'share') {
    showToast(tr('daemons.toast_fetching_log', { name: nameOf(id) }));
    const problem = await daemonLogsNative
      .share(id)
      .then(why => why && words(why))
      .catch(() => tr('daemons.toast_log_not_found'));
    if (problem) showToast(problem, 'error');
  }
}

const styles = StyleSheet.create({
  box: { padding: 24 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
  },
  guide: { lineHeight: 20, marginBottom: 6 },
  lastGuide: { marginBottom: 16 },
  way: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 12,
    padding: 16,
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  uploading: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  code: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 8,
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 26,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  privacy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
});
