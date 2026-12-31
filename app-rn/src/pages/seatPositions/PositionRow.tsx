// Shared: one saved position (.sp-row): what it holds, who uses it, Save here, Apply and a menu.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SeatPosition } from '@api/endpoints/positions';
import { tr } from '@i18n/useT';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import MenuButton, { type MenuItem } from './MenuButton';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import AxesDetails from './AxesDetails';
import { colourOf, hasAxes, usesLabel } from './seatModel';
import { SeatIcon } from '@components/icons/lineIcons';
import {
  LinkInterlockedIcon,
  PenLineIcon,
  RotateCcwIcon,
  TrashIcon,
  ZapIcon,
} from '@components/icons/lucide';

export type RowAction =
  | 'apply'
  | 'saveHere'
  | 'uses'
  | 'automate'
  | 'colour'
  | 'account'
  | 'rename'
  | 'delete'
  | 'alias'
  | 'clearAlias';

interface Props {
  position: SeatPosition;
  palette: string[];
  uses: number;
  applied: boolean;
  canApply: boolean;
  canSave: boolean;
  canAutomate: boolean;
  onAction: (action: RowAction, p: SeatPosition) => void;
}

export default function PositionRow({
  position: p,
  palette,
  uses,
  applied,
  canApply,
  canSave,
  canAutomate,
  onAction,
}: Props) {
  const t = usePageColors();
  const compact = useCompact();
  const caption = { fontSize: 12 };
  const tiny = { fontSize: 11 };
  const mine = p.source === 'user';
  const colour = colourOf(p);
  const swatch = colour ? palette[colour - 1] : undefined;
  const act = (a: RowAction) => () => onAction(a, p);

  const menu: MenuItem[] = [];
  const add = (
    id: RowAction,
    label: string,
    icon: LineArt,
    more?: Partial<MenuItem>,
  ) => menu.push({ id, label: tr(label), icon, onPress: act(id), ...more });
  if (canAutomate)
    add('automate', 'seatpos.use_in_automation', LinkInterlockedIcon);
  if (p.ambient) add('colour', 'seatpos.change_colour', PenLineIcon);
  add('account', 'seatpos.google_account', PenLineIcon);
  const divider = true;
  if (mine) {
    add('rename', 'seatpos.rename', PenLineIcon, { divider });
    add('delete', 'seatpos.delete', TrashIcon, { danger: true });
  } else {
    add('alias', 'seatpos.set_alias', PenLineIcon, { divider });
    if (p.carName) add('clearAlias', 'seatpos.clear_alias', RotateCcwIcon);
  }

  const chip = (text: string, color: string) => (
    <Text style={[styles.chip, tiny, { color, borderColor: t.outlineVariant }]}>
      {text}
    </Text>
  );
  return (
    <View
      style={[
        styles.row,
        compact && styles.wrap,
        {
          backgroundColor: t.row,
          borderColor: applied ? t.primary : t.outlineVariant,
        },
      ]}
    >
      <LineIcon icon={SeatIcon} size={44} color={t.onSurfaceVariant} />
      <View style={styles.main}>
        <View style={styles.nameLine}>
          <Text style={[styles.name, { color: t.onSurface, fontSize: 15 }]}>
            {p.name}
          </Text>
          {!mine &&
            chip(
              `${tr('seatpos.from_car')} · ${tr('seatpos.slot')} ${p.slot}`,
              t.tertiary,
            )}
          {applied && chip(tr('seatpos.applied'), t.online)}
          {uses > 0 && (
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={act('uses')}
              style={[
                styles.chip,
                styles.usedBy,
                { borderColor: t.outlineVariant },
              ]}
            >
              <LineIcon icon={ZapIcon} size={12} color={t.onSurfaceVariant} />
              <Text
                style={[styles.chipText, tiny, { color: t.onSurfaceVariant }]}
              >
                {usesLabel(uses)}
              </Text>
            </Pressable>
          )}
        </View>
        {!!p.carName && (
          <Text
            numberOfLines={1}
            style={[caption, { color: t.onSurfaceVariant }]}
          >
            {p.carName}
          </Text>
        )}
        <View style={styles.parts}>
          <Text style={[caption, { color: t.onSurfaceVariant }]}>
            {[
              hasAxes(p) && tr('seatpos.parts_geometry'),
              p.ambient && tr('seatpos.parts_ambient'),
              p.googleAccount,
            ]
              .filter(Boolean)
              .join('  ·  ')}
          </Text>
          {swatch && (
            <View
              style={[
                styles.swatch,
                { backgroundColor: swatch, borderColor: t.outlineVariant },
              ]}
            />
          )}
        </View>
        <AxesDetails axes={p.axes} />
      </View>
      <View style={[styles.actions, compact && styles.full]}>
        {mine && (
          <View style={compact && styles.grow}>
            <WButton
              secondary
              label={tr('seatpos.save_here')}
              disabled={!canSave}
              onPress={act('saveHere')}
            />
          </View>
        )}
        <View style={compact && styles.grow}>
          <WButton
            label={tr('seatpos.apply')}
            disabled={!canApply}
            onPress={act('apply')}
          />
        </View>
        <MenuButton label={tr('common.more')} items={menu} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 16,
  },
  wrap: { flexWrap: 'wrap' },
  main: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 },
  nameLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 6,
  },
  name: { flexShrink: 1, fontWeight: '600' },
  chip: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 12,
    fontWeight: '600',
  },
  chipText: { fontWeight: '600' },
  usedBy: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  parts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 4,
  },
  swatch: { width: 12, height: 12, borderWidth: 1, borderRadius: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  full: { width: '100%' },
  grow: { flex: 1 },
});
