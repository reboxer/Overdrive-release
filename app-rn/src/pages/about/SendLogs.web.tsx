// Browser: Diagnostics (send-logs.js): sends a daemon's log and shows the code to share, or saves it.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import {
  downloadLog,
  getLogs,
  sendLog,
  type LogInfo,
} from '@api/endpoints/logs';
import { tr } from '@i18n/useT';
import WButton from '@components/buttons/WButton';
import { copyText } from '@platform/clipboard';
import { saveBlob } from '@platform/downloads';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';
import SectionLabel from '@components/cards/SectionLabel';
import { useTile } from '@theme/surface';
import { usePageColors } from '@theme/colors';

const PLACES = ['discord', 'github', 'whatsapp'];

function Code({ code }: { code: string }) {
  const t = usePageColors();
  return (
    <View style={styles.dialog}>
      <Text selectable style={[styles.code, { color: t.primary }]}>
        {code}
      </Text>
      <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
        {tr('logs.uploaded_where')}
      </Text>
      <View style={styles.places}>
        {PLACES.map(place => (
          <Pressable
            key={place}
            accessibilityRole="link"
            onPress={() => openUrl(tr(`update.report_${place}_url`))}
            style={[styles.place, { borderColor: t.hairline }]}
          >
            <Text style={[styles.placeText, { color: t.primary }]}>
              {tr(`update.report_${place}`)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const showCode = (code: string) =>
  showDialog({
    title: tr('logs.uploaded_title'),
    message: tr('logs.uploaded_body'),
    content: <Code code={code} />,
    actions: [
      { id: 'close', label: tr('common.close') },
      {
        id: 'copy',
        label: tr('logs.copy_code'),
        primary: true,
        onPress: async () => {
          if (await copyText(code)) showToast(tr('common.copied'), 'success');
          return false;
        },
      },
    ],
  });

const failed = (what: string, e: unknown) =>
  showToast(
    tr('common.label_value', {
      label: tr(what),
      value: (e as Error).message || tr('errors.network'),
    }),
    'error',
  );

async function send(daemon: string): Promise<boolean> {
  try {
    const code = await sendLog(daemon);
    showCode(code);
    return true;
  } catch (e) {
    failed('logs.upload_failed', e);
    return false;
  }
}

/** Without a daemon: all of them, in one zip. */
async function download(daemon?: string) {
  try {
    const { file, name } = await downloadLog(daemon);
    saveBlob(file, name);
    showToast(tr('logs.download_started'), 'success');
  } catch (e) {
    failed('logs.download_failed', e);
  }
}

function LogButton({
  label,
  busyLabel,
  onPress,
}: {
  label: string;
  busyLabel: string;
  onPress: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <WButton
      secondary
      label={busy ? busyLabel : label}
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        await onPress();
        setBusy(false);
      }}
    />
  );
}

const DownloadButton = ({ daemon }: { daemon?: string }) => (
  <LogButton
    label={tr(daemon ? 'logs.download' : 'logs.download_all')}
    busyLabel={tr('logs.downloading')}
    onPress={() => download(daemon)}
  />
);

function LogRow({
  daemon,
  info,
  sendable,
  savable,
  last,
}: {
  daemon: string;
  info: LogInfo;
  sendable: boolean;
  savable: boolean;
  last: boolean;
}) {
  const t = usePageColors();
  const [sent, setSent] = useState(false);
  const say = (part: keyof LogInfo, otherwise: string) =>
    tr(`logs.desc.${daemon}.${part}`, {
      defaultValue: info[part] || otherwise,
    });
  return (
    <View
      style={[
        styles.row,
        !last && [styles.line, { borderBottomColor: t.hairline }],
      ]}
    >
      <View style={styles.copy}>
        <Text style={[styles.name, { color: t.onSurface }]}>
          {say('name', daemon)}
        </Text>
        <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
          {say('component', tr('logs.component_unavailable'))}
        </Text>
        <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
          {tr('logs.when_to_send') +
            say('sendWhen', tr('logs.send_when_unavailable'))}
        </Text>
      </View>
      <View style={styles.actions}>
        {sendable && (
          <LogButton
            label={sent ? '✓' : tr('logs.send')}
            busyLabel={tr('logs.uploading')}
            onPress={async () => {
              if (await send(daemon)) setSent(true);
            }}
          />
        )}
        {savable && <DownloadButton daemon={daemon} />}
      </View>
    </View>
  );
}

export default function SendLogs() {
  const t = usePageColors();
  const tile = useTile();
  // An older daemon has no such page: stays hidden.
  const { data: logs } = useRead(['logs'], getLogs);
  const { available = false, downloadAvailable = false } = logs ?? {};
  const daemons =
    (logs && (available || downloadAvailable) && logs.daemons) || [];
  if (!daemons.length) return null;
  return (
    <View style={styles.section}>
      <SectionLabel
        minor
        title={tr('logs.section_title')}
        sub={tr('logs.section_sub')}
      />
      {downloadAvailable && (
        <View style={styles.all}>
          <DownloadButton />
        </View>
      )}
      <View style={[styles.card, tile]}>
        {daemons.map((daemon, i) => (
          <LogRow
            key={daemon}
            daemon={daemon}
            info={logs?.descriptions?.[daemon] ?? {}}
            sendable={available}
            savable={downloadAvailable}
            last={i === daemons.length - 1}
          />
        ))}
      </View>
      <Text style={[styles.hint, { color: t.outline }]}>
        {tr('logs.section_hint')}
      </Text>
      <Text style={[styles.hint, { color: t.outline }]}>
        {tr('logs.settings_privacy')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 28 },
  card: { marginTop: 6, borderRadius: 20, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  line: { borderBottomWidth: 1 },
  actions: { gap: 8 },
  all: { alignItems: 'flex-end', marginTop: 6, marginBottom: 2 },
  copy: { flex: 1, gap: 3 },
  name: { fontSize: 15, fontWeight: '600' },
  small: { fontSize: 12, lineHeight: 17.4 },
  hint: { marginTop: 10, marginHorizontal: 2, fontSize: 12, lineHeight: 18 },
  dialog: { alignItems: 'center', paddingTop: 16 },
  code: {
    marginBottom: 14,
    fontFamily: 'ui-monospace, monospace',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1,
  },
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  place: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 8,
  },
  placeText: { fontSize: 12, fontWeight: '600' },
});
