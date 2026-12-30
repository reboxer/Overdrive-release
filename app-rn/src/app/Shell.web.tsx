import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import {
  getStateFromPath,
  NavigationContainer,
  type LinkingOptions,
} from '@react-navigation/native';
import { ROUTES } from './navigation/routes';
import { appLink } from './navigation/webLink';
import { tr } from '@i18n/useT';
import { watchUpdates } from '@pages/about/update';
import { inPage } from '@components/motion/Loop';
import { useImmersive } from '@hooks/immersive';
import { useNavTheme } from './navTheme';
import { SCREENS } from './screens';
import BottomNav, { NO_BOTTOM_BAR } from './web/BottomNav';
import { followCar } from './web/appearance';
import MenuSheet from './web/MenuSheet';
import OfflineBanner from './web/OfflineBanner';
import { openSearch } from './web/SearchPalette';
import { useLatest } from '@hooks/useLatest';
import { showSetting } from './web/showSetting';
import type { Found } from './web/searchPages';
import Sidebar from './web/Sidebar';
import { WebChrome } from './web/WebChrome';
import { useWebLayout, type WebLayout } from '@hooks/useWebLayout';
import { usePageColors } from '@theme/colors';

const Tab = createBottomTabNavigator();

/** Browser URLs match the web pages: /remote-access, /trips, / for the dashboard. */
const linking: LinkingOptions<ReactNavigation.RootParamList> = {
  prefixes: [],
  // Bookmarks and notifications hold the classic pages' addresses: /events.html?file=x, /performance.html#soh.
  getStateFromPath: (path, options) => {
    const link = appLink(path.replace(/#.*/, '') + window.location.hash);
    return link && options?.screens && link.route in options.screens
      ? { routes: [{ name: link.route, params: link.params }] }
      : getStateFromPath(path, options);
  },
  config: {
    screens: Object.fromEntries(
      ROUTES.filter(r => !r.carOnly).map(r => [
        r.id,
        r.webPath === 'index' ? '' : r.webPath,
      ]),
    ),
  },
};

function WebNav({
  state,
  navigation,
  layout,
  onMore,
}: BottomTabBarProps & {
  layout: WebLayout;
  onMore: () => void;
}) {
  const current = state.routes[state.index].name;
  const open = (id: string) => navigation.navigate(id);
  if (useImmersive()) return null;
  if (layout === 'phone')
    return NO_BOTTOM_BAR.includes(current) ? null : (
      <BottomNav current={current} onOpen={open} onMore={onMore} />
    );
  return (
    <Sidebar current={current} compact={layout === 'rail'} onOpen={open} />
  );
}

/** Ctrl or Cmd with K anywhere, or / when nothing is being typed. */
function isSearchKey(e: KeyboardEvent): boolean {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') return true;
  const at = e.target as HTMLElement;
  const typing =
    at.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName);
  return e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing;
}

/** Browser: sidebar, icon rail or phone bottom bar by width, like the web pages. */
/** The browser's URL picks the page, so a launch `page` is not used here. */
export default function Shell(_: { page?: string }) {
  const layout = useWebLayout();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = React.useRef<any>(null);
  const { primary } = usePageColors();
  const openFound = ({ route, tab, setting, label }: Found) => {
    setMenuOpen(false);
    navRef.current?.navigate(route, tab && { tab });
    if (setting) showSetting(label, primary);
  };
  const search = useLatest(() => openSearch(openFound));
  const chrome = useMemo(
    () => ({
      openMenu: () => setMenuOpen(true),
      openSearch: () => search.current(),
    }),
    [search],
  );
  useEffect(watchUpdates, []);
  useEffect(() => {
    followCar();
    const onKey = (e: KeyboardEvent) => {
      if (!isSearchKey(e)) return;
      e.preventDefault();
      search.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [search]);
  return (
    <WebChrome.Provider value={chrome}>
      <View style={styles.root}>
        <NavigationContainer
          ref={navRef}
          theme={useNavTheme()}
          linking={linking}
          documentTitle={{
            formatter: (_options, route) => {
              const def = ROUTES.find(r => r.id === route?.name);
              return `${tr(
                def?.webTitle ?? def?.navLabel ?? 'nav.dashboard',
              )} - OverDrive`;
            },
          }}
        >
          <Tab.Navigator
            initialRouteName="dashboard"
            screenLayout={inPage}
            tabBar={props => (
              <WebNav
                {...props}
                layout={layout}
                onMore={() => setMenuOpen(true)}
              />
            )}
            screenOptions={{
              headerShown: false,
              tabBarPosition: layout === 'phone' ? 'bottom' : 'left',
              animation: 'none',
            }}
          >
            {SCREENS.map(({ route, component }) => (
              <Tab.Screen
                key={route.id}
                name={route.id}
                component={component}
              />
            ))}
          </Tab.Navigator>
        </NavigationContainer>
        <OfflineBanner />
        {layout === 'phone' && menuOpen && (
          <MenuSheet
            current={navRef.current?.getCurrentRoute()?.name ?? 'dashboard'}
            onOpen={id => {
              setMenuOpen(false);
              navRef.current?.navigate(id);
            }}
            onClose={() => setMenuOpen(false)}
          />
        )}
      </View>
    </WebChrome.Provider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
