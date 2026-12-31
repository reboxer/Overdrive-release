// Shared: the automations on this car, what they may do, their backup, and the sounds they can play.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { canPickFile } from '@platform/pickFile';
import { sizes } from '@theme/sizes';
import SelectField from '@components/forms/SelectField';
import SettingRow from '@components/rows/SettingRow';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import type { BackupOf } from '@api/endpoints/automation';
import { modeOptions } from './AddTab';
import AudioCard from './AudioCard';
import {
  allowShell,
  exportAll,
  importAll,
  modeOf,
  openForm,
  removeAutomation,
  runOne,
  setMode,
  setSort,
  sorted,
  SORTS,
  useAutomations,
} from '@features/automations/automationsStore';
import ClusterSizeRow from './ClusterSizeRow';
import { openPublish } from './community/publishDialog';
import { icon } from '@features/automations/rules/looks';
import {
  recipe,
  runsText,
  shownName,
} from '@features/automations/rules/recipe';
import { LastRun } from './LastRun';
import RuleCard from './RuleCard';
import { Head, useNames, Waiting } from '@features/automations/shared';
import { SwitchRow } from '@components/rows/controlRows';
import { useCompact } from '@components/layout/layout';
import EmptyState from '@components/feedback/EmptyState';
import Dot from '@components/feedback/Dot';
import { CALM_DOT } from '@components/motion/motion';
import { DownloadIcon, PlusIcon, UploadIcon } from '@components/icons/lucide';

const SORT_TEXTS = { enabled: 'enabled_first', disabled: 'disabled_first' };
const sortText = (s: (typeof SORTS)[number]) =>
  tr(`automation.sort_${SORT_TEXTS[s as 'enabled'] ?? s}`);

/** The browser keeps the file; in the car there is nowhere to pick one from. */
export function BackupButtons({ of }: { of: BackupOf }) {
  if (!canPickFile) return null;
  return (
    <View style={styles.buttons}>
      <WButton
        secondary
        icon={DownloadIcon}
        label={tr('automation.backup_export')}
        onPress={() => exportAll(of)}
      />
      <WButton
        secondary
        icon={UploadIcon}
        label={tr('automation.backup_import')}
        onPress={() => importAll(of)}
      />
    </View>
  );
}

function List() {
  const t = usePageColors();
  const { automations, schema, sort, failed } = useAutomations(
    useShallow(s => ({
      automations: s.automations,
      schema: s.schema,
      sort: s.sort,
      failed: s.failed,
    })),
  );
  const names = useNames();
  const compact = useCompact();
  if (!automations)
    return <Waiting failed={failed.automations || failed.schema} />;
  const list = sorted(automations, sort);
  if (!list.length)
    return (
      <EmptyState
        quiet
        icon={icon('when')}
        title={tr('automation.empty_p')}
        text={tr('automation.empty_hint')}
      >
        <WButton
          label={tr('automation.add_automation')}
          onPress={() => openForm(null)}
        />
      </EmptyState>
    );
  return (
    <>
      <Head title={tr('automation.list_title')}>
        <WButton
          secondary
          icon={PlusIcon}
          label={tr('automation.add_automation')}
          onPress={() => openForm(null)}
        />
      </Head>
      {list.length > 1 && (
        <View style={styles.sort}>
          <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
            {tr('automation.sort_by')}
          </Text>
          <SelectField
            label={tr('automation.sort_by')}
            options={SORTS.map(s => ({ value: s, label: sortText(s) }))}
            value={sort}
            onChange={setSort}
          />
        </View>
      )}
      {list.map(([id, a]) => {
        const mode = modeOf(a);
        const dot = {
          automatic: t.online,
          manual: t.warning,
          disabled: t.outline,
        }[mode];
        return (
          <RuleCard
            key={id}
            name={shownName(a.name)}
            info={runsText(a)}
            lines={schema ? recipe(a, schema, names) : []}
            dim={mode === 'disabled'}
            run={() => runOne(id)}
            onPublish={() => openPublish(id)}
            copyLabel={tr('automation.copy_automation')}
            onCopy={() => openForm(null, a)}
            editLabel={tr('automation.edit_automation')}
            onEdit={() => openForm(id, a)}
            onDelete={() => removeAutomation(id)}
          >
            <LastRun id={id} name={shownName(a.name)} />
            <View style={[styles.mode, compact && styles.modeNarrow]}>
              <View style={styles.state}>
                <Dot
                  color={dot}
                  motion={mode === 'automatic' ? CALM_DOT : undefined}
                />
                <Text
                  style={{
                    color: t.onSurfaceVariant,
                    fontSize: sizes.fs.label,
                  }}
                >
                  {tr(`automation.mode_${mode}`)}
                </Text>
              </View>
              <SelectField
                label={tr('automation.mode_label')}
                options={modeOptions()}
                value={mode}
                onChange={m => setMode(id, m)}
              />
            </View>
          </RuleCard>
        );
      })}
    </>
  );
}

const say = (key: string) => tr(`automation.${key}`);

export default function AutomationsTab() {
  const settings = useAutomations(s => s.settings);
  return (
    <>
      <List />
      <WCard title={say('settings_title')}>
        <SwitchRow
          name={say('allow_shell')}
          desc={say('allow_shell_desc')}
          value={!!settings?.allowShell}
          disabled={!settings}
          onChange={allowShell}
        />
        <ClusterSizeRow />
      </WCard>
      {canPickFile && (
        <WCard title={say('backup_title')}>
          <SettingRow
            last
            stack
            name={say('backup_name')}
            desc={say('backup_desc')}
            control={<BackupButtons of="automations" />}
          />
        </WCard>
      )}
      <AudioCard />
    </>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sort: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modeNarrow: { flexDirection: 'column', alignItems: 'stretch' },
  state: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
