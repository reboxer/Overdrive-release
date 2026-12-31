// Browser: widgets other people shared, to look through and add.
import { usePagePad } from '@components/layout/layout';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { CATEGORIES, SORTS, type SharedWidget } from './customWidgets';
import { useTimer } from '@hooks/useTimer';
import { sizes } from '@theme/sizes';
import type { LongList } from '@components/layout/LongPage';
import { usePageWidth } from '@components/layout/pageSize';
import SelectField from '@components/forms/SelectField';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { Head, Waiting } from '@features/automations/shared';
import EmptyState from '@components/feedback/EmptyState';
import Note from '@components/feedback/Note';
import {
  addToCar,
  editCopy,
  loadFirst,
  loadMore,
  retry,
  searchFor,
  useSharedWidgets,
} from './communityStore';
import Facts from './Facts';
import { Chip, Chips } from './fields';
import InfoBar from './InfoBar';
import { chooseToShare } from './sharing';
import { openShared } from './sharedDialog';
import { say } from './text';
import WidgetStill from './WidgetStill';
import { useTile } from '@theme/surface';
import { WidgetIcon } from '@components/icons/lineIcons';

const SEARCH_DELAY = 350;
const CARD_MIN = 280;
const GAP = 16;

function Filters() {
  const { text, sort, category } = useSharedWidgets(s => s.search);
  const timer = useTimer();
  return (
    <>
      <View style={styles.bar}>
        <View style={styles.search}>
          <TextInputField
            stretch
            label={say('cm_search')}
            placeholder={say('cm_search')}
            maxLength={80}
            value={text}
            onChangeText={typed => {
              timer.start(
                () => searchFor({ text: typed.trim() }),
                SEARCH_DELAY,
              );
            }}
          />
        </View>
        <SelectField
          width={220}
          label={say('cm_sort')}
          options={SORTS.map(s => ({ value: s, label: say(`cm_sort_${s}`) }))}
          value={sort}
          onChange={s => searchFor({ sort: s })}
        />
      </View>
      <Chips>
        {(['', ...CATEGORIES] as const).map(c => (
          <Chip
            key={c}
            label={say(`cat_${c || 'all'}`)}
            on={category === c}
            onPress={() => searchFor({ category: c })}
          />
        ))}
      </Chips>
    </>
  );
}

function SharedCard({ item }: { item: SharedWidget }) {
  const t = usePageColors();
  const tile = useTile();
  const [adding, setAdding] = useState(false);
  const soft = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const add = async () => {
    setAdding(true);
    await addToCar(item);
    setAdding(false);
  };
  return (
    <View style={[styles.card, tile]}>
      <WidgetStill
        doc={item.widget}
        label={say('cm_preview_of', { name: item.name })}
        height={140}
        radius={0}
      />
      <View style={styles.about}>
        <Text
          style={[
            styles.name,
            { color: t.onSurface, fontSize: sizes.fs.title },
          ]}
        >
          {item.name}
        </Text>
        <Text style={soft}>
          {say('cm_by', { name: item.authorName || '—' })}
        </Text>
        <Facts item={item} />
        {!!item.description && (
          <Text numberOfLines={3} style={soft}>
            {item.description}
          </Text>
        )}
      </View>
      <View style={styles.buttons}>
        <WButton
          label={say('cm_add')}
          disabled={!item.widget || adding}
          onPress={add}
        />
        <WButton
          secondary
          label={say('cm_copy')}
          disabled={!item.widget}
          onPress={() => editCopy(item)}
        />
        <WButton
          secondary
          label={say('cm_details')}
          onPress={() => openShared(item)}
        />
      </View>
    </View>
  );
}

const Share = () => (
  <WButton secondary label={say('cm_share_btn')} onPress={chooseToShare} />
);

/** What people shared: how to find it, then as many side by side as fit. */
export function useCommunityList(): LongList {
  const padH = usePagePad();
  const items = useSharedWidgets(s => s.items);
  const room = usePageWidth() - 2 * padH;
  const columns = Math.max(1, Math.floor((room + GAP) / (CARD_MIN + GAP)));
  const rows = [];
  for (let i = 0; i < items.length; i += columns) {
    const row = items.slice(i, i + columns);
    rows.push({
      key: row[0].id,
      draw: () => (
        <View style={styles.row}>
          {Array.from({ length: columns }, (_, c) => (
            <View key={row[c]?.id ?? c} style={styles.cell}>
              {row[c] && <SharedCard item={row[c]} />}
            </View>
          ))}
        </View>
      ),
    });
  }
  const before = (
    <>
      <Head title={say('cm_title')}>
        <Share />
      </Head>
      <Note>{say('cm_intro')}</Note>
      <Filters />
    </>
  );
  return { before, rows };
}

/** Below them: more of them, or why there are none. */
export default function CommunityTab() {
  const { items, next, loading, error, search } = useSharedWidgets(
    useShallow(s => ({
      items: s.items,
      next: s.next,
      loading: s.loading,
      error: s.error,
      search: s.search,
    })),
  );
  useEffect(() => {
    if (!useSharedWidgets.getState().items.length) loadFirst();
  }, []);
  const none = !items.length && !next && !loading && error === null;
  return (
    <>
      {loading && <Waiting />}
      {error !== null && (
        <InfoBar text={error} action={say('retry')} onPress={retry} />
      )}
      {none &&
        (search.text || search.category ? (
          <EmptyState quiet icon={WidgetIcon} title={say('cm_none_match')} />
        ) : (
          <EmptyState quiet icon={WidgetIcon} title={say('cm_none_yet')}>
            <Share />
          </EmptyState>
        ))}
      {next !== null && !loading && error === null && (
        <View style={styles.more}>
          <WButton secondary label={say('cm_more')} onPress={loadMore} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  search: { flexGrow: 1, flexShrink: 1, flexBasis: 260, minWidth: 0 },
  row: { flexDirection: 'row', gap: GAP },
  cell: { flex: 1, minWidth: 0 },
  card: { flexGrow: 1, borderRadius: 20, overflow: 'hidden' },
  about: { flexGrow: 1, gap: 6, padding: 16, paddingBottom: 4 },
  name: { fontWeight: '600', overflowWrap: 'anywhere' } as object,
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 14 },
  more: { alignSelf: 'center' },
});
