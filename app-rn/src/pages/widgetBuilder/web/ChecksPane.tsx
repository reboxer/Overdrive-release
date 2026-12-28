// Browser: what the car would refuse in this widget, and what it costs to draw.
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import { useBuilder } from './builderStore';
import { MAX_LAYERS } from './engine';
import { typeLabel } from './library';
import { blockers, unknownWords } from './problems';
import { signalOf, usedSignals } from './signals';
import { Code, rich, say } from './text';

interface Check {
  id: string;
  kind: 'ok' | 'info' | 'warn' | 'bad';
  title: string;
  /** One paragraph each. */
  lines: React.ReactNode[];
}
const MARK = { ok: '✓', info: 'i', warn: '!', bad: '✕' };

const codes = (names: string[]) =>
  names.map((n, i) => (
    <React.Fragment key={n}>
      {i > 0 && ', '}
      <Code>{n}</Code>
    </React.Fragment>
  ));

export function useChecks(): { checks: Check[]; issues: number } {
  const { doc, widget } = useBuilder(
    useShallow(s => ({
      doc: s.doc,
      widget: s.widget,
    })),
  );
  return useMemo(() => {
    const wrong = blockers({ doc, widget });
    const skipped = widget.layers.filter(l => l.error);
    const loops = widget.layers.filter(l => l.loop && !l.error);
    const used = usedSignals(widget);
    const known = used.filter(signalOf);
    const unknown = used.filter(k => !signalOf(k));
    const live = known.filter(k => signalOf(k)?.live);
    const channels = widget.mqttChannels();
    const n = doc.layers.length;
    const plain = (id: string, kind: Check['kind'] = 'ok'): Check => ({
      id,
      kind,
      title: say(id),
      lines: [say(`${id}_body`)],
    });
    const checks: (Check | false)[] = [
      wrong.length > 0 && {
        id: 'fix',
        kind: 'bad',
        title: say('chk_fix'),
        lines: wrong,
      },
      skipped.length > 0 && {
        id: 'skipped',
        kind: 'warn',
        title: say('chk_skipped'),
        lines: [
          say('chk_skipped_body', {
            list: skipped.map(l => `“${l.src?.type}”`).join(', '),
          }),
        ],
      },
      plain('chk_runs'),
      loops.length > 0
        ? {
            id: 'loop',
            kind: 'info',
            title: say('chk_loop'),
            lines: [
              say('chk_loop_body', {
                names: loops
                  .map(l => `“${l.src.name || typeLabel(l.type)}”`)
                  .join(', '),
              }),
            ],
          }
        : plain('chk_idle'),
      unknown.length > 0 && {
        id: 'unknown',
        kind: 'warn',
        title: say('chk_unknown'),
        lines: unknown.map(unknownWords),
      },
      known.length > 0 && {
        id: 'reads',
        kind: 'ok',
        title: say('chk_reads', { n: known.length }),
        lines: [
          <>
            {codes(known)} {say('chk_reads_body')}
          </>,
        ],
      },
      live.length > 0 && {
        id: 'live',
        kind: 'info',
        title: say('chk_live'),
        lines: [
          <>
            {codes(live)} {say('chk_live_body')}
          </>,
        ],
      },
      channels.length > 0 && {
        id: 'mqtt',
        kind: 'info',
        title: say('chk_mqtt'),
        lines: [rich('chk_mqtt_body', { list: codes(channels) })],
      },
      plain('chk_safe'),
      {
        id: 'layers',
        kind: n > MAX_LAYERS ? 'bad' : 'ok',
        title: say('chk_layers', { n, max: MAX_LAYERS }),
        lines: [say('chk_layers_body')],
      },
    ];
    return {
      checks: checks.filter(c => c !== false),
      issues: wrong.length + skipped.length + unknown.length,
    };
  }, [doc, widget]);
}

export function ChecksPane({ checks }: { checks: Check[] }) {
  const t = useWebTokens();
  const look = {
    ok: { backgroundColor: t.primarySoft, color: t.primary },
    info: { backgroundColor: t.tertiarySoft, color: t.tertiary },
    warn: { backgroundColor: t.warningSoft, color: t.warning },
    bad: { backgroundColor: t.badSoft, color: t.bad },
  };
  return (
    <View style={styles.list}>
      {checks.map((c, i) => (
        <View
          key={c.id}
          style={[
            styles.check,
            i > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
          ]}
        >
          <Text style={[styles.mark, look[c.kind]]}>{MARK[c.kind]}</Text>
          <View style={styles.flex}>
            <Text
              style={[
                styles.title,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {c.title}
            </Text>
            {c.lines.map((line, j) => (
              <Text
                key={j}
                style={[
                  styles.line,
                  { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
                ]}
              >
                {line}
              </Text>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  list: { marginTop: 8 },
  check: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 28,
    textAlign: 'center',
  },
  title: { marginBottom: 2, fontWeight: '600' },
  line: { lineHeight: 19, overflowWrap: 'anywhere' } as object,
});
