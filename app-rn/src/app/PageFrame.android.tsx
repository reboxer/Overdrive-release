import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { RouteDef } from './navigation/types';
import { useTheme } from '@theme/colors';
import CrashGuard from '@components/layout/CrashGuard';
import { PageArea } from '@components/layout/pageSize';
import { useSpot } from '@hooks/spots';
import { railDims } from './car/railDims';

/** Car: a page fills the stage beside the rail; tabs the car shows as web pages keep the web background. */
export default function PageFrame({ route }: { route: RouteDef }) {
  const t = useTheme();
  const spot = useSpot(`page.${route.id}`);
  const Body = route.body;
  if (Body) {
    return (
      <View
        ref={spot}
        style={[
          styles.page,
          { backgroundColor: route.carWeb ? t.web.body : t.background },
        ]}
      >
        <PageArea beside={railDims.expanded}>
          <CrashGuard page header={route.top?.()}>
            <Body header={route.top?.()} />
          </CrashGuard>
        </PageArea>
      </View>
    );
  }
  return (
    <ScrollView
      style={[
        styles.page,
        { backgroundColor: route.carWeb ? t.web.body : t.background },
      ]}
    >
      {route.top?.()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ page: { flex: 1 } });
