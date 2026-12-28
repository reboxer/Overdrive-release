// Car: Settings → About (fragment_settings_about.xml).
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useOnFocus } from '@hooks/useOnFocus';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import CreditList from './creditList/CreditList';
import { countOf, medalOf } from './creditList/medals';
import ActionRow from '@components/rows/ActionRow';
import Card from '@components/cards/Card';
import SectionLabel from '@components/cards/SectionLabel';
import { aboutLinks, supportLinks } from './aboutLinks';
import { CONTRIBUTORS, SUPPORTERS } from './credits';
import { tr } from '@i18n/useT';
import { whileOpen } from './aboutStore';
import { AppCard, UpdateCard, VehicleCard } from './cards';

/** The car frame passes no header: the rail is the only chrome. */
export default function AboutScreen(_props: { header?: React.ReactNode }) {
  const t = useTheme();
  const links = aboutLinks();
  const support = supportLinks();
  useOnFocus(whileOpen);
  // The browser and Telegram can change these too.
  const hasTiers = SUPPORTERS.some(p => medalOf(p.tier) || countOf(p.count));
  const sub = { color: t.onSurfaceVariant };

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.page}
    >
      <Text style={[m3.bodyMedium, styles.intro, sub]}>
        {tr('about.row_subtitle')}
      </Text>

      <AppCard />
      <VehicleCard />
      <UpdateCard />

      {links.map(link => (
        <View key={link.title} style={styles.gap}>
          <ActionRow {...link} />
        </View>
      ))}

      <SectionLabel title={tr('about.support_section')} />
      <Card padded style={styles.gap}>
        <Text style={[m3.titleMedium, { color: t.onSurface }]}>
          {tr('about.thanks_title')}
        </Text>
        <Text style={[m3.bodySmall, styles.thanksSub, sub]}>
          {tr('about.settings_about_thanks_subtitle')}
        </Text>
        <Text style={[m3.labelLarge, styles.listTitle, sub]}>
          {tr('about.settings_about_contributors_title')}
        </Text>
        <View style={styles.list}>
          <CreditList people={CONTRIBUTORS} />
        </View>
        <Text style={[m3.labelLarge, styles.listTitle, sub]}>
          {tr('about.supporters_title')}
        </Text>
        <View style={styles.list}>
          <CreditList people={SUPPORTERS} />
        </View>
        {hasTiers && (
          <Text style={[m3.bodySmall, styles.legend, { color: t.outline }]}>
            {tr('about.settings_about_tiers_explainer')}
          </Text>
        )}
      </Card>

      {support.map((link, i) => (
        <View key={link.title} style={i < support.length - 1 && styles.gap}>
          <ActionRow {...link} />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  intro: { marginBottom: 20 },
  gap: { marginBottom: 12 },
  thanksSub: { marginTop: 4 },
  listTitle: { marginTop: 20 },
  list: { marginTop: 8 },
  legend: { marginTop: 10 },
});
