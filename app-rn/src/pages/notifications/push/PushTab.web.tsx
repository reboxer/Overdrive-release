// Browser: push on this device: switching it on, which categories, and the lowest severity.
import React, { useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { NotifCategory, Severity } from '@api/endpoints/notification';
import { tr } from '@i18n/useT';
import { PUSH_ORIGIN, ZROK_ORIGIN } from '@platform/pushNotifications';
import { sizes } from '@theme/sizes';
import BtnGroup from '@components/buttons/BtnGroup';
import InfoNote from '@components/feedback/InfoNote';
import { SettingDesc } from '@components/rows/SettingRow';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { PageLookContext } from '@components/cards/changed';
import { useCardFold } from '@components/cards/fold';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { LogPill, severityLook } from '../log/LogCard';
import {
  categoryLabel,
  categoryNote,
  groupLabel,
  severityHelp,
  severityName,
} from '../notifText';
import {
  disable,
  enable,
  isMuted,
  loadPush,
  sendTest,
  setMinSeverity,
  setMuted,
  usePush,
} from './pushStore.web';
import Hero from '@components/layout/Hero';
import { BellIcon, FunnelIcon, TagIcon } from '@components/icons/lucide';

/** Replaced by the three surveillance tiers; the car keeps it for old devices. */
const HIDDEN = 'surveillance.motion';

function DeliveryCard() {
  const { onePage } = useContext(PageLookContext);
  const t = usePageColors();
  const { permission, categories, busy } = usePush(
    useShallow(s => ({
      permission: s.permission,
      categories: s.categories,
      busy: s.busy,
    })),
  );
  const color =
    permission === 'granted'
      ? t.primary
      : permission === 'denied' || permission === 'zrok_required'
      ? t.bad
      : permission === 'default'
      ? t.warning
      : t.onSurfaceVariant;
  const stuck = busy || !PUSH_ORIGIN;
  const title = tr('notif.push_delivery');
  const desc = tr('notif.push_delivery_sub');
  const body = (
    <>
      {!ZROK_ORIGIN && <InfoNote warning text={tr('notif.origin_banner')} />}
      {categories === 'not_ready' && (
        <InfoNote warning text={tr('notif.backend_banner')} />
      )}
      <View style={[styles.state, { backgroundColor: t.well }]}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text
          style={[
            styles.stateText,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {permission && tr(`notif.perm_${permission}`)}
        </Text>
      </View>
      <View style={styles.buttons}>
        {permission !== 'granted' && (
          <WButton
            height={40}
            label={tr('notif.enable_btn')}
            disabled={stuck || permission !== 'default'}
            onPress={enable}
          />
        )}
        <WButton
          height={40}
          quiet
          label={tr('notif.test_btn')}
          disabled={stuck}
          onPress={sendTest}
        />
        {permission === 'granted' && (
          <WButton
            height={40}
            danger
            label={tr('notif.disable_btn')}
            disabled={stuck}
            onPress={disable}
          />
        )}
      </View>
    </>
  );
  // One more card to fold where they are all on one page.
  return onePage ? (
    <WCard icon={BellIcon} title={title} desc={desc}>
      {body}
    </WCard>
  ) : (
    <Hero
      icon={BellIcon}
      on={false}
      asRow="wide"
      iconColor={t.primary}
      flush
      title={title}
      desc={desc}
    >
      {body}
    </Hero>
  );
}

function CategoryRow({ c, last }: { c: NotifCategory; last: boolean }) {
  const t = usePageColors();
  const { me, muted } = usePush(
    useShallow(s => ({ me: s.me, muted: s.muted })),
  );
  const [help, setHelp] = useState(false);
  const look =
    c.severity === 'auto' || c.severity === 'warn' || c.severity === 'critical'
      ? severityLook(t, c.severity)
      : { back: t.wellStrong, ink: t.onSurfaceVariant };
  const note = categoryNote(c);
  return (
    <SwitchRow
      wide
      last={last}
      label={categoryLabel(c)}
      value={!!me && !isMuted(c, muted)}
      disabled={!me || !muted}
      onChange={on => setMuted(c, !on)}
    >
      <View style={styles.name}>
        <Text
          style={[
            styles.stateText,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {categoryLabel(c)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={severityHelp(c.severity)}
          aria-expanded={help}
          hitSlop={8}
          onPress={() => setHelp(!help)}
        >
          <LogPill text={severityName(c.severity).toUpperCase()} {...look} />
        </Pressable>
      </View>
      {help && (
        <Text style={{ color: look.ink, fontSize: sizes.fs.label }}>
          {severityHelp(c.severity)}
        </Text>
      )}
      {!!note && <SettingDesc text={note} />}
    </SwitchRow>
  );
}

function CategoriesCard() {
  const fold = useCardFold('never');
  const t = usePageColors();
  const categories = usePush(s => s.categories);
  const quiet = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const groups = new Map<string, NotifCategory[]>();
  if (Array.isArray(categories))
    for (const c of categories) {
      if (c.id === HIDDEN) continue;
      const g = groupLabel(c.group);
      groups.set(g, [...(groups.get(g) ?? []), c]);
    }
  const empty = {
    loading: 'common.loading',
    not_ready: 'notif.backend_not_ready',
    failed: 'notif.categories_load_failed',
  };
  return (
    <WCard
      icon={TagIcon}
      fold={fold}
      title={tr('notif.categories')}
      desc={tr('notif.categories_sub')}
    >
      {!groups.size && (
        <Text style={[quiet, styles.empty]}>
          {tr(
            typeof categories === 'string'
              ? empty[categories]
              : 'notif.no_categories',
          )}
        </Text>
      )}
      {[...groups].map(([group, list]) => (
        <View key={group}>
          <Text accessibilityRole="header" style={[quiet, styles.group]}>
            {group}
          </Text>
          {list.map((c, i) => (
            <CategoryRow key={c.id} c={c} last={i === list.length - 1} />
          ))}
        </View>
      ))}
    </WCard>
  );
}

function ImportanceCard() {
  const fold = useCardFold('never');
  const t = usePageColors();
  const { me, minSeverity } = usePush(
    useShallow(s => ({ me: s.me, minSeverity: s.minSeverity })),
  );
  return (
    <WCard
      icon={FunnelIcon}
      fold={fold}
      title={tr('notif.min_importance')}
      desc={tr('notif.min_importance_sub')}
    >
      <View style={styles.choice}>
        <BtnGroup<Severity>
          options={(['info', 'warn', 'critical'] as const).map(value => ({
            value,
            label: tr(`notif.min_${value}`),
          }))}
          value={minSeverity}
          disabled={!me}
          onChange={v => v !== minSeverity && setMinSeverity(v)}
        />
      </View>
      {!me && (
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
          {tr('notif.enable_first')}
        </Text>
      )}
    </WCard>
  );
}

export default function PushTab() {
  useEffect(() => {
    loadPush();
  }, []);
  return (
    <>
      <DeliveryCard />
      <CategoriesCard />
      <ImportanceCard />
    </>
  );
}

const styles = StyleSheet.create({
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  dot: { width: 10, height: 10, marginEnd: 12, borderRadius: 5 },
  stateText: { flexShrink: 1, fontWeight: '600' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  name: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  empty: { paddingVertical: 24, textAlign: 'center' },
  group: { paddingTop: 18, fontWeight: '600' },
  choice: { marginTop: 14, marginBottom: 8 },
});
