// Shared: what the dock says about safety, and its diagnostics.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { GUARDS } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import Input from '@components/forms/SelectField';
import { useWebTokens } from '@theme/webTokens';
import {
  switchGuard,
  useAutomations,
} from '@features/automations/automationsStore';
import { saveDiag, useDiag } from '../stores/diagStore';
import { Block, Note, SwitchLine } from '../parts';
import StepUpSection from '../StepUpSection';
import { say } from './words';

const guardKey = (guard: string) =>
  `automation.safety_${guard.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`)}`;

export function Safety() {
  const { settings, failed, busy } = useAutomations(
    useShallow(s => ({ settings: s.settings, failed: s.failed, busy: s.busy })),
  );
  return (
    <>
      <Note text={tr('automation.safety_warning')} />
      {settings ? (
        GUARDS.map(g => (
          <SwitchLine
            key={g}
            name={tr(guardKey(g))}
            desc={tr(`${guardKey(g)}_desc`)}
            value={settings.guards[g]}
            disabled={busy}
            onChange={on => switchGuard(g, on)}
          />
        ))
      ) : (
        <Note
          tone={failed.settings ? 'bad' : undefined}
          text={tr(
            `automation.safety_${failed.settings ? 'unavailable' : 'loading'}`,
          )}
        />
      )}
      <View style={styles.after}>
        <Note text={tr('automation.safety_always_on')} />
      </View>
      <StepUpSection />
    </>
  );
}

export function Diagnostics() {
  const t = useWebTokens();
  const { diag, failed, busy } = useDiag(
    useShallow(s => ({ diag: s.diag, failed: s.failed, busy: s.busy })),
  );
  if (!diag)
    return (
      <Note
        tone={failed ? 'bad' : undefined}
        text={say(failed ? 'rkdiag_unavailable' : 'rkdiag_loading')}
      />
    );
  const mcu = diag.mcuStatus;
  const stats = [
    [
      'rkdiag_mcu_status',
      mcu !== undefined && mcu >= 0
        ? String(mcu)
        : say('rkdiag_mcu_unavailable'),
    ],
    ['rkdiag_active_format', say(`rkdiag_format_${diag.frameFormat}_short`)],
    [
      'rkdiag_rail',
      say(
        diag.localRailEnabled === false
          ? 'rkdiag_rail_disabled'
          : 'rkdiag_rail_enabled',
      ),
    ],
  ];
  return (
    <>
      <Note text={say('rkdiag_intro')} />
      <Block title={say('rkdiag_format')}>
        <Input
          stretch
          label={say('rkdiag_format')}
          options={(['fixed', 'dynamic'] as const).map(f => ({
            value: f,
            label: say(`rkdiag_format_${f}`),
          }))}
          value={diag.frameFormat}
          disabled={busy}
          onChange={frameFormat => saveDiag({ frameFormat })}
        />
        <Note text={say('rkdiag_format_warning')} />
      </Block>
      <SwitchLine
        name={say('rkdiag_gate')}
        desc={say('rkdiag_gate_desc')}
        value={diag.mcuReadyGate}
        disabled={busy}
        onChange={mcuReadyGate => saveDiag({ mcuReadyGate })}
      />
      <View style={styles.stats}>
        {stats.map(([key, value]) => (
          <View key={key} style={[styles.stat, { backgroundColor: t.cssWell }]}>
            <Note text={say(key)} />
            <Text style={[styles.strong, { color: t.onSurface }]}>{value}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  strong: { fontWeight: '600', fontSize: sizes.fs.label },
  after: { paddingVertical: 10 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  stat: { flexGrow: 1, gap: 4, padding: 12, borderRadius: 14 },
});
