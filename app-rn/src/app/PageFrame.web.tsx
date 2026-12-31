import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { RouteDef } from './navigation/types';
import { useTheme } from '@theme/colors';
import { usePageGlow } from '@theme/surface';
import CrashGuard from '@components/layout/CrashGuard';
import { useImmersive } from '@hooks/immersive';
import { NO_BOTTOM_BAR } from './web/BottomNav';
import { BOTTOM_ROUTES } from './web/menu';
import MobileHeader from './web/MobileHeader';
import PageHeader from './web/PageHeader';
import ThemeButton from './web/ThemeButton';
import { UiModeStrip } from './web/UiModeRows';
import { useWebLayout } from '@hooks/useWebLayout';

/** Where the look's button floats on pages without a header (theme.js). */
const themePlace = (page: string, phone: boolean) =>
  page === 'vehicle' ? styles.side : page === 'live' && !phone && styles.corner;

/** Browser: the page's name (or the phone header) stays above the page, on the web background. */
export default function PageFrame({ route }: { route: RouteDef }) {
  const t = useTheme();
  const glow = usePageGlow();
  const layout = useWebLayout();
  const full = useImmersive();
  const navigation = useNavigation();
  const back = () =>
    navigation.canGoBack()
      ? navigation.goBack()
      : navigation.navigate('dashboard' as never);
  const phone = layout === 'phone';
  const themed = themePlace(route.id, phone);
  const Body = route.body;
  return (
    <View style={[styles.page, { backgroundColor: t.page.body }, glow]}>
      {!full && <UiModeStrip />}
      {!full && !phone && <PageHeader route={route} />}
      {!full && phone && route.id !== 'vehicle' && (
        <MobileHeader
          route={route}
          lead={
            BOTTOM_ROUTES.includes(route.id)
              ? 'mark'
              : NO_BOTTOM_BAR.includes(route.id)
              ? 'menu'
              : 'back'
          }
          onBack={back}
        />
      )}
      <View style={styles.page}>
        {Body && (
          <CrashGuard page>
            <Body />
          </CrashGuard>
        )}
      </View>
      {themed && (
        <View style={[styles.theme, themed]}>
          <ThemeButton />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  theme: { position: 'absolute' },
  side: { end: 14, top: '50%', marginTop: -22 },
  corner: { end: 16, bottom: 16 },
});
