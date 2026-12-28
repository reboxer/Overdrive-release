// Shared: automations other people shared, to look through and add.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useTimer } from '@hooks/useTimer';
import { CATEGORIES, type SharedAutomation } from '@api/endpoints/community';
import { timeAgo } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import ChipGrid from '@components/forms/ChipGrid';
import FormField, { FormGroup } from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import { Rating } from '@components/forms/Stars';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import {
  add,
  filter,
  isFiltered,
  loadPage,
  loadPublished,
  useSharedRules,
} from './community/communityStore';
import { forgetDetail, openDetail } from './community/detailDialog';
import { icon } from '@features/automations/rules/looks';
import { Head, Waiting } from '@features/automations/shared';
import Pill from '@components/feedback/Pill';
import EmptyState from '@components/feedback/EmptyState';

const say = (key: string) => tr(`community.${key}`);
const ALL = ['all', ...CATEGORIES] as const;
const SORTS = ['updated', 'rating', 'downloads', 'created'] as const;

function Filters() {
  const q = useSharedRules(s => s.query);
  const [text, setText] = useState(q.text);
  const timer = useTimer();
  const search = (typed: string) => {
    setText(typed);
    timer.start(() => filter({ text: typed.trim() }), 350);
  };
  return (
    <View>
      <FormField
        name={say('search_placeholder')}
        placeholder={say('search_placeholder')}
        value={text}
        onChangeText={search}
      />
      <View style={styles.selects}>
        <View style={styles.select}>
          <FormGroup label={say('sort_by')}>
            <SelectField
              stretch
              label={say('sort_by')}
              options={SORTS.map(s => ({ value: s, label: say(`sort_${s}`) }))}
              value={q.sort}
              onChange={sort => filter({ sort })}
            />
          </FormGroup>
        </View>
        <View style={styles.select}>
          <FormGroup label={say('min_rating')}>
            <SelectField
              stretch
              label={say('min_rating')}
              options={[0, 3, 4, 5].map(n => ({
                value: n,
                label: say(n ? `min_rating_${n}` : 'min_any'),
              }))}
              value={q.minRating}
              onChange={minRating => filter({ minRating })}
            />
          </FormGroup>
        </View>
        <View style={styles.select}>
          <FormGroup label={say('min_downloads')}>
            <SelectField
              stretch
              label={say('min_downloads')}
              options={[0, 10, 50, 100].map(n => ({
                value: n,
                label: say(n ? `min_dl_${n}` : 'min_any'),
              }))}
              value={q.minDownloads}
              onChange={minDownloads => filter({ minDownloads })}
            />
          </FormGroup>
        </View>
      </View>
      <View style={styles.chips}>
        <ChipGrid
          options={[
            ...ALL.map(c => ({ key: c as string, label: say(`cat_${c}`) })),
            { key: 'mine', label: say('filter_mine') },
          ]}
          selected={[q.category, ...(q.mineOnly ? ['mine'] : [])]}
          onToggle={(key, on) => {
            if (key === 'mine') filter({ mineOnly: on });
            else filter({ category: key as (typeof ALL)[number] });
          }}
        />
      </View>
    </View>
  );
}

function Badge({ text, mine }: { text: string; mine?: boolean }) {
  const t = useWebTokens();
  return (
    <Pill
      text={text}
      ink={mine ? t.onPrimary : undefined}
      back={mine ? t.primary : undefined}
      style={styles.badge}
    />
  );
}

function SharedCard({ item: a }: { item: SharedAutomation }) {
  const t = useWebTokens();
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.caption };
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.tile },
        a.mine && { borderStartWidth: 3, borderStartColor: t.primary },
      ]}
    >
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text
            style={[
              styles.name,
              { color: t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {a.name}
          </Text>
          <Text style={small}>
            {tr('community.by_author', { name: a.authorName || '—' })}
          </Text>
        </View>
        <Badge text={say(`cat_${a.category || 'other'}`)} />
        {a.mine && <Badge mine text={`★ ${say('mine')}`} />}
      </View>
      {!!a.description && (
        <Text
          numberOfLines={3}
          style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}
        >
          {a.description}
        </Text>
      )}
      <View style={styles.meta}>
        <Rating average={a.ratingAvg ?? 0} count={a.ratingCount ?? 0} />
        <Text style={small}>
          {tr('community.downloads_n', { n: a.downloadCount ?? 0 })}
        </Text>
        <Text style={small}>{timeAgo(a.createdMs)}</Text>
      </View>
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <WButton full label={say('add')} onPress={() => add(a.id, a.name)} />
        </View>
        <View style={styles.flex}>
          <WButton
            full
            secondary
            label={say('view_details')}
            onPress={() => openDetail(a.id)}
          />
        </View>
      </View>
    </View>
  );
}

function Pages({ page, total }: { page: number; total: number }) {
  const t = useWebTokens();
  if (total <= 1) return null;
  const step = (label: string, to: number) => (
    <Pressable
      accessibilityRole="button"
      disabled={to < 1 || to > total}
      onPress={() => loadPage(to)}
      style={[
        styles.pageButton,
        { backgroundColor: t.cssWell2, minHeight: sizes.button.height },
        (to < 1 || to > total) && styles.off,
      ]}
    >
      <Text style={{ color: t.onSurface, fontSize: sizes.fs.label }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View style={styles.pages}>
      {step(say('prev'), page - 1)}
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
        {tr('community.page_of', { page, total })}
      </Text>
      {step(say('next'), page + 1)}
    </View>
  );
}

export default function CommunityTab() {
  const { page, error, query } = useSharedRules(
    useShallow(s => ({ page: s.page, error: s.error, query: s.query })),
  );
  useEffect(() => {
    loadPage();
    loadPublished();
    return forgetDetail;
  }, []);
  return (
    <>
      <Head title={say('browse_title')} />
      <Filters />
      {error !== null ? (
        <EmptyState quiet icon={icon('other')} title={error}>
          <WButton
            secondary
            label={tr('common.retry')}
            onPress={() => loadPage(1)}
          />
        </EmptyState>
      ) : !page ? (
        <Waiting />
      ) : !page.items.length ? (
        <EmptyState
          quiet
          icon={icon('when')}
          title={say(isFiltered(query) ? 'empty_filtered' : 'empty')}
          text={say('empty_hint')}
        />
      ) : (
        page.items.map(a => <SharedCard key={a.id} item={a} />)
      )}
      {page && <Pages page={page.page} total={page.totalPages} />}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  selects: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  select: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 },
  chips: { marginTop: 16 },
  card: { gap: 12, padding: 20, borderRadius: 20 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  name: { fontWeight: '600' },
  badge: { paddingVertical: 3, paddingHorizontal: 10 },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  buttons: { flexDirection: 'row', gap: 10 },
  pages: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  pageButton: {
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  off: { opacity: 0.4 },
});
