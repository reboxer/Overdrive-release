// Browser: the web pages have no Settings page; the menu's Settings group folds open instead.
// This lists that group, for the car rail's Settings route reached by URL.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { routeForHref } from '@app/navigation/routes';
import { navText } from '@app/navigation/navText';
import { WEB_NAV } from '@generated/webNav';
import { tr } from '@i18n/useT';
import ActionRow from '@components/rows/ActionRow';

const start = WEB_NAV.findIndex(e => e.i18n === 'nav.settings_group');
const end = WEB_NAV.findIndex((e, i) => i > start && e.group !== undefined);
const LINKS = WEB_NAV.slice(start + 1, end).filter(e => e.href && e.svg);

export default function SettingsScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const navigation = useNavigation();
  return (
    <ScrollView>
      {header}
      <View style={styles.list}>
        {LINKS.map(e => {
          const route = routeForHref(e.href!);
          return (
            <ActionRow
              key={e.href}
              icon={{ car: 'settings', web: e.svg! }}
              title={navText(e)}
              value={
                route?.webTitle && tr(route.webTitle) !== navText(e)
                  ? tr(route.webTitle)
                  : ''
              }
              onPress={() => route && navigation.navigate(route.id as never)}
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
