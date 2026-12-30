// Shared: how an automation last ran, on its card, and the dialog with its recent runs.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getRuns, type RunEntry } from '@api/endpoints/automation';
import WButton from '@components/buttons/WButton';
import { showDialog } from '@components/dialog/dialog';
import { useAutomations } from '@features/automations/automationsStore';
import { useRead } from '@hooks/useRead';
import { shortWhen } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import {
  againText,
  checkText,
  lengthText,
  problemText,
  reasonText,
  say,
  sourceText,
  statusText,
  stepStatusText,
  toneOf,
  useNamesOfSteps,
  whenText,
  type Tone,
} from './runTexts';

function useTone(): Record<Tone, [color: string, soft: string]> {
  const t = usePageColors();
  return {
    ok: [t.online, t.successSoft],
    error: [t.bad, t.badSoft],
    warn: [t.warning, t.warningSoft],
    info: [t.tertiary, t.tertiarySoft],
    muted: [t.onSurfaceVariant, t.wellStrong],
  };
}

const STOPPED = ['aborted', 'interrupted', 'skipped'];

/** `steps`: with what each action came to. */
function Entry({ entry, steps }: { entry: RunEntry; steps?: boolean }) {
  const t = usePageColors();
  const tones = useTone();
  const names = useNamesOfSteps();
  const [color, soft] = tones[toneOf(entry.status)];
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const problem = problemText(entry, names);
  const took = lengthText(entry);
  return (
    <View style={styles.entry}>
      <View style={styles.head}>
        <Text
          style={[
            styles.badge,
            { color, backgroundColor: soft, fontSize: sizes.fs.caption },
          ]}
        >
          {statusText(entry.status)}
        </Text>
        <Text style={text}>{whenText(entry.at, shortWhen(entry.at))}</Text>
        {!!took && <Text style={text}>{took}</Text>}
      </View>
      <Text style={[text, { color: t.onSurface }]}>
        {[sourceText(entry, names), ...againText(entry)].join(' · ')}
      </Text>
      {!!problem && (
        <Text
          style={[
            text,
            { color: STOPPED.includes(entry.status) ? t.warning : t.bad },
          ]}
        >
          {problem}
        </Text>
      )}
      {steps &&
        entry.run &&
        entry.steps?.map((step, i) => {
          const bad = step.status === 'failed' || step.status === 'aborted';
          const tint =
            step.status === 'ok' ? t.online : tones[toneOf(step.status)][0];
          const why = bad && reasonText(step);
          const quiet = step.status === 'skipped' || step.status === 'pending';
          return (
            <View key={i} style={[styles.step, { borderColor: t.hairline }]}>
              <View style={styles.between}>
                <Text style={[text, !quiet && { color: t.onSurface }]}>
                  {names.action(step.type)}
                </Text>
                <Text
                  style={[
                    styles.strong,
                    { color: tint, fontSize: sizes.fs.caption },
                  ]}
                >
                  {stepStatusText(step.status)}
                </Text>
              </View>
              {!!why && (
                <Text style={[text, { color: tint }]}>
                  {step.failedAction
                    ? `${names.action(step.failedAction)}: ${why}`
                    : why}
                </Text>
              )}
            </View>
          );
        })}
      {steps && !!entry.moreSteps && (
        <Text style={text}>
          {tr('automation.run_more_steps', {
            count: entry.moreSteps,
            n: entry.moreSteps,
          })}
        </Text>
      )}
    </View>
  );
}

function History({ id, name }: { id: string; name: string }) {
  const t = usePageColors();
  const { data, failed } = useRead(['automation', 'runs', id], () =>
    getRuns(id),
  );
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <View style={styles.history}>
      {!!name && (
        <Text
          style={[
            styles.strong,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {name}
        </Text>
      )}
      {data?.map((entry, i) => (
        <View
          key={i}
          style={
            i > 0 && [styles.step, styles.next, { borderColor: t.hairline }]
          }
        >
          <Entry steps entry={entry} />
        </View>
      ))}
      {!data?.length && (
        <Text style={text}>
          {data
            ? say('history_empty')
            : failed
            ? say('history_failed')
            : tr('common.loading')}
        </Text>
      )}
    </View>
  );
}

const openHistory = (id: string, name: string) =>
  showDialog({
    title: say('history_title'),
    content: <History id={id} name={name} />,
    actions: [{ id: 'close', label: tr('common.close') }],
  });

export function LastRun({ id, name }: { id: string; name: string }) {
  const t = usePageColors();
  const tones = useTone();
  const names = useNamesOfSteps();
  const { lastRun, lastCheck } = useAutomations(s => s.runs[id]) ?? {};
  if (!lastRun && !lastCheck) return null;
  const tone = lastRun && toneOf(lastRun.status);
  const edge =
    tone === 'error' || tone === 'warn' ? tones[tone][0] : 'transparent';
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <View
      style={[styles.box, { backgroundColor: t.well, borderStartColor: edge }]}
    >
      <View style={styles.between}>
        <Text
          style={[
            styles.strong,
            styles.label,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
          ]}
        >
          {say('last')}
        </Text>
        <WButton
          bare
          label={say('history')}
          onPress={() => openHistory(id, name)}
        />
      </View>
      {lastRun ? (
        <Entry entry={lastRun} />
      ) : (
        <Text style={[text, { color: t.onSurface }]}>{say('not_yet')}</Text>
      )}
      {lastCheck && (
        <Text style={text}>
          {lastRun
            ? `${say('since')}: ${checkText(lastCheck, names)}`
            : checkText(lastCheck, names)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 4,
    paddingBottom: 10,
    paddingHorizontal: 12,
    borderStartWidth: 3,
    borderRadius: 14,
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: { letterSpacing: 0.8, textTransform: 'uppercase' },
  strong: { fontWeight: '600' },
  entry: { gap: 4 },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  step: { paddingTop: 6, borderTopWidth: 1 },
  next: { paddingTop: 12 },
  history: { gap: 12 },
});
