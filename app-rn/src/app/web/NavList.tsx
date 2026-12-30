// The browser menu's groups and links (app-shell.js buildNav): plain groups always open,
// fold groups collapsed unless they hold the current page, About under a hairline.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { routeForHref } from '@app/navigation/routes';
import type { WebNavEntry } from '@app/navigation/types';
import { navText } from '@app/navigation/navText';
import { WEB_NAV } from '@generated/webNav';
import { tr } from '@i18n/useT';
import { checkForUpdates } from '@pages/about/update';
import { useUpdateMark } from '@pages/about/update/updateMark';
import { remember, remembered } from '@platform/storage';
import AutoGrid from '@components/cards/AutoGrid';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { WEB_ICONS } from './icons';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { hiddenIn } from './hiddenPages';
import { UiModeRows } from './UiModeRows';
import { usePageColors } from '@theme/colors';

interface Group {
  kind: 'plain' | 'fold' | 'divider';
  /** English group name; keys the open state. */
  label: string;
  head: WebNavEntry;
  svg?: LineArt;
  links: WebNavEntry[];
}

function buildGroups(): Group[] {
  const groups: Group[] = [];
  for (const e of WEB_NAV) {
    if (e.group !== undefined) {
      const kind =
        e.i18n === 'nav.about_group' ? 'divider' : e.svg ? 'fold' : 'plain';
      groups.push({ kind, label: e.group, head: e, svg: e.svg, links: [] });
    } else if (groups.length && (!e.href || routeForHref(e.href)?.body)) {
      groups[groups.length - 1].links.push(e);
    }
  }
  return groups;
}

const GROUPS = buildGroups();

/** rail: icons only, without the plain headers. tiles: the phone's three columns. */
export type NavLook = 'list' | 'rail' | 'tiles';

const foldKey = (g: Group) => `overdrive.navGroup.${g.head.i18n}`;

interface Props {
  current: string;
  look: NavLook;
  onOpen: (routeId: string) => void;
  /** "Check for Updates" was pressed. */
  onCheck?: () => void;
}

/** "Check for Updates": not a page. */
function UpdateLink({
  look,
  onCheck,
}: {
  look: NavLook;
  onCheck?: () => void;
}) {
  const t = usePageColors();
  const { mark, checking } = useUpdateMark(
    useShallow(s => ({ mark: s.mark, checking: s.checking })),
  );
  const label = tr('update.check_for_updates');
  const compact = look === 'rail';
  const tile = look === 'tiles';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        onCheck?.();
        checkForUpdates();
      }}
      style={({ pressed }) => [
        styles.link,
        compact && styles.linkCompact,
        tile && [styles.tile, { backgroundColor: t.well }],
        pressed && { backgroundColor: t.well },
        checking && styles.checking,
      ]}
    >
      <LineIcon
        icon={WEB_ICONS.update}
        size={tile ? 22 : 20}
        color={mark ? t.primary : t.onSurfaceVariant}
      />
      {!compact && (
        <Text
          numberOfLines={tile ? 2 : 1}
          style={[
            tile ? styles.tileLabel : styles.label,
            { color: t.onSurface },
          ]}
        >
          {label}
        </Text>
      )}
      {!compact && mark === 'new' && (
        <Text
          style={[
            styles.badge,
            { backgroundColor: t.primary, color: t.onPrimary },
          ]}
        >
          {tr('update.badge_new')}
        </Text>
      )}
      {!compact && mark === 'newer' && (
        <View style={[styles.dot, { backgroundColor: t.primary }]} />
      )}
    </Pressable>
  );
}

function NavLink({
  entry,
  active,
  sub,
  look,
  onOpen,
}: {
  entry: WebNavEntry;
  active: boolean;
  sub: boolean;
  look: NavLook;
  onOpen: (routeId: string) => void;
}) {
  const t = usePageColors();
  const route = entry.href ? routeForHref(entry.href) : undefined;
  const color = active ? t.onSecondaryContainer : t.onSurface;
  const compact = look === 'rail';
  const tile = look === 'tiles';
  return (
    <Pressable
      accessibilityLabel={navText(entry)}
      onPress={() => route && onOpen(route.id)}
      style={({ pressed }) => [
        styles.link,
        compact ? styles.linkCompact : sub ? styles.linkSub : null,
        tile && [styles.tile, { backgroundColor: t.well }],
        (active || pressed) && {
          backgroundColor: active ? t.secondaryContainer : t.well,
        },
      ]}
    >
      {(!sub || look !== 'list') && entry.svg && (
        <LineIcon
          icon={entry.svg}
          size={tile ? 22 : 20}
          color={active ? t.onSecondaryContainer : t.onSurfaceVariant}
        />
      )}
      {!compact && (
        <Text
          numberOfLines={tile ? 2 : 1}
          style={[
            tile ? styles.tileLabel : sub ? styles.subLabel : styles.label,
            { color },
          ]}
        >
          {navText(entry)}
        </Text>
      )}
    </Pressable>
  );
}

