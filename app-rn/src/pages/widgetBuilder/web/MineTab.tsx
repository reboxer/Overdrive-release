// Browser: the widgets saved on the car: show, edit, copy, share or delete them.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { OwnWidget } from './customWidgets';
import { sizes } from '@theme/sizes';
import { useRead } from '@hooks/useRead';
import { useCompact } from '@components/layout/layout';
import StatusBadge from '@components/feedback/StatusBadge';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { Head, Waiting } from '@features/automations/shared';
import EmptyState from '@components/feedback/EmptyState';
import { openCopy, openMine, openSection } from './actions';
import { useBuilder } from './builderStore';
import { SIZES } from './engine/layerTypes';
import IconAction from './IconAction';
import InfoBar from './InfoBar';
import { sizeLabel, sizeOf } from './library';
import { isShared, loadMine, nameOf, setShown, useMine } from './mine';
import { deleteMine, share } from './sharing';
import { say } from './text';
import WidgetStill from './WidgetStill';
import { WidgetIcon } from '@components/icons/lineIcons';
import {
  CopyIcon,
  PenLineIcon,
  TrashIcon,
  UploadIcon,
} from '@components/icons/lucide';

const REFRESH_MS = 30000;

function Item({ widget: w }: { widget: OwnWidget }) {
  const t = usePageColors();
  const compact = useCompact();
  const editing = useBuilder(s => s.docId === w.id);
  const name = nameOf(w);
  const size = sizeOf(w.doc.size);
  const shared = isShared(w);
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <WCard>
      <View style={[styles.row, compact && styles.stacked]}>
        <WidgetStill
          doc={w.doc}
          label={say('cm_preview_of', { name })}
          width={compact ? undefined : 196}
          height={compact ? 150 : 112}
          radius={12}
        />
        <View style={!compact && styles.flex}>
          <Text
            style={[
              styles.name,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {name}
          </Text>
          <Text style={small}>
            {say('mine_meta', {
              size: sizeLabel(size),
              w: SIZES[size][0],
              h: SIZES[size][1],
            })}
          </Text>
          <View style={styles.badges}>
            {w.shown && (
              <StatusBadge state="active" text={say('show_on_car_short')} />
            )}
            {shared && (
              <StatusBadge state="inactive" text={say('mine_shared')} />
            )}
            {w.source === 'community' && (
              <StatusBadge state="inactive" text={say('mine_from_community')} />
            )}
            {editing && (
              <StatusBadge state="inactive" text={say('mine_editing')} />
            )}
          </View>
        </View>
        <View style={styles.actions}>
          {w.source !== 'community' && (
            <IconAction
              look="main"
              icon={UploadIcon}
              label={say(shared ? 'share_update_named' : 'share_named', {
                name,
              })}
              onPress={() => share(w.id)}
            />
          )}
          <IconAction
            icon={PenLineIcon}
            label={say('edit_named', { name })}
            onPress={() => openMine(w.id)}
          />
          <IconAction
            icon={CopyIcon}
            label={say('dup_named', { name })}
            onPress={() => openCopy(w.doc, name)}
          />
          <IconAction
            look="danger"
            icon={TrashIcon}
            label={say('delete_named', { name })}
            onPress={() => deleteMine(w)}
          />
        </View>
      </View>
      <View style={styles.foot}>
        <View
          style={[
            styles.dot,
            { backgroundColor: w.shown ? t.online : t.outline },
          ]}
        />
        <Text style={[styles.flex, small]}>
          {say(w.shown ? 'mine_on_screen' : 'mine_off_screen')}
        </Text>
        <Toggle
          label={say('show_on_car_named', { name })}
          value={!!w.shown}
          onChange={on => setShown(w, on)}
        />
      </View>
    </WCard>
  );
}

export default function MineTab() {
  const { list, state, limits } = useMine(
    useShallow(s => ({ list: s.list, state: s.state, limits: s.limits })),
  );
  useRead(['builder', 'mine'], loadMine, { every: REFRESH_MS });
  const design = () => openSection('design');
  return (
    <>
      <Head title={say('mine')}>
        {state === 'ready' && (
          <StatusBadge
            state="inactive"
            text={say('mine_count', { n: list.length, max: limits.maxWidgets })}
          />
        )}
        <WButton secondary label={say('mine_design')} onPress={design} />
      </Head>
      {list.length > 0 ? (
        list.map(w => <Item key={w.id} widget={w} />)
      ) : state === 'loading' ? (
        <Waiting />
      ) : state === 'failed' ? (
        <InfoBar
          text={say('mine_error')}
          action={say('retry')}
          onPress={loadMine}
        />
      ) : (
        <EmptyState quiet icon={WidgetIcon} title={say('mine_empty')} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingTop: 8,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  name: { fontWeight: '600', overflowWrap: 'anywhere' } as object,
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  actions: { flexDirection: 'row', gap: 8 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
