// Browser: the widget's layers, the front one first, and the menu that adds one.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import DropMenu from '@components/buttons/DropMenu';
import Note from '@components/feedback/Note';
import {
  addLayer,
  deleteLayer,
  duplicateLayer,
  moveLayer,
  objectsFull,
  select,
  toggleHidden,
} from './actions';
import { useBuilder } from './builderStore';
import { TYPES } from './engine/layerTypes';
import type { BuiltLayer } from './engine/layer';
import { MAX_OBJECTS } from './engine/checks';
import { Heading } from './fields';
import IconAction from './IconAction';
import { layerIcon } from './layerIcon';
import { LIBRARY, typeLabel } from './library';
import { say } from './text';
import { WidgetIcon } from '@components/icons/lineIcons';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  PlusIcon,
  TrashIcon,
} from '@components/icons/lucide';

function Row({
  icon,
  widget = false,
  name,
  on,
  faded = false,
  onPress,
  children,
}: {
  icon: LineArt;
  widget?: boolean;
  name: React.ReactNode;
  on: boolean;
  faded?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const tint = on ? t.onSecondaryContainer : t.onSurface;
  return (
    <Pressable
      accessibilityRole="button"
      aria-pressed={on}
      onPress={onPress}
      style={styles.row}
    >
      <View
        style={[
          styles.icon,
          {
            backgroundColor: widget
              ? t.tertiarySoft
              : on
              ? t.primarySoft
              : t.well,
          },
          faded && styles.faded,
        ]}
      >
        <LineIcon
          icon={icon}
          size={16}
          color={
            widget
              ? t.tertiary
              : on
              ? t.onSecondaryContainer
              : t.onSurfaceVariant
          }
        />
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.name,
          { color: tint, fontSize: sizes.fs.body },
          faded && styles.faded,
        ]}
      >
        {name}
      </Text>
      {children}
    </Pressable>
  );
}

function Tags({ layer }: { layer?: BuiltLayer }) {
  const t = usePageColors();
  if (!layer) return null;
  const tag = (mark: string, key: string, background: string, tint: string) => (
    <Text
      key={key}
      accessibilityLabel={say(key)}
      style={[styles.tag, { backgroundColor: background, color: tint }]}
    >
      {mark}
    </Text>
  );
  const broken = !layer.def || Object.keys(layer.errors).length > 0;
  return (
    <View style={styles.tags}>
      {broken && tag('!', 'tag_error', t.badSoft, t.bad)}
      {layer.loop && tag('⟳', 'tag_loop', t.warningSoft, t.warning)}
      {Object.values(layer.props).some(p => p.bound) &&
        tag('ƒ', 'tag_bound', t.primarySoft, t.primary)}
    </View>
  );
}

function LayerRow({ index }: { index: number }) {
  const t = usePageColors();
  const { layer, built, key, on } = useBuilder(
    useShallow(s => ({
      layer: s.doc.layers[index],
      built: s.widget.layers[index],
      key: s.keys[index],
      on: s.selected === index,
    })),
  );
  const hidden = useBuilder(s => s.hidden.includes(key));
  const actions = [
    {
      id: hidden ? 'act_show' : 'act_hide',
      icon: hidden ? EyeOffIcon : EyeIcon,
      run: () => toggleHidden(key),
    },
    { id: 'act_up', icon: ArrowUpIcon, run: () => moveLayer(index, 1) },
    { id: 'act_down', icon: ArrowDownIcon, run: () => moveLayer(index, -1) },
    { id: 'act_dup', icon: CopyIcon, run: () => duplicateLayer(index) },
    { id: 'act_del', icon: TrashIcon, run: () => deleteLayer(index) },
  ];
  return (
    <View
      style={[styles.item, on && { backgroundColor: t.secondaryContainer }]}
    >
      <Row
        icon={layerIcon(layer.type)}
        name={layer.name || typeLabel(layer.type)}
        on={on}
        faded={hidden}
        onPress={() => select(index)}
      >
        <Tags layer={built} />
      </Row>
      {on && (
        <View style={styles.actions}>
          {actions.map(a => (
            <IconAction
              key={a.id}
              size={36}
              icon={a.icon}
              label={say(a.id)}
              look={a.id === 'act_del' ? 'danger' : 'plain'}
              onPress={a.run}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const MENU_WIDTH = 300;

function AddMenu() {
  const t = usePageColors();
  const full = useBuilder(s => objectsFull(s.doc));
  return (
    <DropMenu
      width={MENU_WIDTH}
      style={{ borderColor: t.hairline }}
      trigger={open => (
        <WButton
          secondary
          height={36}
          icon={PlusIcon}
          label={say('add')}
          onPress={open}
        />
      )}
    >
      {close => (
        <View style={styles.menu}>
          {LIBRARY.map((group, i) => {
            const objects = !!TYPES[group.items[0].type]?.object;
            return (
              <View key={group.id} style={styles.group}>
                <Heading>{say(group.id)}</Heading>
                {i === 0 && full && (
                  <Note tone="warning">
                    {say('lib_objects_full', { n: MAX_OBJECTS })}
                  </Note>
                )}
                {group.items.map(item => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="menuitem"
                    disabled={objects && full}
                    onPress={() => {
                      close();
                      addLayer(item);
                    }}
                    style={[styles.menuItem, objects && full && styles.faded]}
                  >
                    <View style={[styles.icon, { backgroundColor: t.well }]}>
                      <LineIcon
                        icon={layerIcon(item.icon)}
                        size={16}
                        color={t.onSurfaceVariant}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text
                        style={[
                          styles.itemName,
                          { color: t.onSurface, fontSize: sizes.fs.body },
                        ]}
                      >
                        {say(item.id)}
                      </Text>
                      <Text
                        style={{
                          color: t.onSurfaceVariant,
                          fontSize: sizes.fs.caption,
                        }}
                      >
                        {say(`${item.id}_desc`)}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            );
          })}
        </View>
      )}
    </DropMenu>
  );
}

export default function LayersCard() {
  const { name, keys, on } = useBuilder(
    useShallow(s => ({
      name: s.doc.name,
      keys: s.keys,
      on: s.selected < 0,
    })),
  );
  const t = usePageColors();
  return (
    <WCard
      icon={LayersIcon}
      title={say('layers')}
      headerEnd={
        <View style={styles.end}>
          <AddMenu />
        </View>
      }
    >
      <View style={styles.list}>
        <View
          style={[styles.item, on && { backgroundColor: t.secondaryContainer }]}
        >
          <Row
            widget
            icon={WidgetIcon}
            name={
              <>
                {name || say('untitled')}
                <Text style={styles.kind}>{` · ${say('widget_word')}`}</Text>
              </>
            }
            on={on}
            onPress={() => select(-1)}
          />
        </View>
        {keys.map((key, i) => <LayerRow key={key} index={i} />).reverse()}
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  end: { flex: 1, alignItems: 'flex-end', marginEnd: 8 },
  kind: { fontSize: 12, fontWeight: '400', opacity: 0.85 },
  flex: { flex: 1, minWidth: 0 },
  list: { gap: 2 },
  item: { borderRadius: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  icon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  name: { flex: 1, minWidth: 0, fontWeight: '500' },
  faded: { opacity: 0.45 },
  tags: { flexDirection: 'row', gap: 4 },
  tag: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 20,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  menu: { padding: 0 },
  group: { gap: 4, paddingHorizontal: 14, paddingVertical: 8 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
  },
  itemName: { fontWeight: '600' },
});
