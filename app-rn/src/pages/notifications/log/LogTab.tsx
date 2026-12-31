// Shared: the Log tab's parts. The page places them itself, so the selection bar can stay pinned.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import LogCard from './LogCard';
import LogFilters from './logFilters';
import {
  clearLog,
  goToPage,
  loadLog,
  removeSelected,
  select,
  setSelecting,
  useNotifLog,
} from './notifLogStore';
import Skeleton from '@components/feedback/Skeleton';
import { useTile } from '@theme/surface';
import {
  BellIcon,
  SquareCheckBigIcon,
  TrashIcon,
} from '@components/icons/lucide';

const car = sizes.button.height > 48;

/** Filters, then how many there are, with Select and Clear all. */
export function LogTop() {
  const t = usePageColors();
  const { total, status, items, selecting } = useNotifLog(
    useShallow(s => ({
      total: s.total,
      status: s.status,
      items: s.items,
      selecting: s.selecting,
    })),
  );
  const unknown = status === 'error' || (status === 'loading' && !items.length);
  const button = (
    label: string,
    icon: LineArt,
    onPress: () => void,
    on = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[
        styles.round,
        car && styles.roundCar,
        { backgroundColor: on ? t.secondaryContainer : t.well },
      ]}
    >
      <LineIcon
        icon={icon}
        size={20}
        color={on ? t.onSecondaryContainer : t.onSurfaceVariant}
      />
    </Pressable>
  );
  return (
    <View style={styles.top}>
      <LogFilters />
      <View style={styles.counts}>
        <Text
          style={[
            styles.count,
            {
              color: t.onSurfaceVariant,
              fontSize: car ? sizes.fs.body : sizes.fs.label,
            },
          ]}
        >
          {unknown
            ? ''
            : total
            ? tr('notiflog.count', { count: total, n: total })
            : tr('notiflog.empty')}
        </Text>
        {button(
          tr(selecting ? 'notiflog.done' : 'notiflog.select'),
          SquareCheckBigIcon,
          () => setSelecting(!selecting),
          selecting,
        )}
        {!selecting && button(tr('notiflog.clear_all'), TrashIcon, clearLog)}
      </View>
    </View>
  );
}

export function LogSelectionBar() {
  const t = usePageColors();
  const { selected, items } = useNotifLog(
    useShallow(s => ({ selected: s.selected, items: s.items })),
  );
  const link = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.link, { minHeight: sizes.button.height }]}
    >
      <Text
        style={[styles.bold, { color: t.primary, fontSize: sizes.fs.label }]}
      >
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View style={[styles.bar, { backgroundColor: t.tileRaised }]}>
      <Text
        style={[styles.bold, { color: t.onSurface, fontSize: sizes.fs.label }]}
      >
        {tr('notiflog.n_selected', { n: selected.length })}
      </Text>
      {link(tr('notiflog.select_all'), () =>
        select([...new Set([...selected, ...items.map(n => n.id)])]),
      )}
      {link(tr('notiflog.clear_selection'), () => select([]))}
      <View style={styles.push} />
      <WButton
        danger
        label={tr('notiflog.delete')}
        disabled={!selected.length}
        onPress={removeSelected}
      />
    </View>
  );
}

function Notice({
  title,
  text,
  icon,
  children,
}: {
  title: string;
  text?: string;
  icon?: LineArt;
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const tile = useTile();
  return (
    <View style={[styles.notice, tile]}>
      {icon && (
        <View style={[styles.noticeIcon, { backgroundColor: t.well }]}>
          <LineIcon icon={icon} size={28} color={t.onSurfaceVariant} />
        </View>
      )}
      <Text
        style={[
          styles.bold,
          styles.center,
          { color: t.onSurface, fontSize: sizes.fs.body },
        ]}
      >
        {title}
      </Text>
      {text && (
        <Text
          style={[
            styles.center,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
          ]}
        >
          {text}
        </Text>
      )}
      {children}
    </View>
  );
}

export function LogList({ onPage }: { onPage: () => void }) {
  const t = usePageColors();
  const s = useNotifLog(
    useShallow(s => ({
      page: s.page,
      status: s.status,
      items: s.items,
      categories: s.categories,
      selecting: s.selecting,
      selected: s.selected,
      totalPages: s.totalPages,
    })),
  );
  const turn = (by: number) => {
    goToPage(s.page + by);
    onPage();
  };
  if (s.status === 'error')
    return (
      <Notice title={tr('notiflog.load_failed')}>
        <WButton label={tr('common.retry')} onPress={loadLog} />
      </Notice>
    );
  if (!s.items.length)
    return s.status === 'loading' ? (
      <>
        {[0, 1, 2].map(n => (
          <Skeleton
            key={n}
            style={[styles.skeleton, { backgroundColor: t.tile }]}
          />
        ))}
      </>
    ) : (
      <Notice
        icon={BellIcon}
        title={tr('notiflog.empty')}
        text={tr('notiflog.empty_hint')}
      />
    );
  return (
    <>
      {s.items.map(n => (
        <LogCard
          key={n.id}
          item={n}
          category={s.categories.find(c => c.id === n.category)}
          selecting={s.selecting}
          selected={s.selected.includes(n.id)}
        />
      ))}
      {s.totalPages > 1 && (
        <View style={styles.pages}>
          <WButton
            secondary
            label={tr('notiflog.prev')}
            disabled={s.page <= 1}
            onPress={() => turn(-1)}
          />
          <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
            {tr('notiflog.page_of', { page: s.page, total: s.totalPages })}
          </Text>
          <WButton
            secondary
            label={tr('notiflog.next')}
            disabled={s.page >= s.totalPages}
            onPress={() => turn(1)}
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  top: { gap: 8 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  count: { flex: 1, fontWeight: '600' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundCar: { width: 56, height: 56 },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingVertical: 8,
    paddingStart: 16,
    paddingEnd: 8,
    borderRadius: 16,
    elevation: 3,
  },
  link: { justifyContent: 'center', paddingHorizontal: 12 },
  bold: { fontWeight: '600' },
  push: { flexGrow: 1 },
  notice: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  noticeIcon: { padding: 14, borderRadius: 28 },
  center: { textAlign: 'center' },
  skeleton: { height: 88, borderRadius: 16, opacity: 0.6 },
  pages: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingTop: 8,
  },
});
