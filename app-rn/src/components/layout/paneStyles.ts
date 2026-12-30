// Car: shared Settings pane text and spacing (od_page_padding_h, PageTitle, Settings.* text styles).
import { StyleSheet } from 'react-native';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';

export const paneStyles = StyleSheet.create({
  page: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 24 },
  /** HeadlineSmall in bold, the title of most panes. */
  headline: { ...m3.headlineSmall, fontWeight: 'bold' },
  title: { fontSize: 24, letterSpacing: -0.24, lineHeight: 32, ...medium },
  lede: { marginTop: 2, fontSize: 14, lineHeight: 20, letterSpacing: 0.25 },
  /** Widget.Overdrive.Revamp.Card: surfaceContainer, 12dp corners, 16dp padding. */
  card: { marginTop: 14, borderRadius: 12, padding: 16, overflow: 'hidden' },
  rowTitle: { fontSize: 15, lineHeight: 20, ...medium },
  rowMeta: { fontSize: 13, lineHeight: 18 },
});
