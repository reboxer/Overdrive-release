// Shared: Module faults: the warnings the car's own telemetry shows. Read when opened and on Refresh; nothing
// is sent to the car.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { readModuleFaults } from '@api/endpoints/moduleFaults';
import { fullDay, clockTime } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import AutoGrid from '@components/cards/AutoGrid';
import { useNarrow } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import TabbedPage from '@components/layout/TabbedPage';
import { useSignInGate } from '@auth/signInGate';
import ModuleCard from './ModuleCard';

const COUNTS = [
  ['warningModules', 'warning_modules'],
  ['clearModules', 'clear_modules'],
  ['partialModules', 'partial_modules'],
  ['unavailableModules', 'unavailable_modules'],
  ['notScannedModules', 'not_scanned_modules'],
] as const;

const say = (key: string) => tr(`moduleFaults.${key}`);

export default function ModuleFaultsScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useWebTokens();
  const fs = sizes.fs;
  const narrow = useNarrow();
  const signIn = useSignInGate(s => s.needed);
  const {
    data: report,
    error: failure,
    reading: busy,
    again: refresh,
  } = useRead(['moduleFaults'], readModuleFaults, { off: signIn });
  const error = failure && !busy && !signIn ? failure.message : null;

  const copy = async () => {
    const ok = await copyText(JSON.stringify(report, null, 2)).catch(
      () => false,
    );
    showToast(say(ok ? 'copied' : 'copy_failed'), ok ? 'success' : 'error');
  };

  const at = report?.vehicleDataTimestamp || report?.timestamp;
  const modules = report?.modules ?? [];
  const sub = { color: t.onSurfaceVariant };
  const counts = report ? COUNTS : COUNTS.slice(0, 1);
  return (
    <TabbedPage header={header}>
      <View>
        <Text style={[styles.intro, sub, { fontSize: fs.label }]}>
          {say('page_subtitle')}
        </Text>
        <View
          style={[
            styles.note,
            { backgroundColor: t.warningSoft, borderColor: t.warning },
          ]}
        >
          <Text
            style={[
              styles.noteTitle,
              { color: t.onSurface, fontSize: fs.label },
            ]}
          >
            {say('scope_title')}
          </Text>
          <Text style={[styles.noteText, sub, { fontSize: fs.caption }]}>
            {say('scope_body')}
          </Text>
        </View>
        {error !== null && (
          <View
            accessibilityLiveRegion="polite"
            style={[
              styles.note,
              { backgroundColor: t.badSoft, borderColor: t.bad },
            ]}
          >
            <Text style={{ color: t.onSurface, fontSize: fs.label }}>
              {[say('load_error'), error].filter(Boolean).join(' ')}
            </Text>
          </View>
        )}
        <View style={styles.toolbar}>
          <WButton label={say('refresh')} onPress={refresh} disabled={busy} />
          <WButton
            secondary
            label={say('copy_report')}
            onPress={copy}
            disabled={!report}
          />
          <Text
            style={[
              styles.updated,
              narrow && styles.ownLine,
              { color: t.outline, fontSize: fs.caption },
            ]}
          >
            {`${say('last_updated')}: ${
              at ? `${fullDay(at)}, ${clockTime(at)}` : '—'
            }`}
          </Text>
        </View>
        <AutoGrid min={125} gap={10}>
          {counts.map(([field, key]) => (
            <View
              key={field}
              style={[styles.count, { backgroundColor: t.tile }]}
            >
              <Text style={[styles.number, { color: t.onSurface }]}>
                {report ? report.summary?.[field] ?? 0 : '—'}
              </Text>
              <Text style={{ color: t.outline, fontSize: fs.caption }}>
                {say(key)}
              </Text>
            </View>
          ))}
        </AutoGrid>
        <View style={styles.modules}>
          {modules.length > 0 ? (
            <AutoGrid min={290} gap={14}>
              {modules.map((m, i) => (
                <ModuleCard key={m.id ?? i} module={m} />
              ))}
            </AutoGrid>
          ) : (
            (report || busy) && (
              <Text style={[styles.empty, sub, { fontSize: fs.label }]}>
                {say(report ? 'empty' : 'loading')}
              </Text>
            )
          )}
        </View>
        <Text style={[styles.foot, { color: t.outline, fontSize: fs.caption }]}>
          {say('dtc_note')}
        </Text>
      </View>
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: 16, lineHeight: 20 },
  note: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderRadius: 12,
  },
  noteTitle: { fontWeight: '700' },
  noteText: { marginTop: 4, lineHeight: 19 },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  updated: { marginStart: 'auto' },
  ownLine: { width: '100%' },
  count: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16 },
  number: {
    marginBottom: 2,
    fontSize: 24,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  modules: { marginTop: 18 },
  empty: { paddingVertical: 36, textAlign: 'center' },
  foot: { marginTop: 18, lineHeight: 19 },
});
