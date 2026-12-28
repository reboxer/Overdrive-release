// Browser: push on this device: switching it on, which categories, and the lowest severity.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { NotifCategory, Severity } from '@api/endpoints/notification';
import { tr } from '@i18n/useT';
import { PUSH_ORIGIN, ZROK_ORIGIN } from '@platform/pushNotifications';
import { sizes } from '@theme/sizes';
import BtnGroup from '@components/buttons/BtnGroup';
import InfoNote from '@components/feedback/InfoNote';
import { SettingDesc } from '@components/rows/SettingRow';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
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
import { BellIcon, FunnelIcon, TagIcon } from '@components/icons/lucide';

/** Replaced by the three surveillance tiers; the car keeps it for old devices. */
const HIDDEN = 'surveillance.motion';

function DeliveryCard() {
  const t = useWebTokens();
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
      ? t.danger
      : permission === 'default'
      ? t.warning
      : t.onSurfaceVariant;
  const stuck = busy || !PUSH_ORIGIN;
  return (
    <WCard icon={BellIcon} title={tr('notif.push_delivery')}>
      <SettingDesc text={tr('notif.push_delivery_sub')} />
      {!ZROK_ORIGIN && <InfoNote warning text={tr('notif.origin_banner')} />}
      {categories === 'not_ready' && (
        <InfoNote warning text={tr('notif.backend_banner')} />
      )}
      <View style={[styles.state, { backgroundColor: t.cssWell }]}>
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
            label={tr('notif.enable_btn')}
            disabled={stuck || permission !== 'default'}
            onPress={enable}
          />
        )}
        <WButton
          secondary
          label={tr('notif.test_btn')}
          disabled={stuck}
          onPress={sendTest}
        />
        {permission === 'granted' && (
          <WButton
            danger
            label={tr('notif.disable_btn')}
            disabled={stuck}
            onPress={disable}
          />
        )}
      </View>
    </WCard>
  );
}

function CategoryRow({ c, last }: { c: NotifCategory; last: boolean }) {
  const t = useWebTokens();
  const { me, muted } = usePush(
    useShallow(s => ({ me: s.me, muted: s.muted })),
  );
  const [help, setHelp] = useState(false);
  const look =
    c.severity === 'auto' || c.severity === 'warn' || c.severity === 'critical'
      ? severityLook(t, c.severity)
      : { back: t.cssWell2, ink: t.onSurfaceVariant };
  const note = categoryNote(c);
  return (
    <SwitchRow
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
  const t = useWebTokens();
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
    <WCard icon={TagIcon} title={tr('notif.categories')}>
      <SettingDesc text={tr('notif.categories_sub')} />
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
  const t = useWebTokens();
  const { me, minSeverity } = usePush(
    useShallow(s => ({ me: s.me, minSeverity: s.minSeverity })),
  );
  return (
    <WCard icon={FunnelIcon} title={tr('notif.min_importance')}>
      <SettingDesc text={tr('notif.min_importance_sub')} />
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
