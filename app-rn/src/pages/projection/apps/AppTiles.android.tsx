// Car: the apps that can go on the cluster: large tiles while nothing is on it, small chips under the mirror.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import type { ClusterApp } from '@api/endpoints/projection';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { clamp } from '@lib/values';
import { openAppMenu } from './appMenu';
import { cluster, useCluster, type ClusterState } from '../clusterSession';
import { AppIcon } from '../parts';
import Overline from '@components/feedback/Overline';

const TILE_MIN = 132;
const CHIP = 76;
const PAGE_PAD = 24;

/** The app on the cluster, or on its way there. */
export function useLivePackage() {
  const s = useCluster();
  if (s.casting) return s.castPackage;
  return s.castInFlight ? s.selected : '';
}

/** Favorites in the order they were added. */
function sorted({ apps, favorites }: ClusterState) {
  const all = apps ?? [];
  return {
    favorites: favorites.flatMap(p => all.filter(a => a.package === p)),
    others: all.filter(a => !favorites.includes(a.package)),
  };
}

const tap = (pkg: string) => {
  if (!cluster.tapApp(pkg)) openAppMenu(pkg);
};

function Tile({
  app,
  live,
  width,
}: {
  app: ClusterApp;
  live: boolean;
  /** none: a chip of the strip. */
  width?: number;
}) {
  const t = useTheme();
  const chip = width === undefined;
  return (
    <View
      // Redrawn: Android loses the round corners when only the colour changes.
      key={String(live)}
      style={[
        chip ? styles.chip : [styles.tile, { width: width - 8 }],
        {
          backgroundColor: live ? t.secondaryContainer : t.surfaceContainerHigh,
          borderColor: live ? t.primary : 'transparent',
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          live
            ? tr('projection.app_live_description', { app: app.label })
            : app.label
        }
        accessibilityActions={[
          { name: 'longpress', label: tr('projection.app_actions') },
        ]}
        onAccessibilityAction={() => openAppMenu(app.package)}
        android_ripple={t.ripple}
        onPress={() => tap(app.package)}
        onLongPress={() => openAppMenu(app.package)}
        style={styles.press}
      >
        <AppIcon pkg={app.package} size={44} />
        {!chip && (
          <>
            <Text
              numberOfLines={1}
              style={[styles.label, { color: t.onSurface }]}
            >
              {app.label}
            </Text>
            <View
              style={[
                styles.badge,
                { backgroundColor: t.surfaceContainerHighest },
              ]}
            >
              <Icon name="projection" size={16} color={t.onSurfaceVariant} />
            </View>
          </>
        )}
      </Pressable>
    </View>
  );
}

type Row = { title: string } | { apps: ClusterApp[] };

/** Under a heading each, as many side by side as fit. */
function rowsOf({ favorites, others }: ReturnType<typeof sorted>, fit: number) {
  const rows: Row[] = [];
  const add = (title: string, apps: ClusterApp[]) => {
    if (!apps.length) return;
    rows.push({ title });
    for (let i = 0; i < apps.length; i += fit)
      rows.push({ apps: apps.slice(i, i + fit) });
  };
  add('projection.favorites', favorites);
  add('projection.all_apps', others);
  return rows;
}

/** The page while nothing is on the cluster. */
export function AppPicker({
  width,
  header,
}: {
  /** Of the page. */
  width: number;
  header: React.ReactElement;
}) {
  const t = useTheme();
  const s = useCluster();
  const live = useLivePackage();
  const room = width - 2 * PAGE_PAD;
  const columns = clamp(Math.floor(room / TILE_MIN), 2, 8);
  return (
    <FlashList
      data={s.apps && width > 0 ? rowsOf(sorted(s), columns) : []}
      extraData={[t, live, room, s.modeRequired]}
      keyExtractor={row => ('title' in row ? row.title : row.apps[0].package)}
      getItemType={row => ('title' in row ? 'title' : 'apps')}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={styles.header}
      ListEmptyComponent={
        s.apps?.length === 0 ? (
          <Text
            style={[m3.bodyMedium, styles.none, { color: t.onSurfaceVariant }]}
          >
            {tr('projection.apps_empty')}
          </Text>
        ) : null
      }
      renderItem={({ item }) =>
        'title' in item ? (
          <View style={[styles.heading, s.modeRequired && styles.off]}>
            <Overline text={tr(item.title)} />
          </View>
        ) : (
          <View style={[styles.grid, s.modeRequired && styles.off]}>
            {item.apps.map(app => (
              <Tile
                key={app.package}
                app={app}
                live={app.package === live}
                width={Math.floor(room / columns)}
              />
            ))}
          </View>
        )
      }
      contentContainerStyle={styles.picker}
    />
  );
}

const Space = () => <View style={styles.space} />;

/** Favorites first, then the rest. */
export function AppStrip() {
  const s = useCluster();
  const live = useLivePackage();
  const { favorites, others } = sorted(s);
  return (
    <FlashList
      horizontal
      data={[...favorites, ...others]}
      extraData={live}
      keyExtractor={app => app.package}
      renderItem={({ item }) => (
        <Tile app={item} live={item.package === live} />
      )}
      ItemSeparatorComponent={Space}
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
    />
  );
}

const styles = StyleSheet.create({
  picker: { paddingHorizontal: PAGE_PAD, paddingTop: 20, paddingBottom: 24 },
  header: { paddingBottom: 12 },
  heading: { paddingBottom: 4 },
  off: { opacity: 0.38 },
  none: { textAlign: 'center', padding: 24 },
  grid: { flexDirection: 'row', marginHorizontal: -4 },
  tile: {
    height: 112,
    margin: 4,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
  },
  chip: {
    width: CHIP,
    height: CHIP,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
  },
  press: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 8,
  },
  label: { fontSize: 15, lineHeight: 24, textAlign: 'center', ...medium },
  badge: {
    position: 'absolute',
    top: 8,
    end: 8,
    padding: 4,
    borderRadius: 12,
  },
  strip: { height: CHIP },
  space: { width: 8 },
});
