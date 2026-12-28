// Car: the apps that can go on the cluster: large tiles while nothing is on it, small chips under the mirror.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ClusterApp } from '@api/endpoints/projection';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { clamp } from '@lib/values';
import { openAppMenu } from './appMenu';
import { cluster, useCluster, type ClusterState } from '../clusterSession';
import { AppIcon, Overline, RIPPLE } from '../parts';

const TILE_MIN = 132;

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
        android_ripple={RIPPLE}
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

export function AppPicker() {
  const t = useTheme();
  const s = useCluster();
  const live = useLivePackage();
  const [width, setWidth] = useState(0);
  if (!s.apps) return null;
  if (!s.apps.length)
    return (
      <Text style={[m3.bodyMedium, styles.none, { color: t.onSurfaceVariant }]}>
        {tr('projection.apps_empty')}
      </Text>
    );
  const columns = clamp(Math.floor(width / TILE_MIN), 2, 8);
  const grid = (apps: ClusterApp[]) => (
    <View style={styles.grid}>
      {width > 0 &&
        apps.map(app => (
          <Tile
            key={app.package}
            app={app}
            live={app.package === live}
            width={Math.floor(width / columns)}
          />
        ))}
    </View>
  );
  const { favorites, others } = sorted(s);
  return (
    <View
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={[styles.picker, s.modeRequired && styles.off]}
    >
      {favorites.length > 0 && (
        <>
          <Overline text={tr('projection.favorites')} />
          {grid(favorites)}
        </>
      )}
      {others.length > 0 && (
        <>
          <Overline text={tr('projection.all_apps')} />
          {grid(others)}
        </>
      )}
    </View>
  );
}

/** Favorites first, then the rest. */
export function AppStrip() {
  const s = useCluster();
  const live = useLivePackage();
  const { favorites, others } = sorted(s);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
    >
      {[...favorites, ...others].map(app => (
        <Tile key={app.package} app={app} live={app.package === live} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  picker: { gap: 8 },
  off: { opacity: 0.38 },
  none: { textAlign: 'center', padding: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  tile: {
    height: 112,
    margin: 4,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
  },
  chip: {
    width: 76,
    height: 76,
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
  strip: { gap: 8 },
});
