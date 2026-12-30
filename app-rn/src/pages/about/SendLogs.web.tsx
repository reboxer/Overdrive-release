// Browser: Diagnostics (send-logs.js): sends one daemon's log and shows the code to share. Hidden where the build can't.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { getLogs, sendLog, type LogInfo } from '@api/endpoints/logs';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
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

type Step = 'idle' | 'sending' | 'sent';

function LogRow({
  daemon,
  info,
  last,
}: {
  daemon: string;
  info: LogInfo;
  last: boolean;
}) {
  const t = usePageColors();
  const [step, setStep] = useState<Step>('idle');
  const say = (part: keyof LogInfo, otherwise: string) =>
    tr(`logs.desc.${daemon}.${part}`, {
      defaultValue: info[part] || otherwise,
    });
  const send = async () => {
    setStep('sending');
    try {
      const code = await sendLog(daemon);
      setStep('sent');
      showCode(code);
    } catch (e) {
      setStep('idle');
      showToast(
        tr('common.label_value', {
          label: tr('logs.upload_failed'),
          value: (e as Error).message,
        }),
        'error',
      );
    }
  };
  return (
    <Pressable
      accessibilityRole="button"
      disabled={step === 'sending'}
      onPress={send}
      style={[
        styles.row,
        !last && [styles.line, { borderBottomColor: t.hairline }],
        step === 'sending' && styles.busy,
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
      <Text style={[styles.action, { color: t.onSurfaceVariant }]}>
        {step === 'sent'
          ? '✓'
          : tr(step === 'sending' ? 'logs.uploading' : 'logs.send')}
      </Text>
    </Pressable>
  );
}

export default function SendLogs() {
  const t = usePageColors();
  const tile = useTile();
  // An older daemon has no such page: stays hidden.
  const { data: logs } = useRead(['logs'], getLogs);
  const daemons = (logs?.available && logs.daemons) || [];
  if (!daemons.length) return null;
  return (
    <View style={styles.section}>
      <SectionLabel
        minor
        title={tr('logs.section_title')}
        sub={tr('logs.section_sub')}
      />
      <View style={[styles.card, tile]}>
        {daemons.map((daemon, i) => (
          <LogRow
            key={daemon}
            daemon={daemon}
            info={logs?.descriptions?.[daemon] ?? {}}
            last={i === daemons.length - 1}
          />
        ))}
      </View>
      <Text style={[styles.hint, { color: t.outline }]}>
        {tr('logs.section_hint')}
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
  busy: { opacity: 0.6 },
  copy: { flex: 1, gap: 3 },
  name: { fontSize: 15, fontWeight: '600' },
  small: { fontSize: 12, lineHeight: 17.4 },
  action: { fontSize: 13 },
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
