// Shared: the Service mode page (service-mode.html, service-mode.js): hide chosen third-party apps and pause
// OverDrive features for a dealer visit, until a chosen date or until ended by hand. The car's Settings pane
// shows the same page, as the classic one does.
import FooterBar, { FOOTER_ROOM } from '@components/layout/FooterBar';
import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  FEATURES,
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
  LayoutGridIcon,
  WrenchIcon,
} from '@components/icons/lucide';
import { dayAndTime } from '@i18n/dateText';
import { useFold } from '@components/cards/fold';
import { confirm } from '@components/dialog/dialog';
import HideCard from './HideCard';
import { loadPreset, useHide } from './hideStore';
import { message, say } from './texts';
import VisitCard from './VisitCard';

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
  const hide = useHide();
  const appsTitle = say('apps_title');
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

  /** `before`: the last visit's. */
  const loadApps = async (before: string[] = []) => {
    setAppsNote(say('loading_apps'));
    try {
      const data = await serviceModeApi.apps();
      const list = Array.isArray(data.apps) ? data.apps : [];
      // A selection that is no longer listed can't be started.
      const listed = new Set(list.map(a => a?.package));
      setSelected(
        prev => new Set([...prev, ...before].filter(p => listed.has(p))),
      );
      setApps(list);
      setAppsNote(null);
    } catch (e) {
      const text = message(e, say('apps_failed'));
      setApps(null);
      setAppsNote(text);
      showToast(text, 'error');
    }
  };

  useOnMount(() => {
    loadPreset().then(({ disabledFeatures = [], hiddenPackages }) => {
      setPaused(new Set(FEATURES.filter(f => disabledFeatures.includes(f))));
      loadApps(hiddenPackages);
    });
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
        if (!status) showToast(message(e, say('start_failed')), 'error');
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

  const start = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      showToast(say('choose_end_date'), 'error');
      return;
    }
    // This page goes too when it is open in the car.
    if (
      hide.on &&
      !(await confirm({
        title: say('hide_confirm_title'),
        message: say('hide_confirm_body'),
        confirmLabel: say('hide_confirm_start'),
        cancelLabel: tr('common.cancel'),
      }))
    )
      return;
    run(
      () =>
        serviceModeApi.start({
          endDate: date,
          hiddenPackages: [...selected],
          disabledFeatures: FEATURES.filter(f => paused.has(f)),
          hidden: hide.on,
          keep: hide.keep,
        }),
      say('starting'),
      say('started'),
      say('start_failed'),
    );
  };
  const end = () =>
    run(
      () => serviceModeApi.end(),
      say('status_restoring'),
      say('ended'),
      say('end_failed'),
    );

  const active = !!status?.active;
  const restoring = !!status?.restoring;
  const packages = status?.hiddenPackages ?? [];
  const features = status?.disabledFeatures ?? [];
  const setupVisible = status != null && !active && !restoring;

  const heroTitle =
    status == null
      ? say('checking')
      : active
      ? say(status.hidden ? 'hide_status_active' : 'status_active')
      : restoring
      ? say('status_restoring')
      : say('status_inactive');
  const heroSub =
    status == null
      ? say('reading')
      : active
      ? say('status_until', {
          date: formatDateTime(status.endsAtEpochMs, status.timeZoneId),
        })
      : restoring
      ? say('status_restoring_desc')
      : say('hero_desc');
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
                  ? say('badge_restoring')
                  : tr('status.off'),
              },
              state: String(packages.length),
            }}
            title={heroTitle}
            summary={heroSub}
            icon={WrenchIcon}
            stateLabel={say('stat_apps')}
            todayLabel={say('stat_features')}
            today={featureNames}
            showStats={active}
          />
        }
        before={
          <>
            {(active || restoring) && status && (
              <VisitCard status={status} busy={busy} onEnd={end} />
            )}

            {setupVisible && (
              <>
                <HideCard />
                <WCard icon={CalendarIcon} title={say('schedule_title')}>
                  <SettingRow
                    name={say('end_date')}
                    desc={[say('schedule_desc')]}
                    last
                    control={
                      <DateField
                        value={date}
                        min={status?.serverLocalDate}
                        label={say('end_date')}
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
                  <SettingDesc text={say('apps_desc')} />
                  {appsNote != null ? (
                    <SettingRow desc={[appsNote]} />
                  ) : (
                    apps?.length === 0 && <SettingRow desc={[say('no_apps')]} />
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
                  desc={[say('apps_only')]}
                  last
                  control={
                    <WButton
                      secondary
                      label={tr('common.refresh')}
                      disabled={busy}
                      onPress={() => {
                        loadApps();
                      }}
                    />
                  }
                />
              </WCard>
            )}

            <WCard icon={CirclePauseIcon} title={say('features_title')}>
              <SettingRow
                desc={[
                  say('features_desc'),
                  ...(hide.on ? [say('hide_features_note')] : []),
                ]}
              />
              {FEATURES.map((f, i) => (
                <SwitchRow
                  key={f}
                  name={tr(`service_mode.${f}`)}
                  desc={[tr(`service_mode.${f}_desc`)]}
                  last={i === FEATURES.length - 1}
                  // Hidden, everything is paused but a dashcam that is kept.
                  value={
                    hide.on
                      ? f !== 'dashcam' || !hide.keep.dashcam
                      : paused.has(f)
                  }
                  disabled={hide.on}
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

            <InfoNote warning text={say('warning')} />
          </>
        )}
      </LongPage>
      {setupVisible && (
        <FooterBar label={say('start')} disabled={busy} onPress={start} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
