// Browser: the web pages have no Settings page; the menu's Settings group folds open instead.
// This lists that group, for the car rail's Settings route reached by URL.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { routeById } from '@app/navigation/routes';
import { MENU } from '@app/web/menu';
import { tr } from '@i18n/useT';
import ActionRow from '@components/rows/ActionRow';

const { links } = MENU.find(g => g.title === 'nav.settings_group')!;

export default function SettingsScreen() {
  const navigation = useNavigation();
  return (
    <ScrollView>
      <View style={styles.list}>
        {links.map(({ route, icon }) => {
          const { navLabel, webTitle } = routeById(route)!;
          const label = tr(navLabel);
          const title = webTitle && tr(webTitle);
          return (
            <ActionRow
              key={route}
              icon={{ car: 'settings', web: icon }}
              title={label}
              value={title && title !== label ? title : ''}
              onPress={() => navigation.navigate(route as never)}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10, paddingHorizontal: 24, paddingBottom: 32, maxWidth: 760 },
});
