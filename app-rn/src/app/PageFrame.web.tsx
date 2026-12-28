import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { RouteDef } from './navigation/types';
import { useTheme } from '@theme/colors';
import CrashGuard from '@components/layout/CrashGuard';
import { useImmersive } from '@hooks/immersive';
import { BOTTOM_ROUTES } from './web/BottomNav';
import MobileHeader from './web/MobileHeader';
import PageHeader from './web/PageHeader';
import ThemeButton from './web/ThemeButton';
import { UiModeStrip } from './web/UiModeRows';
import { useWebLayout } from '@hooks/useWebLayout';

/** Pages the web shell leaves without a phone header (app-shell.js BOTTOM_NAV_SKIP). */
const NO_PHONE_HEADER = ['vehicle', 'remoteDevView'];

/** Full-screen pages without a header: the look's button floats at the side (theme.js). */
const FLOATING_THEME = ['live', 'vehicle', 'remoteDevView'];

/** Browser: the page header (or the phone header) above the page, on the web background. */
export default function PageFrame({ route }: { route: RouteDef }) {
  const t = useTheme();
  const layout = useWebLayout();
  const navigation = useNavigation();
  const back = () =>
    navigation.canGoBack()
      ? navigation.goBack()
      : navigation.navigate('dashboard' as never);
  const header = (
    <>
      {layout === 'phone' ? (
        !NO_PHONE_HEADER.includes(route.id) && (
          <MobileHeader
            route={route}
            primary={BOTTOM_ROUTES.includes(route.id)}
            onBack={back}
          />
        )
      ) : (
        <PageHeader route={route} />
      )}
      {route.top?.()}
    </>
  );
  const strip = !useImmersive() && <UiModeStrip />;
  const Body = route.body;
  if (Body) {
    return (
      <View style={[styles.page, { backgroundColor: t.web.body }]}>
        {strip}
        <CrashGuard page header={header}>
          <Body header={header} />
        </CrashGuard>
        {layout !== 'phone' && FLOATING_THEME.includes(route.id) && (
          <View style={styles.theme}>
            <ThemeButton />
          </View>
        )}
      </View>
    );
  }
  return (
    <View style={[styles.page, { backgroundColor: t.web.body }]}>
      {strip}
      <ScrollView style={styles.page}>{header}</ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  theme: { position: 'absolute', end: 14, top: '50%', marginTop: -22 },
});
