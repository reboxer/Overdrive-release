// Shared: the Service mode page (service-mode.html, service-mode.js): hide chosen third-party apps and pause
// OverDrive features for a dealer visit, until a chosen date or until ended by hand. The car's Settings pane
// shows the same page, as the classic one does.
import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  serviceModeApi,
  type ServiceFeature,
  type ServiceModeApp,
  type ServiceModeStatus,
} from '@api/endpoints/serviceMode';
import { useOnMount } from '@hooks/useOnMount';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import i18next from '@i18n';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import DateField from '@components/forms/DateField';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import RecHero from '@features/dashcam/RecHero';
import { trOr } from '@lib/storageFormat';
import { SwitchRow } from '@components/rows/controlRows';
import {
  CalendarIcon,
  CirclePauseIcon,
  ClipboardListIcon,
  LayoutGridIcon,
  WrenchIcon,
} from '@components/icons/lucide';

const FEATURES: ServiceFeature[] = [
  'automations',
  'keymap',
  'proximity',
  'roadsense',
  'widgets',
  'seat_positions',
];

const t_ = (key: string, fallback: string, vars?: Record<string, unknown>) =>
  trOr(`service_mode.${key}`, vars ?? null, fallback);

const message = (e: unknown, fallback: string) =>
  (e instanceof Error && e.message) || fallback;

