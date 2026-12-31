// Browser: what the update dialogs hold (update-flow.js).
import React, { lazy, Suspense, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Trans } from 'react-i18next';
import { ProgressBar } from 'react-native-paper';
import {
  updateApi,
  type UpdateChannel,
  type UpdatePreview,
  type UpdateVersion,
} from '@api/endpoints/update';
import { change } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import Checkbox from '@components/forms/Checkbox';
import LineIcon from '@components/icons/LineIcon';
import NoticeRows, { type Notice } from '../NoticeRows';
import PillTabs from '@components/buttons/PillTabs';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { firstLines, highlights } from './notes';
import {
  CircleArrowDownIcon,
  CircleCheckBigIcon,
  ClockIcon,
  HouseIcon,
  LinkInterlockedIcon,
  RefreshCcwIcon,
  TriangleExclamationPointIcon,
} from '@components/icons/lucide';
import { fullDay } from '@i18n/dateText';

/** Apart, so the Markdown package isn't in every page's first load. */
const ReleaseNotes = lazy(() => import('./ReleaseNotes'));

const ICON = {
  clock: ClockIcon,
  rotate: RefreshCcwIcon,
  link: LinkInterlockedIcon,
  home: HouseIcon,
  down: CircleArrowDownIcon,
  done: CircleCheckBigIcon,
};

function Title({ children }: { children: React.ReactNode }) {
  const t = usePageColors();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.title, { color: t.onSurface }]}
    >
      {children}
    </Text>
  );
}

function Small({ children }: { children: React.ReactNode }) {
  const t = usePageColors();
  return (
    <Text style={[styles.small, { color: t.onSurfaceVariant }]}>
      {children}
    </Text>
  );
}

function DoneIcon() {
  const t = usePageColors();
  return (
    <View style={[styles.done, { backgroundColor: t.primarySoft }]}>
      <LineIcon icon={ICON.done} size={26} color={t.primary} />
    </View>
  );
}

function Notes({ text }: { text: string }) {
  const t = usePageColors();
  const body = { ...styles.notesText, color: t.onSurfaceVariant };
  if (!text) return null;
  return (
    <ScrollView
      style={[styles.notes, { backgroundColor: t.well }]}
      nestedScrollEnabled
    >
      <Suspense fallback={<Text style={body}>{text}</Text>}>
        <ReleaseNotes
          text={text}
          look={{
            body,
            link: t.primary,
            code: t.wellStrong,
            border: t.outlineVariant,
          }}
        />
      </Suspense>
    </ScrollView>
  );
}

/** A translated sentence with its bold and code parts. */
function Rich({
  text,
  values,
  tinted,
}: {
  text: string;
  values?: Record<string, string | number>;
  tinted?: boolean;
}) {
  const t = usePageColors();
  return (
    <Trans
      i18nKey={text}
      values={values}
      components={{
        strong: (
          <Text style={[styles.strong, tinted && { color: t.warning }]} />
        ),
        code: <Text style={[styles.code, { backgroundColor: t.wellStrong }]} />,
      }}
    />
  );
}

const AUTO = ['updateSettings'];
/** Off until the car has answered, so it never promises what isn't saved. */
function AutoInstall() {
  const t = usePageColors();
  const { data } = useRead(AUTO, updateApi.settings);
  const [saving, setSaving] = useState(false);
  const on = data?.enabled === true;
  const ready = typeof data?.enabled === 'boolean' && !saving;
  const turn = async () => {
    setSaving(true);
    const ok = await change<{ enabled?: boolean }>(
      AUTO,
      s => ({ ...s, enabled: !on }),
      async () => (await updateApi.setAuto(!on)).enabled === !on,
    );
    setSaving(false);
    if (!ok) showToast(tr('update.auto_install_failed'), 'error');
  };
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled: !ready }}
      disabled={!ready}
      onPress={turn}
      style={styles.auto}
    >
      <View style={[styles.autoRow, !ready && styles.off]}>
        <Checkbox checked={on} />
        <Text style={[styles.autoTitle, { color: t.onSurface }]}>
          {tr('update.auto_install_title')}
        </Text>
      </View>
      <Small>{tr('update.auto_install_desc')}</Small>
    </Pressable>
  );
}

