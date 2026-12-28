import React, { useEffect, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { startExpertTour } from './car/guide/expertTour';
import { startFirstRun } from './car/guide/firstRun';
import { navigation } from './car/guide/guide';
import GuideOverlay from './car/guide/GuideOverlay';
import { classicBack } from './car/backStack';
import { keepPage, stateBefore } from './car/lastPage';
import { openLaunchLink, watchLaunchLinks } from './car/launchLink';
import { startLauncherInvite } from './car/launcherInvite';
import { pageMotion } from './car/pageMotion';
import RailFrame from './car/Rail';
import { lookForUpdate } from '@pages/about/update';
import { followReadingDirection } from '@platform/interfaceMode';
import { inPage } from '@components/motion/Loop';
import { SCREENS } from './screens';
import { useNavTheme } from './navTheme';

const Tab = createBottomTabNavigator();
const noBar = () => null;

/** Car: the native rail on the left, the page on the right; a link (launchLink) opens over the Dashboard. */
export default function Shell() {
  useEffect(followReadingDirection, []);
  useEffect(startFirstRun, []);
  useEffect(startLauncherInvite, []);
  useEffect(watchLaunchLinks, []);
  useEffect(lookForUpdate, []);
  const [before] = useState(stateBefore);
  return (
    <NavigationContainer
      ref={navigation}
      theme={useNavTheme()}
      onReady={openLaunchLink}
      initialState={before}
      onStateChange={keepPage}
    >
      <Tab.Navigator
        initialRouteName="dashboard"
        UNSTABLE_router={classicBack}
        // Back returns to the page it was opened from, as in the classic app.
        backBehavior="history"
        tabBar={noBar}
        screenLayout={inPage}
        layout={({ state, navigation: tabs, children }) => (
          <RailFrame state={state} navigation={tabs} onTour={startExpertTour}>
            {children}
          </RailFrame>
        )}
        screenOptions={({ route, navigation: tabs }) => {
          const { routes, index } = tabs.getState();
          return {
            headerShown: false,
            ...pageMotion(route.name, routes[index].name),
          };
        }}
      >
        {SCREENS.map(({ route, component }) => (
          <Tab.Screen key={route.id} name={route.id} component={component} />
        ))}
      </Tab.Navigator>
      <GuideOverlay />
    </NavigationContainer>
  );
}