export default function NavList({ current, look, onOpen, onCheck }: Props) {
  const t = usePageColors();
  const compact = look === 'rail';
  const tiles = look === 'tiles';
  const isCurrent = (e: WebNavEntry) =>
    !!e.href && routeForHref(e.href)?.id === current;
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const hidden = hiddenIn(useUiMode(isSimple), current);
  // A group goes with its links; About also holds the update check.
  const groups = GROUPS.map(g => ({
    ...g,
    links: g.links.filter(e => !hidden(e)),
  })).filter(g => g.links.length || g.kind === 'divider');

  return (
    <View style={[styles.nav, compact && styles.navCompact]}>
      {groups.map(g => {
        const holdsCurrent = g.links.some(isCurrent);
        const expanded =
          open[g.label] ?? (holdsCurrent || remembered(foldKey(g)) === '0');
        const toggle = () => {
          setOpen({ ...open, [g.label]: !expanded });
          remember(foldKey(g), expanded ? '1' : '0');
        };
        const links = (g.kind !== 'fold' || expanded ? g.links : []).map(e => (
          <NavLink
            key={e.href}
            entry={e}
            active={isCurrent(e)}
            sub={g.kind === 'fold'}
            look={look}
            onOpen={onOpen}
          />
        ));
        if (g.kind === 'divider')
          links.push(<UpdateLink key="update" look={look} onCheck={onCheck} />);
        return (
          <View key={g.label} style={[styles.group, tiles && styles.tiles]}>
            {g.kind === 'plain' && !compact && (
              <Text style={[styles.plainHeader, { color: t.onSurfaceVariant }]}>
                {navText(g.head)}
              </Text>
            )}
            {g.kind === 'divider' && (
              <View
                style={[styles.divider, { backgroundColor: t.sidebarBorder }]}
              />
            )}
            {g.kind === 'fold' && (
              <>
                <View
                  style={[
                    styles.foldRule,
                    { backgroundColor: t.sidebarBorder },
                  ]}
                />
                <Pressable
                  accessibilityLabel={navText(g.head)}
                  onPress={toggle}
                  style={[styles.fold, compact && styles.linkCompact]}
                >
                  {g.svg && (
                    <LineIcon
                      icon={g.svg}
                      size={20}
                      color={t.onSurfaceVariant}
                    />
                  )}
                  {!compact && (
                    <>
                      <Text style={[styles.foldLabel, { color: t.onSurface }]}>
                        {navText(g.head)}
                      </Text>
                      <View style={expanded && styles.chevronOpen}>
                        <LineIcon
                          icon={WEB_ICONS.chevronDown}
                          size={14}
                          color={t.outline}
                        />
                      </View>
                    </>
                  )}
                </Pressable>
              </>
            )}
            {tiles && links.length > 0 ? (
              <AutoGrid columns={3}>{links}</AutoGrid>
            ) : (
              links
            )}
          </View>
        );
      })}
      <UiModeRows look={look} />
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { paddingVertical: 8, paddingHorizontal: 12 },
  navCompact: { paddingBottom: 32 },
  tiles: { gap: 8, marginBottom: 8, marginHorizontal: 4 },
  tile: {
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 8,
    flexGrow: 1,
    height: 'auto',
    minHeight: 88,
    paddingVertical: 12,
    paddingStart: 6,
    paddingEnd: 6,
    borderRadius: 16,
  },
  tileLabel: {
    maxWidth: '100%',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  group: { gap: 4 },
  plainHeader: {
    paddingTop: 18,
    paddingHorizontal: 16,
    paddingBottom: 6,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19.5,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  linkSub: { paddingStart: 48 },
  linkCompact: {
    justifyContent: 'center',
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 24,
  },
  checking: { opacity: 0.6 },
  badge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 13.2,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { flex: 1, fontSize: 15, fontWeight: '500' },
  subLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  foldRule: { height: 1, marginTop: 4 },
  fold: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    marginTop: 7,
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  foldLabel: { flex: 1, marginStart: 12, fontSize: 15, fontWeight: '500' },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  divider: { height: 1, marginVertical: 12, marginHorizontal: 16 },
});
