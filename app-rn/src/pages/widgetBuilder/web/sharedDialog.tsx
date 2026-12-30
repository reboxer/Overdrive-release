// Browser: one shared widget up close: what it reads, rating or reporting it, and changing your own.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SharedWidget } from './customWidgets';
import { timeAgo } from '@i18n/dateText';
import { sizes } from '@theme/sizes';
import { showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import { formDialog } from '@components/dialog/formDialog';
import FormField from '@components/forms/FormField';
import { RateStars } from '@components/forms/Stars';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import Note from '@components/feedback/Note';
import {
  addToCar,
  editCopy,
  ownCopy,
  pushLatest,
  rate,
  remove,
  report,
} from './communityStore';
import { Widget } from './engine/widget';
import Facts from './Facts';
import { editShared } from './sharing';
import { signalLabel } from './signals';
import { say } from './text';
import WidgetStill from './WidgetStill';

const askReport = (id: string) =>
  formDialog({
    title: say('cm_report_title'),
    confirmLabel: say('cm_report'),
    initial: { reason: '' },
    render: (v, change) => (
      <>
        <Note>{say('cm_report_body')}</Note>
        <FormField
          autoFocus
          name={say('cm_report_placeholder')}
          placeholder={say('cm_report_placeholder')}
          maxLength={300}
          value={v.reason}
          onChangeText={reason => change({ reason })}
        />
      </>
    ),
    submit: v => report(id, v.reason.trim()),
  });

function Details({ item }: { item: SharedWidget }) {
  const t = usePageColors();
  const dialog = useDialogControl();
  const soft = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const reads = item.widget ? new Widget(item.widget).signals() : [];
  const own = [
    { id: 'edit', label: 'cm_edit_details' },
    ...(ownCopy(item.id) ? [{ id: 'push', label: 'cm_push' }] : []),
    { id: 'remove', label: 'cm_remove', danger: true },
  ];
  return (
    <View style={styles.stack}>
      <Text style={soft}>{say('cm_by', { name: item.authorName || '—' })}</Text>
      <WidgetStill
        doc={item.widget}
        label={say('cm_preview_of', { name: item.name })}
        height={190}
        radius={12}
        pad={8}
      />
      {!!item.description && <Text style={soft}>{item.description}</Text>}
      <Facts item={item}>
        {!!item.updatedMs && (
          <Text style={soft}>
            {say('cm_updated', { when: timeAgo(item.updatedMs) })}
          </Text>
        )}
      </Facts>
      {reads.length > 0 && (
        <Note>
          {say('cm_reads', { list: reads.map(signalLabel).join(', ') })}
        </Note>
      )}
      <View style={styles.row}>
        <Text
          style={[
            styles.label,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {say('cm_rate')}
        </Text>
        <RateStars average={item.ratingAvg} onRate={n => rate(item.id, n)} />
      </View>
      <View style={styles.row}>
        <WButton
          secondary
          label={say('cm_report')}
          onPress={() => askReport(item.id)}
        />
        {item.mine &&
          own.map(a => (
            <WButton
              key={a.id}
              secondary
              danger={'danger' in a}
              label={say(a.label)}
              onPress={() => dialog.close(a.id)}
            />
          ))}
      </View>
    </View>
  );
}

export async function openShared(item: SharedWidget): Promise<void> {
  const chosen = await showDialog({
    title: item.name,
    wide: true,
    content: <Details item={item} />,
    actions: [
      { id: 'close', label: say('close') },
      ...(item.widget
        ? [
            { id: 'copy', label: say('cm_copy') },
            { id: 'add', label: say('cm_add'), primary: true },
          ]
        : []),
    ],
  });
  if (chosen === 'edit') editShared(item);
  if (chosen === 'push') pushLatest(item);
  if (chosen === 'remove') remove(item);
  if (chosen === 'copy') editCopy(item);
  if (chosen === 'add') addToCar(item);
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  label: { fontWeight: '600' },
});
