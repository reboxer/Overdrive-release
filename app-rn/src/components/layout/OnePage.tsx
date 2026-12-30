// Shared: a settings page of the new interface: what most people need first, then its cards one under another where the
// classic page has tabs. "Show advanced options" shows them; Simple only those with a setting that was changed, when
// asked to. A link to a tab scrolls to its first card.
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import WButton from '@components/buttons/WButton';
import { PageLookContext } from '@components/cards/changed';
import CustomNote from '@components/feedback/CustomNote';
import { CheckIcon } from '@components/icons/lucide';
import AdvancedTile from '@components/rows/AdvancedTile';
import { useLinkedTab } from '@hooks/savedTab';
import { useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import TabbedPage from './TabbedPage';

export interface PageSection {
  id: string;
  /** The classic page's tab it is on, for a link to that. */
  tab?: string;
  /** Shown over it with "Show advanced options": the first card of a group. */
  title?: string;
  /** The marks of the settings in it that Simple has no control for. */
  holds?: readonly string[];
  /** Part of Simple too, title and all. */
  always?: boolean;
  /** Can be given how to scroll to it, or to a place `below` its top. */
  body:
    | React.ReactNode
    | ((toTop: (below?: number) => void) => React.ReactNode);
}

const NONE: readonly string[] = [];

export default function OnePage({
  hero,
  top,
  changed = NONE,
  noteOnly = false,
  sections,
  apply,
}: {
  hero?: React.ReactNode;
  top: React.ReactNode;
  /** The marks of the settings that differ from their default. */
  changed?: readonly string[];
  /** The page places "Show advanced options" itself. */
  noteOnly?: boolean;
  sections: PageSection[];
  /** Advanced settings waiting for Apply; the button shows only then. */
  apply?: { enabled: boolean; saving: boolean; onPress: () => void };
}) {
  const t = usePageColors();
  const advanced = useUiMode(s => s.advanced);
  const [places, setPlaces] = useState<Record<string, number>>({});
  const [target, setTarget] = useState({ id: '', below: 0, key: 0 });
  const [asked, setAsked] = useState(false);
  /** The tab a link asked for: Simple shows its cards too, open. */
  const [linked, setLinked] = useState('');
  const revealed = asked && !advanced && changed.length > 0;
  const holdsChanged = (s: PageSection) =>
    !!s.holds?.some(mark => changed.includes(mark));
  const tabOf = (s: PageSection) => s.tab ?? s.id;
  const shown = sections.filter(
    s =>
      advanced ||
      s.always ||
      tabOf(s) === linked ||
      (revealed && holdsChanged(s)),
  );
  const go = (id: string, below = 0) =>
    setTarget(l => ({ id, below, key: l.key + 1 }));
  useLinkedTab([...new Set(sections.map(tabOf))], tab => {
    setLinked(tab);
    go(sections.find(s => tabOf(s) === tab)!.id);
  });
  const y = places[target.id];
  const look = useMemo(
    () => ({ onePage: true, changed, revealed }),
    [changed, revealed],
  );
  const openLook = useMemo(() => ({ ...look, revealed: true }), [look]);
  return (
    <PageLookContext.Provider value={look}>
      <TabbedPage
        hero={hero}
        scrollTo={
          y === undefined ? undefined : { y: y + target.below, key: target.key }
        }
      >
        {top}
        <CustomNote
          count={changed.length}
          shown={revealed}
          onToggle={show => {
            setAsked(show);
            const first = sections.find(holdsChanged);
            if (show && first) go(first.id);
          }}
        />
        {!noteOnly && <AdvancedTile />}
        {shown.map(({ id, title, always, body, ...s }) => (
          <View
            key={id}
            onLayout={e => {
              const at = e.nativeEvent.layout.y;
              setPlaces(p => (p[id] === at ? p : { ...p, [id]: at }));
            }}
            style={styles.section}
          >
            {(advanced || always) && !!title && (
              <Text
                accessibilityRole="header"
                style={[
                  styles.title,
                  { color: t.onSurfaceVariant, fontSize: sizes.fs.body },
                ]}
              >
                {title}
              </Text>
            )}
            <PageLookContext.Provider
              value={
                !advanced && tabOf({ id, body, ...s }) === linked
                  ? openLook
                  : look
              }
            >
              {typeof body === 'function' ? body(below => go(id, below)) : body}
            </PageLookContext.Provider>
          </View>
        ))}
        {apply?.enabled && <View style={styles.room} />}
      </TabbedPage>
      {(apply?.enabled || apply?.saving) && (
        <View style={styles.apply}>
          <WButton
            icon={CheckIcon}
            label={tr(apply.saving ? 'common.saving' : 'common.apply_changes')}
            disabled={apply.saving}
            onPress={apply.onPress}
          />
        </View>
      )}
    </PageLookContext.Provider>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16 },
  title: { marginHorizontal: 4, marginBottom: -4, fontWeight: '600' },
  room: { height: 64 },
  apply: {
    position: 'absolute',
    end: 24,
    bottom: 16,
    borderRadius: 999,
    boxShadow: '0 6px 18px rgba(0, 0, 0, 0.35)',
  },
});
