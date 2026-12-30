// Shared: Muse's calls to the car, the newest first.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { museApi, type MuseCall, type MuseTool } from '@api/endpoints/muse';
import { put, readAgain } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { confirm } from '@components/dialog/dialog';
import LoadFailed from '@components/feedback/LoadFailed';
import Note from '@components/feedback/Note';
import StatusBadge from '@components/feedback/StatusBadge';
import SmallChips from '@components/forms/SmallChips';
import { ActivityIcon, RefreshCwIcon } from '@components/icons/lucide';
import {
  callLine,
  callTitle,
  outcome,
  plain,
  say,
} from '@features/muse/museText';
import {
  attempt,
  CALLS,
  STATUS,
  useMuseCalls,
  useMuseTools,
} from '@features/muse/useMuse';

const MORE = 30;

function CallRow({
  call,
  tools,
  first,
}: {
  call: MuseCall;
  tools: MuseTool[] | null;
  first: boolean;
}) {
  const t = usePageColors();
  const what = plain(call.s, 200);
  return (
    <View
      style={[
        styles.call,
        !first && [styles.line, { borderTopColor: t.hairline }],
      ]}
    >
      <View style={styles.head}>
        <Text
          style={[
            styles.title,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {callTitle(call, tools)}
        </Text>
        <StatusBadge {...outcome(call)} />
      </View>
      {!!what && (
        <Text style={{ color: t.onSurface, fontSize: sizes.fs.label }}>
          {what}
        </Text>
      )}
      <Note small text={callLine(call)} />
    </View>
  );
}

export default function ActivityCard() {
  const { data: calls, failed, again } = useMuseCalls();
  const { data: tools } = useMuseTools();
  const [controlOnly, setControlOnly] = useState(false);
  const [most, setMost] = useState(MORE);
  const [busy, setBusy] = useState(false);

  const controls = new Set(
    tools?.filter(x => x.scope === 'control').map(x => x.name),
  );
  const shown = (calls ?? []).filter(
    c => !controlOnly || (c.tool && controls.has(c.tool)),
  );
  const clear = async () => {
    const ok = await confirm({
      title: say('audit_clear_confirm_title'),
      message: say('audit_clear_confirm_body'),
      confirmLabel: tr('common.clear'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    if (await attempt(museApi.clearCalls, 'audit_clear_failed')) {
      await put<MuseCall[]>(CALLS, []);
      showToast(say('audit_cleared'), 'success');
    }
    setBusy(false);
  };
  return (
    <WCard icon={ActivityIcon} title={say('audit_title')}>
      <View style={styles.bar}>
        <SmallChips
          options={[{ key: 'control', label: say('audit_control_only') }]}
          selected={controlOnly ? ['control'] : []}
          onToggle={(_, on) => {
            setControlOnly(on);
            setMost(MORE);
          }}
        />
        <View style={styles.buttons}>
          <WButton
            quiet
            icon={RefreshCwIcon}
            label={tr('common.refresh')}
            onPress={() => {
              again();
              readAgain(STATUS);
            }}
          />
          <WButton
            danger
            secondary
            label={tr('common.clear')}
            disabled={!calls?.length || busy}
            onPress={clear}
          />
        </View>
      </View>
      {!calls &&
        (failed ? (
          <LoadFailed text={say('audit_load_failed')} onRetry={again} />
        ) : (
          <Note text={tr('common.loading')} />
        ))}
      {calls && !shown.length && (
        <Note
          text={say(calls.length ? 'audit_empty_control' : 'audit_empty')}
        />
      )}
      {shown.slice(0, most).map((c, i) => (
        <CallRow key={`${c.t}-${i}`} call={c} tools={tools} first={i === 0} />
      ))}
      {shown.length > most && (
        <View style={styles.buttons}>
          <WButton
            secondary
            label={say('audit_more')}
            onPress={() => setMost(most + MORE)}
          />
        </View>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  buttons: { flexDirection: 'row', gap: 8 },
  call: { gap: 4, paddingVertical: 12 },
  line: { borderTopWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontWeight: '600' },
});
