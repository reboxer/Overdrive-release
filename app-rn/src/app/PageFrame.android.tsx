import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteDef } from './navigation/types';
import { CAR_RAIL } from './navigation/carRail';
import { useTheme } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { usePageGlow } from '@theme/surface';
import Icon from '@components/icons/Icon';
import CrashGuard from '@components/layout/CrashGuard';
import { PageArea } from '@components/layout/pageSize';
import { useImmersive } from '@hooks/immersive';
import { useSpot } from '@hooks/spots';
import { tr } from '@i18n/useT';
import { railDims } from './car/railDims';
import ServiceGate from './car/ServiceGate';

const ON_RAIL = new Set(
  CAR_RAIL.flatMap(e => ('route' in e && !e.simpleOnly ? e.route : [])),
);

/** The way back and the page's name, on pages opened from another one (MainActivity's toolbar). */
function BackBar({ title }: { title: string }) {
  const t = useTheme();
  const navigation = useNavigation();
  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('common.back')}
        android_ripple={{ ...t.ripple, borderless: true }}
        onPress={() =>
          navigation.canGoBack()
            ? navigation.goBack()
            : navigation.navigate('dashboard' as never)
        }
        style={styles.back}
      >
        <Icon name="back" size={24} color={t.onSurface} />
      </Pressable>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.title, { color: t.onSurface }]}
      >
        {title}
      </Text>
    </View>
  );
}

/** Car: a page fills the stage beside the rail; tabs the car shows as web pages keep the web background. */
export default function PageFrame({ route }: { route: RouteDef }) {
  const t = useTheme();
  const glow = usePageGlow();
  const spot = useSpot(`page.${route.id}`);
  // Settings is in the menu, but Recordings also opens it, and then leads back.
  const { back } = (useRoute().params ?? {}) as { back?: boolean };
  const bar = !useImmersive() && (back || !ON_RAIL.has(route.id));
  const Body = route.body;
  return (
    <View ref={spot} style={[styles.page, { backgroundColor: t.background }]}>
      {bar && <BackBar title={tr(route.carTitle ?? route.navLabel)} />}
      <PageArea
        beside={railDims.expanded}
        style={route.carWeb && [{ backgroundColor: t.page.body }, glow]}
      >
        {Body && (
          <CrashGuard page>
            {route.carWeb ? (
              <ServiceGate>
                <Body />
              </ServiceGate>
            ) : (
              <Body />
            )}
          </CrashGuard>
        )}
      </PageArea>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    paddingHorizontal: 4,
  },
  back: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    marginStart: 8,
    marginEnd: sizes.pagePadH,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.24,
  },
});