/** The channel's switch, "Install updates automatically", and what the channel is. */
function Channel({
  channel,
  onSwitched,
}: {
  channel: UpdateChannel;
  onSwitched: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const pick = async (next: UpdateChannel) => {
    if (next === channel) return;
    setBusy(true);
    let error = tr('errors.network');
    try {
      const saved = await updateApi.setChannel(next);
      if (saved.channel === next) {
        if (next === 'braveheart')
          showToast(tr('update.switched_to_braveheart_warn'));
        else
          showToast(
            tr('update.switched_to_channel', {
              channel: tr('update.channel_alpha'),
            }),
            'success',
          );
        return onSwitched();
      }
      error = saved.error || tr('common.unknown');
    } catch {}
    setBusy(false);
    showToast(tr('update.switch_channel_failed', { error }), 'error');
  };
  return (
    <>
      <PillTabs
        options={[
          { value: 'alpha', label: tr('update.channel_alpha') },
          { value: 'braveheart', label: tr('update.channel_braveheart') },
        ]}
        value={channel}
        onChange={pick}
        height={44}
        padH={8}
        font={13}
        checkGap={0}
        stretch
        plain
        disabled={busy}
      />
      <AutoInstall />
      <Small>{tr(`update.channel_${channel}_desc`)}</Small>
    </>
  );
}

function Report() {
  const t = usePageColors();
  return (
    <View style={[styles.report, { backgroundColor: t.warningSoft }]}>
      <Text style={[styles.reportHow, { color: t.onSurface }]}>
        {tr('update.report_how')}
      </Text>
      <View style={styles.reportLinks}>
        {['discord', 'github', 'whatsapp'].map(place => (
          <Pressable
            key={place}
            accessibilityRole="link"
            onPress={() => openUrl(tr(`update.report_${place}_url`))}
            style={[styles.reportLink, { borderColor: t.warning }]}
          >
            <Text style={[styles.reportLabel, { color: t.warning }]}>
              {tr(`update.report_${place}`)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function UpToDate({
  version,
  onSwitched,
}: {
  version: string;
  onSwitched: () => void;
}) {
  return (
    <View style={styles.gap}>
      <View>
        <DoneIcon />
        <Title>{tr('update.latest_version', { version })}</Title>
      </View>
      <Notes text={highlights(version)} />
      <Channel channel="braveheart" onSwitched={onSwitched} />
      <Report />
    </View>
  );
}

function VersionCard({
  version: v,
  onPress,
}: {
  version: UpdateVersion;
  onPress: () => void;
}) {
  const t = usePageColors();
  const name = v.version || v.tag;
  const notes = firstLines(highlights(name, v.releaseNotes), 3);
  const installed = v.relation === 'current';
  const published = v.publishedAt ? new Date(v.publishedAt) : null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.version,
        { backgroundColor: pressed ? t.wellStrong : t.well },
      ]}
    >
      <View style={styles.versionTop}>
        <Text style={[styles.versionName, { color: t.onSurface }]}>{name}</Text>
        {(installed || v.relation === 'older') && (
          <Text
            style={[
              styles.pill,
              installed
                ? { backgroundColor: t.primarySoft, color: t.primary }
                : { backgroundColor: t.warningSoft, color: t.warning },
            ]}
          >
            {tr(`update.pill_${installed ? 'installed' : 'older'}`)}
          </Text>
        )}
        {published && !isNaN(published.getTime()) && (
          <Text style={[styles.date, { color: t.onSurfaceVariant }]}>
            {fullDay(published.getTime())}
          </Text>
        )}
      </View>
      {!!notes && (
        <Text
          numberOfLines={3}
          style={[styles.versionNotes, { color: t.onSurfaceVariant }]}
        >
          {notes}
        </Text>
      )}
    </Pressable>
  );
}

export interface CatalogState {
  /** Absent while it loads. */
  versions?: UpdateVersion[];
  error?: string;
}

export function Catalog({
  versions,
  error,
  onPick,
  onRetry,
  onSwitched,
}: CatalogState & {
  onPick: (version: UpdateVersion) => void;
  onRetry: () => void;
  onSwitched: () => void;
}) {
  const t = usePageColors();
  const { height } = useWindowDimensions();
  const message =
    error ||
    (!versions && tr('update.checking')) ||
    (!versions?.length && tr('update.catalog_empty'));
  return (
    <View style={styles.gap}>
      <Title>{tr('update.catalog_title')}</Title>
      <Channel channel="alpha" onSwitched={onSwitched} />
      {message ? (
        <View style={styles.message}>
          <Text style={[styles.messageText, { color: t.onSurfaceVariant }]}>
            {message}
          </Text>
          {!!error && (
            <WButton
              secondary
              label={tr('update.catalog_retry')}
              onPress={onRetry}
            />
          )}
        </View>
      ) : (
        <ScrollView
          style={{ maxHeight: height * 0.48 }}
          contentContainerStyle={styles.versions}
          nestedScrollEnabled
        >
          {versions?.map(v => (
            <VersionCard key={v.tag} version={v} onPress={() => onPick(v)} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

export interface Target {
  from: string;
  to: string;
  notes?: string;
  /** Picked from the archive; without it the newest one is installed. */
  tag?: string;
  older?: boolean;
}

function effects(target: Target, p: UpdatePreview): Notice[] {
  const down = p.estimatedDowntimeSeconds || 150;
  const list: Notice[] = [
    {
      id: 'downtime',
      icon: ICON.clock,
      text: (
        <Rich
          text="update.downtime_warning"
          values={{ minutes: Math.round(down / 60) }}
        />
      ),
    },
  ];
  if (p.tunnelUrlMayChange)
    list.push({
      id: 'link',
      icon: ICON.rotate,
      text: <Rich text="update.rotation_warning" />,
    });
  else if (
    p.tunnelType &&
    p.tunnelType !== 'unknown' &&
    p.tunnelType !== 'cloudflared'
  )
    list.push({
      id: 'link',
      icon: ICON.link,
      text: (
        <Rich text="update.tunnel_stable" values={{ type: p.tunnelType }} />
      ),
    });
  if (p.localIpAddresses?.length)
    list.push({
      id: 'lan',
      icon: ICON.home,
      text: (
        <Rich
          text="update.lan_hint"
          values={{
            ips: p.localIpAddresses.join(', '),
            seconds: Math.round(down - (p.localRecoverySeconds || 60)),
          }}
        />
      ),
    });
  if (target.older)
    list.push({
      id: 'older',
      icon: ICON.down,
      text: tr('update.downgrade_note'),
    });
  if (p.recommendInApp !== false)
    list.push({
      id: 'inApp',
      icon: TriangleExclamationPointIcon,
      tinted: true,
      text: (
        <Rich
          tinted
          text="update.recommend_inapp_intro"
          values={{
            reason:
              p.recommendInAppReason || tr('update.recommend_inapp_default'),
          }}
        />
      ),
    });
  return list;
}

export function Offer({
  target,
  preview,
}: {
  target: Target;
  preview: UpdatePreview;
}) {
  const t = usePageColors();
  return (
    <View style={styles.gap}>
      <View>
        <Title>
          <Trans
            i18nKey="update.title_update_to"
            values={{ version: target.to }}
            components={{ span: <Text style={{ color: t.primary }} /> }}
          />
        </Title>
        <Small>{tr('update.currently_on', { version: target.from })}</Small>
      </View>
      <Notes text={highlights(target.to, target.notes)} />
      <NoticeRows notices={effects(target, preview)} />
      <AutoInstall />
    </View>
  );
}

export interface Step {
  text: string;
  message?: string;
  /** 0-100; absent while it can't be told. */
  percent?: number;
  failed?: boolean;
  /** While the car is away: which try to reach it this is. */
  attempt?: string;
}

export function Progress({ target, step }: { target: Target; step: Step }) {
  const t = usePageColors();
  const unknown = step.percent === undefined && !step.failed;
  return (
    <View style={styles.gap}>
      <View>
        <Title>{tr('update.updating')}</Title>
        <Small>
          {target.from} → {target.to}
        </Small>
      </View>
      <View style={styles.step}>
        <Text style={[styles.phase, { color: t.onSurface }]}>{step.text}</Text>
        {/* Paper's bar is as tall as its parent. */}
        <View style={styles.barBox}>
          <ProgressBar
            // Its two animations share one value: a fresh bar for each.
            key={unknown ? 'sweep' : 'bar'}
            progress={(step.percent ?? 0) / 100}
            indeterminate={unknown}
            color={t.primary}
            style={[styles.bar, { backgroundColor: t.wellStrong }]}
          />
        </View>
        {!!step.message && <Small>{step.message}</Small>}
      </View>
      {step.attempt !== undefined && (
        <View
          style={[
            styles.away,
            { backgroundColor: t.well, borderColor: t.outlineVariant },
          ]}
        >
          <Text style={[styles.awayText, { color: t.onSurfaceVariant }]}>
            <Text style={[styles.strong, { color: t.warning }]}>
              {tr('update.reconnecting')}
            </Text>{' '}
            {tr('update.headunit_installing')}
          </Text>
          <Small>{step.attempt}</Small>
        </View>
      )}
    </View>
  );
}

export function Updated({ version }: { version: string }) {
  return (
    <View>
      <DoneIcon />
      <Title>{tr('update.updated_to', { version })}</Title>
      <Small>{tr('update.reloading')}</Small>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 16 },
  title: { fontSize: 22, fontWeight: '700', lineHeight: 28.6 },
  small: { marginTop: 5, fontSize: 12, lineHeight: 18 },
  strong: { fontWeight: '600' },
  code: {
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 6,
    fontFamily: 'ui-monospace, monospace',
    fontSize: 12,
  },
  done: {
    width: 48,
    height: 48,
    marginBottom: 12,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notes: {
    maxHeight: 160,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  notesText: { fontSize: 13, lineHeight: 20 },
  auto: { marginVertical: -4 },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  autoTitle: { flex: 1, fontSize: 13, fontWeight: '600' },
  off: { opacity: 0.5 },
  report: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 },
  reportHow: { marginBottom: 10, fontSize: 13, lineHeight: 19.5 },
  reportLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reportLink: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 999,
  },
  reportLabel: { fontSize: 13, fontWeight: '600' },
  versions: { gap: 8 },
  version: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 },
  versionTop: { flexDirection: 'row', alignItems: 'center' },
  versionName: { fontSize: 14, fontWeight: '600' },
  pill: {
    marginStart: 8,
    paddingVertical: 1,
    paddingHorizontal: 8,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 15.4,
  },
  date: { marginStart: 'auto', fontSize: 12 },
  versionNotes: { marginTop: 6, fontSize: 12, lineHeight: 18 },
  message: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 18,
    paddingHorizontal: 4,
  },
  messageText: { fontSize: 13, textAlign: 'center' },
  step: { paddingBottom: 4 },
  phase: { marginBottom: 10, fontSize: 14 },
  barBox: { height: 8 },
  bar: { height: 8, borderRadius: 999 },
  away: {
    padding: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 14,
  },
  awayText: { fontSize: 13, lineHeight: 20 },
});
