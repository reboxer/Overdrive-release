// Car: Settings → About (fragment_settings_about.xml).
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import { useOnFocus } from '@hooks/useOnFocus';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import CreditRow from './creditList/CreditRow';
import { countOf, medalOf } from './creditList/medals';
import ActionRow from '@components/rows/ActionRow';
import SectionLabel from '@components/cards/SectionLabel';
import { aboutLinks, supportLinks } from './aboutLinks';
import { CONTRIBUTORS, SUPPORTERS, type Credit } from './credits';
import { tr } from '@i18n/useT';
import { whileOpen } from './aboutStore';
import { AppCard, UpdateCard, VehicleCard } from './cards';

type Row = { title: string } | { person: Credit };

const ROWS: Row[] = [
  ...CONTRIBUTORS.map(person => ({ person })),
  { title: 'about.supporters_title' },
  ...SUPPORTERS.map(person => ({ person })),
];
const HAS_TIERS = SUPPORTERS.some(p => medalOf(p.tier) || countOf(p.count));

/** A piece of the Thanks card, which spans the rows of the list. */
function Thanks({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <View
      style={[styles.thanks, { backgroundColor: t.surfaceContainer }, style]}
    >
      {children}
    </View>
  );
}

function ListTitle({ title }: { title: string }) {
  const t = useTheme();
  return (
    <Text
      style={[m3.labelLarge, styles.listTitle, { color: t.onSurfaceVariant }]}
    >
      {tr(title)}
    </Text>
  );
}

function Person({ person }: { person: Credit }) {
  const t = useTheme();
  return (
    <CreditRow
      {...person}
      last
      look={{
        padV: 10,
        padH: 0,
        gap: 14,
        nameSize: 15,
        nameWeight: '400',
        text: t.onSurface,
        sub: t.onSurfaceVariant,
        surface: t.surfaceContainer,
        divider: null,
        countMono: 'monospace',
      }}
    />
  );
}

function Top() {
  const t = useTheme();
  const sub = { color: t.onSurfaceVariant };
  return (
    <>
      <Text style={[m3.bodyMedium, styles.intro, sub]}>
        {tr('about.row_subtitle')}
      </Text>

      <AppCard />
      <VehicleCard />
      <UpdateCard />

      {aboutLinks().map(link => (
        <View key={link.title} style={styles.gap}>
          <ActionRow {...link} />
        </View>
      ))}

      <SectionLabel title={tr('about.support_section')} />
      <Thanks style={styles.first}>
        <Text style={[m3.titleMedium, { color: t.onSurface }]}>
          {tr('about.thanks_title')}
        </Text>
        <Text style={[m3.bodySmall, styles.thanksSub, sub]}>
          {tr('about.settings_about_thanks_subtitle')}
        </Text>
        <ListTitle title="about.settings_about_contributors_title" />
      </Thanks>
    </>
  );
}

function Bottom() {
  const t = useTheme();
  const support = supportLinks();
  return (
    <>
      <Thanks style={styles.last}>
        {HAS_TIERS && (
          <Text style={[m3.bodySmall, styles.legend, { color: t.outline }]}>
            {tr('about.settings_about_tiers_explainer')}
          </Text>
        )}
      </Thanks>
      {support.map((link, i) => (
        <View key={link.title} style={i < support.length - 1 && styles.gap}>
          <ActionRow {...link} />
        </View>
      ))}
    </>
  );
}

const renderRow: ListRenderItem<Row> = ({ item }) => (
  <Thanks>
    {'title' in item ? (
      <ListTitle title={item.title} />
    ) : (
      <Person person={item.person} />
    )}
  </Thanks>
);

/** The car frame passes no header: the rail is the only chrome. */
export default function AboutScreen(_props: { header?: React.ReactNode }) {
  const t = useTheme();
  // The browser and Telegram can change these too.
  useOnFocus(whileOpen);
  return (
    <FlashList
      data={ROWS}
      renderItem={renderRow}
      keyExtractor={(row, i) => `${i}`}
      getItemType={row => ('title' in row ? 'title' : 'person')}
      ListHeaderComponent={Top}
      ListFooterComponent={Bottom}
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.page}
    />
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  intro: { marginBottom: 20 },
  gap: { marginBottom: 12 },
  thanks: { paddingHorizontal: 24 },
  first: { paddingTop: 24, borderTopStartRadius: 8, borderTopEndRadius: 8 },
  last: {
    marginBottom: 12,
    paddingBottom: 24,
    borderBottomStartRadius: 8,
    borderBottomEndRadius: 8,
  },
  thanksSub: { marginTop: 4 },
  listTitle: { marginTop: 20, marginBottom: 8 },
  legend: { marginTop: 10 },
});
