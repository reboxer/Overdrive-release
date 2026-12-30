// Shared: the Service mode page (service-mode.html, service-mode.js): hide chosen third-party apps and pause
// OverDrive features for a dealer visit, until a chosen date or until ended by hand. The car's Settings pane
// shows the same page, as the classic one does.
import FooterBar, { FOOTER_ROOM } from '@components/layout/FooterBar';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  serviceModeApi,
  type ServiceFeature,
  type ServiceModeApp,
  type ServiceModeStatus,
} from '@api/endpoints/serviceMode';
import { useOnMount } from '@hooks/useOnMount';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import DateField from '@components/forms/DateField';
import InfoNote from '@components/feedback/InfoNote';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import LongPage from '@components/layout/LongPage';
import { useCompact } from '@components/layout/layout';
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
import { dayAndTime } from '@i18n/dateText';
import { useFold } from '@components/cards/fold';

const FEATURES: ServiceFeature[] = [
  'automations',
  'keymap',
  'proximity',
  'roadsense',
  'widgets',
  'seat_positions',
];

const t_ = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`service_mode.${key}`, vars);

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
    return dayAndTime(ms, timeZone || undefined);
  } catch {
    // A time zone this device doesn't know.
    return dayAndTime(ms);
  }
}

export default function ServiceModeScreen() {
  const compact = useCompact();
  const appsTitle = t_('apps_title');
  const appsFold = useFold(appsTitle);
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
    setAppsNote(t_('loading_apps'));
    try {
      const data = await serviceModeApi.apps();
      const list = Array.isArray(data.apps) ? data.apps : [];
      // A selection that is no longer listed can't be started.
      const listed = new Set(list.map(a => a?.package));
      setSelected(prev => new Set([...prev].filter(p => listed.has(p))));
      setApps(list);
      setAppsNote(null);
    } catch (e) {
      const text = message(e, t_('apps_failed'));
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
        if (!status) showToast(message(e, t_('start_failed')), 'error');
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
      showToast(t_('choose_end_date'), 'error');
      return;
    }
    run(
      () =>
        serviceModeApi.start(
          date,
          [...selected],
          FEATURES.filter(f => paused.has(f)),
        ),
      t_('starting'),
      t_('started'),
      t_('start_failed'),
    );
  };
  const end = () =>
    run(
      () => serviceModeApi.end(),
      t_('status_restoring'),
      t_('ended'),
      t_('end_failed'),
    );

  const active = !!status?.active;
  const restoring = !!status?.restoring;
  const packages = status?.hiddenPackages ?? [];
  const features = status?.disabledFeatures ?? [];
  const setupVisible = status != null && !active && !restoring;

  const heroTitle =
    status == null
      ? t_('checking')
      : active
      ? t_('status_active')
      : restoring
      ? t_('status_restoring')
      : t_('status_inactive');
  const heroSub =
    status == null
      ? t_('reading')
      : active
      ? t_('status_until', {
          date: formatDateTime(status.endsAtEpochMs, status.timeZoneId),
        })
      : restoring
      ? t_('status_restoring_desc')
      : t_('hero_desc');
  const featureNames = features.length
    ? features.map(f => trOr(`service_mode.feature_${f}`, null, f)).join(', ')
    : tr('common.none');

  const appRows = (setupVisible && !appsNote && apps ? apps : [])
    .filter(a => a?.package)
    .map(a => ({
      key: a.package,
      draw: () => (
        <SwitchRow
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
      ),
    }));

  const rescue =
    'sh ' +
    (status?.rescueScriptPath ||
      '/data/local/tmp/overdrive-service-mode-rescue.sh');

  return (
    <View style={styles.flex}>
      <LongPage
        paddingBottom={setupVisible ? FOOTER_ROOM : undefined}
        gap={compact ? 16 : 20}
        paddingTop={compact ? 12 : 16}
        header={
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
                  ? tr('status.on')
                  : restoring
                  ? t_('badge_restoring')
                  : tr('status.off'),
              },
              state: String(packages.length),
            }}
            title={heroTitle}
            summary={heroSub}
            icon={WrenchIcon}
            stateLabel={t_('stat_apps')}
            todayLabel={t_('stat_features')}
            today={featureNames}
            showStats={active}
          />
        }
        before={
          <>
            {(active || restoring) && (
              <WCard icon={ClipboardListIcon} title={t_('visit_title')}>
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
                      text={t_('manual_recovery', { command: rescue })}
                    />
                  </View>
                )}
                {active && (
                  <SettingRow
                    name={t_('end_title')}
                    desc={[t_('end_desc')]}
                    last
                    control={
                      <WButton
                        label={t_('end_restore')}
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
                <WCard icon={CalendarIcon} title={t_('schedule_title')}>
                  <SettingRow
                    name={t_('end_date')}
                    desc={[t_('schedule_desc')]}
                    last
                    control={
                      <DateField
                        value={date}
                        min={status?.serverLocalDate}
                        label={t_('end_date')}
                        onChange={setDate}
                      />
                    }
                  />
                </WCard>

                <WCard
                  part="top"
                  fold={appsFold}
                  icon={LayoutGridIcon}
                  title={appsTitle}
                >
                  <SettingDesc text={t_('apps_desc')} />
                  {appsNote != null ? (
                    <SettingRow desc={[appsNote]} />
                  ) : (
                    apps?.length === 0 && <SettingRow desc={[t_('no_apps')]} />
                  )}
                </WCard>
              </>
            )}
          </>
        }
        rows={appsFold.open ? appRows : []}
        inCard={setupVisible}
      >
        {setupVisible && (
          <>
            {appsFold.open && (
              <WCard part="bottom">
                <SettingRow
                  desc={[t_('apps_only')]}
                  last
                  control={
                    <WButton
                      secondary
                      label={tr('common.refresh')}
                      disabled={busy}
                      onPress={() => {
                        loadApps().catch(() => undefined);
                      }}
                    />
                  }
                />
              </WCard>
            )}

            <WCard icon={CirclePauseIcon} title={t_('features_title')}>
              <SettingRow desc={[t_('features_desc')]} />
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

            <InfoNote warning text={t_('warning')} />
          </>
        )}
      </LongPage>
      {setupVisible && (
        <FooterBar label={t_('start')} disabled={busy} onPress={start} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mt12: { marginTop: 12 },
});