function addOneDay(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function formatDateTime(ms?: number, timeZone?: string): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString(i18next.language || undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: timeZone || undefined,
    });
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export default function ServiceModeScreen({
  header,
}: {
  header?: React.ReactNode;
}) {
  const t = useWebTokens();
  const compact = useCompact();
  const [status, setStatus] = useState<ServiceModeStatus | null>(null);
  const [apps, setApps] = useState<ServiceModeApp[] | null>(null);
  const [appsNote, setAppsNote] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [paused, setPaused] = useState<Set<ServiceFeature>>(new Set());
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const dateInit = useRef(false);

  const loadStatus = async () => {
    const s = await serviceModeApi.status();
    const today = s.serverLocalDate;
    if (today) {
      setDate(prev => {
        if (!dateInit.current || !prev || prev < today) {
          dateInit.current = true;
          return addOneDay(today);
        }
        return prev;
      });
    }
    setStatus(s);
  };

  const loadApps = async () => {
    setAppsNote(t_('loading_apps', 'Loading installed apps…'));
    try {
      const data = await serviceModeApi.apps();
      const list = Array.isArray(data.apps) ? data.apps : [];
      // A selection that is no longer listed can't be started.
      const listed = new Set(list.map(a => a?.package));
      setSelected(prev => new Set([...prev].filter(p => listed.has(p))));
      setApps(list);
      setAppsNote(null);
    } catch (e) {
      const text = message(
        e,
        t_('apps_failed', 'Could not load installed apps.'),
      );
      setApps(null);
      setAppsNote(text);
      showToast(text, 'error');
    }
  };

  useOnMount(() => {
    loadApps();
  });
  // Again and again only while it is on or being undone.
  useRead(
    ['serviceMode'],
    async () => {
      // A change under way reads it itself.
      if (busyRef.current) return;
      try {
        await loadStatus();
      } catch (e) {
        if (!status)
          showToast(
            message(e, t_('start_failed', 'Could not start Service Mode.')),
            'error',
          );
        throw e;
      }
    },
    { every: status?.active || status?.restoring ? 15000 : false },
  );

  const run = async (
    work: () => Promise<unknown>,
    pending: string,
    done: string,
    failed: string,
  ) => {
    busyRef.current = true;
    setBusy(true);
    showToast(pending, 'info');
    try {
      await work();
      showToast(done, 'success');
      await loadStatus();
    } catch (e) {
      showToast(message(e, failed), 'error');
      await loadStatus().catch(() => undefined);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const start = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      showToast(t_('choose_end_date', 'Choose a valid end date.'), 'error');
      return;
    }
    run(
      () =>
        serviceModeApi.start(
          date,
          [...selected],
          FEATURES.filter(f => paused.has(f)),
        ),
      t_('starting', 'Starting Service Mode…'),
      t_('started', 'Service Mode started.'),
      t_('start_failed', 'Could not start Service Mode.'),
    );
  };
  const end = () =>
    run(
      () => serviceModeApi.end(),
      t_('status_restoring', 'Restoring apps and features…'),
      t_('ended', 'Service Mode ended. Apps and features have been restored.'),
      t_('end_failed', 'Could not restore everything yet.'),
    );

  const active = !!status?.active;
  const restoring = !!status?.restoring;
  const packages = status?.hiddenPackages ?? [];
  const features = status?.disabledFeatures ?? [];
  const setupVisible = status != null && !active && !restoring;

  const heroTitle =
    status == null
      ? t_('checking', 'Checking Service Mode…')
      : active
      ? t_('status_active', 'Service Mode is active')
      : restoring
      ? t_('status_restoring', 'Restoring apps and features…')
      : t_('status_inactive', 'Service Mode is off');
  const heroSub =
    status == null
      ? t_('reading', 'Reading the current device state.')
      : active
      ? t_('status_until', 'Automatic restoration: {date}', {
          date: formatDateTime(status.endsAtEpochMs, status.timeZoneId),
        })
      : restoring
      ? t_(
          'status_restoring_desc',
          'The daemon is retrying any item that has not yet been restored.',
        )
      : t_(
          'hero_desc',
          'Temporarily hide selected third-party apps during a dealer visit. OverDrive remains available.',
        );
  const featureNames = features.length
    ? features.map(f => trOr(`service_mode.feature_${f}`, null, f)).join(', ')
    : trOr('common.none', null, 'None');

  const rescue =
    'sh ' +
    (status?.rescueScriptPath ||
      '/data/local/tmp/overdrive-service-mode-rescue.sh');

  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {header}
        <RecHero
          hero={{
            off: !(active || restoring),
            badge: {
              state: active
                ? 'active'
                : restoring && status?.lastError
                ? 'errored'
                : 'inactive',
              text: active
                ? trOr('status.on', null, 'ON')
                : restoring
                ? t_('badge_restoring', 'Restoring')
                : trOr('status.off', null, 'OFF'),
            },
            state: String(packages.length),
          }}
          title={heroTitle}
          summary={heroSub}
          icon={WrenchIcon}
          stateLabel={t_('stat_apps', 'Hidden apps')}
          todayLabel={t_('stat_features', 'Paused features')}
          today={featureNames}
          showStats={active}
        />
        <View
          style={[
            { paddingHorizontal: sizes.pagePadH },
            compact ? styles.bodyCompact : styles.bodyWide,
          ]}
        >
          {(active || restoring) && (
            <WCard
              icon={ClipboardListIcon}
              title={t_('visit_title', 'This visit')}
            >
              {packages.map((p, i) => (
                <SettingRow
                  key={p}
                  name={p}
                  last={i === packages.length - 1 && !active}
                />
              ))}
              {!!status?.lastError && (
                <View style={styles.mt12}>
                  <InfoNote warning text={status.lastError} />
                </View>
              )}
              {!!status?.enabled && packages.length > 0 && (
                <View style={styles.mt12}>
                  <InfoNote
                    text={t_(
                      'manual_recovery',
                      'If OverDrive is uninstalled before restoration, use a trusted ADB shell to run {command}. Do not execute the editable Downloads copy.',
                      { command: rescue },
                    )}
                  />
                </View>
              )}
              {active && (
                <SettingRow
                  name={t_('end_title', 'End Service Mode')}
                  desc={[
                    t_(
                      'end_desc',
                      'Shows the hidden apps again and resumes paused features.',
                    ),
                  ]}
                  last
                  control={
                    <WButton
                      label={t_('end_restore', 'End now and restore')}
                      disabled={busy}
                      onPress={end}
                    />
                  }
                />
              )}
            </WCard>
          )}

          {setupVisible && (
            <>
              <WCard
                icon={CalendarIcon}
                title={t_('schedule_title', 'Schedule automatic restoration')}
              >
                <SettingRow
                  name={t_('end_date', 'End date')}
                  desc={[
                    t_(
                      'schedule_desc',
                      "Service Mode starts immediately. The selected apps and features are restored at 23:59:59 on the chosen date in the head unit's local time zone, or sooner when you end it manually.",
                    ),
                  ]}
                  last
                  control={
                    <DateField
                      value={date}
                      min={status?.serverLocalDate}
                      label={t_('end_date', 'End date')}
                      onChange={setDate}
                    />
                  }
                />
              </WCard>

              <WCard
                icon={LayoutGridIcon}
                title={t_('apps_title', 'Third-party apps')}
              >
                <SettingRow
                  desc={[
                    t_(
                      'apps_desc',
                      'Choose installed user apps to hide temporarily. Android and BYD system apps, home launchers, enabled keyboards and OverDrive are excluded.',
                    ),
                  ]}
                />
                {appsNote != null ? (
                  <SettingRow desc={[appsNote]} />
                ) : apps != null && apps.length === 0 ? (
                  <SettingRow
                    desc={[
                      t_(
                        'no_apps',
                        'No eligible user-installed launchable apps were found.',
                      ),
                    ]}
                  />
                ) : (
                  (apps ?? [])
                    .filter(a => a && a.package)
                    .map(a => (
                      <SwitchRow
                        key={a.package}
                        name={a.label || a.package}
                        desc={[a.package]}
                        value={selected.has(a.package)}
                        onChange={on =>
                          setSelected(prev => {
                            const next = new Set(prev);
                            if (on) next.add(a.package);
                            else next.delete(a.package);
                            return next;
                          })
                        }
                      />
                    ))
                )}
                <SettingRow
                  desc={[
                    t_(
                      'apps_only',
                      'Only eligible launchable apps are listed.',
                    ),
                  ]}
                  last
                  control={
                    <WButton
                      secondary
                      label={trOr('common.refresh', null, 'Refresh')}
                      disabled={busy}
                      onPress={() => {
                        loadApps().catch(() => undefined);
                      }}
                    />
                  }
                />
              </WCard>

              <WCard
                icon={CirclePauseIcon}
                title={t_('features_title', 'Pause OverDrive features')}
              >
                <SettingRow
                  desc={[
                    t_(
                      'features_desc',
                      'These runtime gates do not delete or modify your saved rules, bindings or configuration.',
                    ),
                  ]}
                />
                {FEATURES.map((f, i) => (
                  <SwitchRow
                    key={f}
                    name={tr(`service_mode.${f}`)}
                    desc={[tr(`service_mode.${f}_desc`)]}
                    last={i === FEATURES.length - 1}
                    value={paused.has(f)}
                    onChange={on =>
                      setPaused(prev => {
                        const next = new Set(prev);
                        if (on) next.add(f);
                        else next.delete(f);
                        return next;
                      })
                    }
                  />
                ))}
              </WCard>

              <InfoNote
                warning
                text={t_(
                  'warning',
                  'Only select apps you are comfortable disabling temporarily. Do not select apps required for vehicle controls or diagnostics.',
                )}
              />
            </>
          )}
        </View>
      </ScrollView>
      {setupVisible && (
        <View
          style={[
            styles.footer,
            { backgroundColor: t.card, borderTopColor: t.hairline },
          ]}
        >
          <WButton
            label={t_('start', 'Start Service Mode')}
            disabled={busy}
            onPress={start}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  bodyCompact: { paddingTop: 12, gap: 16 },
  bodyWide: { paddingTop: 16, gap: 20 },
  mt12: { marginTop: 12 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
});
