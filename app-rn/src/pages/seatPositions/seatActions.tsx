// Shared: saving, renaming, recolouring and deleting positions, each asked in a dialog. All resolve true when
// the car did it.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  aliasPosition,
  createPosition,
  deletePosition,
  overwritePosition,
  renamePosition,
  setPositionColour,
  type Parts,
  type SeatPosition,
} from '@api/endpoints/positions';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { confirm, showDialog } from '@components/dialog/dialog';
import OutlinedField from '@components/forms/OutlinedField';
import SliderTrack from '@components/forms/SliderTrack';
import { colourOf, usesLabel, type AutomationUse } from './seatModel';

const NAME_MAX = 60;

/** Tells a failure in the car's words, or `failed`. */
export async function tried(
  call: Promise<string | null>,
  failed: string,
  good?: string,
): Promise<boolean> {
  const error = await call;
  if (error !== null) showToast(error || tr(failed), 'error');
  else if (good) showToast(good, 'success');
  return error === null;
}

/** The dialog stays open when `run` fails. */
export async function ask(opts: {
  title: string;
  message?: string;
  content?: React.ReactNode;
  label: string;
  danger?: boolean;
  run: () => boolean | Promise<boolean>;
}): Promise<boolean> {
  const id = await showDialog({
    title: opts.title,
    message: opts.message,
    content: opts.content,
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'ok',
        label: opts.label,
        primary: true,
        danger: opts.danger,
        onPress: opts.run,
      },
    ],
  });
  return id === 'ok';
}

function NameField({
  start,
  onText,
}: {
  start: string;
  onText: (text: string) => void;
}) {
  const [text, setText] = useState(start);
  return (
    <View style={styles.block}>
      <OutlinedField
        label={tr('safekeep.name')}
        maxLength={NAME_MAX}
        value={text}
        onChangeText={v => {
          setText(v);
          onText(v);
        }}
      />
    </View>
  );
}

