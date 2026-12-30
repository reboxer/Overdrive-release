// Browser: sharing a widget with the community, changing what is shared, and deleting one from the car.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getPublished } from '@api/endpoints/community';
import {
  CATEGORIES,
  getShared,
  publishShared,
  updateShared,
  type Category,
  type OwnWidget,
  type SharedText,
  type SharedWidget,
} from './customWidgets';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { confirm, showDialog } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import { formDialog } from '@components/dialog/formDialog';
import FormField, { FormGroup } from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import { SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { ensureSaved, openSection, removeFromCar } from './actions';
import { useBuilder } from './builderStore';
import { communityWords, loadFirst, refresh, unshare } from './communityStore';
import type { WidgetDoc } from './engine/types';
import { Widget } from './engine/widget';
import { MAX_NAME, docProblems, hasLink } from './engine/checks';
import { isShared, loadMine, nameOf, useMine } from './mine';
import { say } from './text';
import WidgetStill from './WidgetStill';

const AUTHOR_KEY = 'odw.community.author';
const MAX_AUTHOR = 40;
const MAX_DESCRIPTION = 500;

/** The readings each category is about. */
const ABOUT: [Category, RegExp][] = [
  ['road', /^hazard_/],
  ['tyres', /^tyre_/],
  ['charging', /^(is_charging|is_dcfc|charge_|charging_)/],
  ['trip', /^trip_/],
  [
    'driving',
    /^(speed|power|accel_pct|brake_pct|motor_|altitude_m|grade_pct|driving|reversing)$/,
  ],
  ['battery', /^(soc|ev_range_km|calibrated_range_km|fuel_pct|is_phev)$/],
];
function likelyCategory(doc: WidgetDoc): Category {
  const names = new Widget(doc).names();
  const scores = ABOUT.map(([category, about]) => ({
    category,
    score:
      names.filter(n => about.test(n)).length +
      (category === 'road'
        ? 3 * doc.layers.filter(l => l.type === 'road').length
        : 0),
  }));
  const best = scores.reduce((a, b) => (b.score > a.score ? b : a));
  return best.score ? best.category : 'other';
}

function TextFields<T extends SharedText>({
  values: v,
  change,
}: {
  values: T;
  change: (c: Partial<SharedText>) => void;
}) {
  return (
    <>
      <FormField
        label={say('cm_field_name')}
        maxLength={MAX_NAME}
        value={v.name}
        onChangeText={name => change({ name })}
      />
      <FormField
        label={say('cm_field_desc')}
        lines={3}
        maxLength={MAX_DESCRIPTION}
        value={v.description}
        onChangeText={description => change({ description })}
      />
      <FormGroup label={say('cm_field_category')}>
        <SelectField<Category>
          stretch
          label={say('cm_field_category')}
          options={CATEGORIES.map(c => ({ value: c, label: say(`cat_${c}`) }))}
          value={v.category}
          onChange={category => change({ category })}
        />
      </FormGroup>
    </>
  );
}

const trimmed = (v: SharedText): SharedText => ({
  name: v.name.trim(),
  description: v.description.trim(),
  category: v.category,
});
/** Says what is wrong; true when it can be sent. */
function check(problem: string | false): boolean {
  if (problem) showToast(say(problem), 'error');
  return !problem;
}

/** The name used last here, or for sharing automations. */
async function lastAuthor(): Promise<string> {
  try {
    const saved = JSON.parse(remembered(AUTHOR_KEY) ?? 'null');
    if (typeof saved === 'string' && saved) return saved;
  } catch {
    // asks the car
  }
  const published = await getPublished().catch(() => null);
  return (published?.author ?? '').slice(0, MAX_AUTHOR);
}

async function openPublish(w: OwnWidget): Promise<void> {
  const update = isShared(w);
  const [author, shared] = await Promise.all([
    lastAuthor(),
    update && w.communityId ? getShared(w.communityId) : null,
  ]);
  const linkInFile = docProblems(w.doc).some(
    p => p.code === 'link' || p.why === 'link',
  );
  await formDialog({
    title: say(update ? 'cm_publish_update_title' : 'cm_publish_title'),
    confirmLabel: say(update ? 'cm_publish_update' : 'cm_publish'),
    initial: {
      authorName: author,
      name: shared?.name ?? w.doc.name ?? '',
      description: shared?.description ?? w.doc.about ?? '',
      category: shared?.category ?? likelyCategory(w.doc),
    },
    render: (v, change) => (
      <>
        <Note>{say('cm_publish_note')}</Note>
        <FormField
          label={say('cm_field_author')}
          maxLength={MAX_AUTHOR}
          value={v.authorName}
          onChangeText={authorName => change({ authorName })}
        />
        <TextFields values={v} change={change} />
      </>
    ),
    submit: async v => {
      const text = trimmed(v);
      const authorName = v.authorName.trim();
      const links =
        linkInFile || [authorName, text.name, text.description].some(hasLink);
      if (
        !check(
          !authorName
            ? 'cm_err_author'
            : !text.name
            ? 'cm_err_name'
            : links && 'cap_link',
        )
      )
        return false;
      const r = await publishShared({ ...text, authorName, localId: w.id });
      if (!r.ok) {
        showToast(communityWords(r, 'cm_publish_failed'), 'error');
        return false;
      }
      remember(AUTHOR_KEY, JSON.stringify(authorName));
      showToast(
        say(r.data.updated ? 'cm_published_update' : 'cm_published', {
          name: text.name,
        }),
        'success',
      );
      loadMine();
      loadFirst();
      return true;
    },
  });
}

/** The car shares the copy it has saved, so the latest edits are saved first. */
export async function share(id: string): Promise<void> {
  if (!(await ensureSaved(id))) return;
  const w = useMine.getState().list.find(x => x.id === id);
  if (w) await openPublish(w);
}

/** Shares the open widget, saving a new one first. */
export async function shareOpen(): Promise<void> {
  if (!(await ensureSaved(useBuilder.getState().docId))) return;
  const { docId } = useBuilder.getState();
  if (docId) await share(docId);
}

export async function editShared(item: SharedWidget): Promise<void> {
  const initial: SharedText = item;
  await formDialog({
    title: say('cm_edit_details'),
    confirmLabel: say('save_changes'),
    initial: trimmed(initial),
    render: (v, change) => <TextFields values={v} change={change} />,
    submit: async v => {
      const text = trimmed(v);
      const links = [text.name, text.description].some(hasLink);
      if (!check(!text.name ? 'cm_err_name' : links && 'cap_link'))
        return false;
      const r = await updateShared(item.id, text);
      showToast(
        r.ok ? say('cm_updated_ok') : communityWords(r, 'cm_update_failed'),
        r.ok ? 'success' : 'error',
      );
      if (r.ok) refresh(item.id);
      return r.ok;
    },
  });
}

function Picker({ list }: { list: OwnWidget[] }) {
  const t = usePageColors();
  const dialog = useDialogControl();
  return (
    <View style={styles.list}>
      <Note>{say('cm_pick_body')}</Note>
      {list.map(w => (
        <Pressable
          key={w.id}
          accessibilityRole="button"
          onPress={() => dialog.close(w.id)}
          style={[styles.item, { backgroundColor: t.well }]}
        >
          <WidgetStill doc={w.doc} width={120} height={72} pad={6} />
          <View style={styles.flex}>
            <Text
              style={[
                styles.name,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {nameOf(w)}
            </Text>
            <Text
              style={{
                color: t.onSurfaceVariant,
                fontSize: sizes.fs.caption,
              }}
            >
              {say(w.communityId ? 'share_update' : 'cm_publish')}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Asks which saved widget to share. */
export async function chooseToShare(): Promise<void> {
  await loadMine();
  const mine = useMine.getState();
  if (mine.state === 'failed') return showToast(say('mine_error'), 'error');
  const list = mine.list.filter(w => w.source !== 'community');
  if (!list.length) {
    const design = await confirm({
      title: say('cm_pick_none_title'),
      message: say('cm_pick_none_body'),
      confirmLabel: say('mine_design'),
      cancelLabel: say('cancel'),
    });
    if (design) openSection('design');
    return;
  }
  const id = await showDialog({
    title: say('cm_pick_title'),
    wide: true,
    content: <Picker list={list} />,
    actions: [{ id: 'cancel', label: say('cancel') }],
  });
  if (id && id !== 'cancel') await share(id);
}

function AlsoShared({ onChange }: { onChange: (on: boolean) => void }) {
  const [on, setOn] = useState(false);
  return (
    <SwitchRow
      last
      name={say('delete_also_community')}
      value={on}
      onChange={v => {
        setOn(v);
        onChange(v);
      }}
    />
  );
}

/** Deletes a saved widget, and its shared copy if that is wanted too. */
export async function deleteMine(w: OwnWidget): Promise<void> {
  const name = nameOf(w);
  const shared = isShared(w) ? w.communityId : null;
  let both = false;
  const answer = await showDialog({
    title: say('delete_title'),
    message: say(shared ? 'delete_shared_body' : 'delete_body', { name }),
    content: shared ? <AlsoShared onChange={v => (both = v)} /> : undefined,
    actions: [
      { id: 'cancel', label: say('cancel') },
      { id: 'delete', label: say('delete'), primary: true, danger: true },
    ],
  });
  if (answer !== 'delete') return;
  // The shared copy first: when that fails, everything stays as it was.
  if (both && shared && !(await unshare(shared))) return;
  await removeFromCar(w.id, name);
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  list: { gap: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 8,
    borderRadius: 12,
  },
  name: { fontWeight: '600' },
});