function PartsPicker({
  hasAmbient,
  onPick,
}: {
  /** Light is offered only when the car reports some. */
  hasAmbient: boolean;
  onPick: (parts: Parts) => void;
}) {
  const t = useTheme();
  const options: Parts[] = hasAmbient
    ? ['all', 'geometry', 'ambient']
    : ['geometry'];
  const [picked, setPicked] = useState(options[0]);
  return (
    <View style={[styles.block, styles.parts]} accessibilityRole="radiogroup">
      {options.map(o => {
        const on = o === picked;
        return (
          <Pressable
            key={o}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              setPicked(o);
              onPick(o);
            }}
            style={[
              styles.part,
              { borderColor: on ? t.primary : t.outlineVariant },
            ]}
          >
            <View
              style={[
                styles.radio,
                { borderColor: on ? t.primary : t.onSurfaceVariant },
              ]}
            >
              {on && (
                <View
                  style={[styles.radioDot, { backgroundColor: t.primary }]}
                />
              )}
            </View>
            <View style={styles.partText}>
              <Text style={[m3.bodyLarge, { color: t.onSurface }]}>
                {tr(`seatpos.parts_${o}`)}
              </Text>
              <Text style={[m3.bodySmall, { color: t.onSurfaceVariant }]}>
                {tr(`seatpos.parts_${o}_hint`)}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function UseList({ uses }: { uses: AutomationUse[] }) {
  const t = useTheme();
  return (
    <View style={[styles.block, styles.parts]}>
      {uses.map(u => (
        <Text
          key={u.id}
          style={[
            m3.bodyMedium,
            styles.use,
            { color: t.onSurface, borderColor: t.outlineVariant },
          ]}
        >
          {u.name}
        </Text>
      ))}
    </View>
  );
}

function ColourPicker({
  start,
  max,
  palette,
  onPick,
}: {
  start: number;
  max: number;
  palette: string[];
  onPick: (colour: number) => void;
}) {
  const t = useTheme();
  const [colour, setColour] = useState(start);
  return (
    <View style={styles.block}>
      <SliderTrack
        label={tr('seatpos.change_colour')}
        min={1}
        max={max}
        value={colour}
        // The car can have more colours than the palette names, so the ramp only shows the run of them.
        ramp={palette.length ? palette : ['#000000', '#FFFFFF']}
        onChange={v => {
          setColour(v);
          onPick(v);
        }}
      />
      <Text style={[m3.bodySmall, { color: t.onSurfaceVariant }]}>
        {`${colour} / ${max}`}
      </Text>
    </View>
  );
}

export function askSaveNew(hasAmbient: boolean): Promise<boolean> {
  let name = '';
  let parts: Parts = hasAmbient ? 'all' : 'geometry';
  return ask({
    title: tr('seatpos.save_new_title'),
    message: tr('seatpos.save_new_body'),
    content: (
      <>
        <PartsPicker hasAmbient={hasAmbient} onPick={v => (parts = v)} />
        <NameField start="" onText={v => (name = v)} />
      </>
    ),
    label: tr('seatpos.save'),
    run: () => {
      const typed = name.trim();
      return (
        !!typed &&
        tried(
          createPosition(typed, parts),
          'seatpos.save_failed',
          tr('seatpos.saved_toast', { 0: typed }),
        )
      );
    },
  });
}

export function askOverwrite(
  p: SeatPosition,
  hasAmbient: boolean,
  uses: AutomationUse[],
): Promise<boolean> {
  let parts: Parts = hasAmbient ? 'all' : 'geometry';
  return ask({
    title: tr('seatpos.overwrite_title', { 0: p.name }),
    message: [
      tr('seatpos.overwrite_body'),
      uses.length > 0 && tr('seatpos.overwrite_used'),
    ]
      .filter(Boolean)
      .join(' '),
    content: (
      <>
        <PartsPicker hasAmbient={hasAmbient} onPick={v => (parts = v)} />
        {uses.length > 0 && <UseList uses={uses} />}
      </>
    ),
    label: tr('seatpos.confirm'),
    run: () =>
      tried(
        overwritePosition(p.id, parts),
        'seatpos.save_failed',
        tr('seatpos.saved_toast', { 0: p.name }),
      ),
  });
}

/** A position of the car's keeps its own name there: OverDrive only shows another one. */
export async function askRename(p: SeatPosition): Promise<boolean> {
  const mine = p.source === 'user';
  let name = p.name;
  let changed = false;
  await ask({
    title: tr(mine ? 'seatpos.rename_title' : 'seatpos.alias_title'),
    message: mine
      ? undefined
      : tr('seatpos.alias_body', { 0: p.carName || p.name }),
    content: <NameField start={p.name} onText={v => (name = v)} />,
    label: tr('seatpos.save'),
    run: async () => {
      const typed = name.trim();
      if (!typed) return false;
      if (typed === p.name) return true;
      changed = mine
        ? await tried(renamePosition(p.id, typed), 'seatpos.rename_failed')
        : await tried(aliasPosition(p.id, typed), 'seatpos.alias_failed');
      return changed;
    },
  });
  return changed;
}

export const clearAlias = (p: SeatPosition) =>
  tried(aliasPosition(p.id, ''), 'seatpos.alias_failed');

export const askDelete = (p: SeatPosition, uses: AutomationUse[]) =>
  ask({
    title: tr('seatpos.delete_title', { 0: p.name }),
    message: tr(uses.length ? 'seatpos.delete_used' : 'seatpos.delete_unused'),
    content: uses.length ? <UseList uses={uses} /> : undefined,
    label: tr('seatpos.delete'),
    danger: true,
    run: () => tried(deletePosition(p.id), 'seatpos.delete_failed'),
  });

export async function askColour(
  p: SeatPosition,
  palette: string[],
  max: number,
): Promise<boolean> {
  const old = colourOf(p);
  const start = Math.min(max, old ?? 1);
  let colour = start;
  let changed = false;
  await ask({
    title: tr('seatpos.colour_title'),
    message: tr('seatpos.colour_body'),
    content: (
      <ColourPicker
        start={start}
        max={max}
        palette={palette}
        onPick={v => (colour = v)}
      />
    ),
    label: tr('seatpos.save'),
    run: async () => {
      if (colour === old) return true;
      changed = await tried(
        setPositionColour(p.id, colour),
        'seatpos.colour_failed',
      );
      return changed;
    },
  });
  return changed;
}

/** True to go to the Automations page. */
export const showUses = (uses: AutomationUse[]) =>
  ask({
    title: usesLabel(uses.length),
    message: tr('seatpos.used_by_body'),
    content: <UseList uses={uses} />,
    label: tr('seatpos.open_automations'),
    run: () => true,
  });

export const askAutomate = (p: SeatPosition) =>
  confirm({
    title: tr('seatpos.use_title'),
    message: tr('seatpos.use_body', { 0: p.name }),
    confirmLabel: tr('seatpos.open_automations'),
    cancelLabel: tr('common.cancel'),
  });

/** The axes are only confirmed on one model: elsewhere the first move is asked about. */
export const askUnconfirmed = () =>
  confirm({
    title: tr('seatpos.unconfirmed_title'),
    message: tr('seatpos.unconfirmed_body'),
    confirmLabel: tr('seatpos.unconfirmed_confirm'),
    cancelLabel: tr('common.cancel'),
  });

const styles = StyleSheet.create({
  block: { marginTop: 14 },
  parts: { gap: 6 },
  part: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  partText: { flex: 1 },
  use: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 12,
  },
});
