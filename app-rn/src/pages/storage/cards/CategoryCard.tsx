// Shared: one kind of clips: where they go, how much there is, the limit and the advice on it.
import { useCompact } from '@components/layout/layout';
import Unsaved from '@components/feedback/Unsaved';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { StorageType } from '@api/endpoints/externalStorage';
import type { LineArt } from '@components/icons/LineIcon';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import Slider from '@components/forms/Slider';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import {
  budgetMessage,
  fmtMb,
  formatSize,
  sizeUnit,
  trOr,
} from '@lib/storageFormat';
import { ChoiceRow } from '@components/rows/controlRows';
import {
  FIELDS,
  isDirty,
  maxFor,
  usbOffTitle,
  useStorage,
  type Section,
} from '../store/state';
import { storage } from '../store/storage';
import { Banner, fs, Bar, CheckRow } from './parts';
import { RouteIcon, ShieldIcon, VideoIcon } from '@components/icons/lucide';

const CARD: Record<
  Section,
  { icon: LineArt; title: string; locationDesc: string; limitName: string }
> = {
  surveillance: {
    icon: ShieldIcon,
    title: 'surveillance.storage_title',
    locationDesc: 'surveillance.storage_location_desc',
    limitName: 'recording.storage_limit',
  },
  recordings: {
    icon: VideoIcon,
    title: 'recording.storage_title',
    locationDesc: 'recording.storage_location_desc',
    limitName: 'recording.storage_limit',
  },
  trips: {
    icon: RouteIcon,
    title: 'trip.settings.trip_storage_title',
    locationDesc: 'trip.settings.storage_location_desc',
    limitName: 'trip.settings.storage_limit',
  },
};

const NO_LIMIT = () => tr('storage.no_limit');

export function CategoryCard({ section }: { section: Section }) {
  const s = useStorage();
  const t = usePageColors();
  const compact = useCompact();
  const [typeKey, limitKey] = FIELDS[section];
  const type = s.config[typeKey] as StorageType;
  const limit = s.config[limitKey] as number;
  const loaded = section === 'trips' ? s.loaded.trips : s.loaded.settings;
  const blocked = section === 'surveillance' ? usbOffTitle(s) : null;
  const max = maxFor(s, section, type);
  const info = CARD[section];
  const v = s.volumes;

  // Where the saved pick really lands: internal while the SD/USB is unmounted or full.
  let fallback: string | null = null;
  let path = '';
  let used = '--';
  let right = '--';
  let pct = 0;
  if (section === 'surveillance') {
    const configured = s.saved.surveillanceStorageType || 'INTERNAL';
    const active = s.survInfo.activeType || configured;
    if (loaded && configured !== 'INTERNAL' && active === 'INTERNAL') {
      const vol =
        configured === 'SD_CARD'
          ? tr('events.storage_sd_card')
          : tr('events.storage_usb');
      fallback = tr('surveillance.storage_fallback_warning', { volume: vol });
    }
    path = s.survInfo.path
      ? tr('surveillance.events_saved_to', {
          path: s.survInfo.path.replace('/storage/emulated/0/', ''),
        })
      : tr('surveillance.events_saved_to_default');
  } else if (section === 'recordings') {
    const configured = s.saved.recordingsStorageType;
    const active = s.recInfo.activeType || configured;
    if (
      loaded &&
      configured &&
      configured !== 'INTERNAL' &&
      active === 'INTERNAL'
    ) {
      const eff = s.recInfo.effectiveLimitMb;
      const cfg = s.saved.recordingsLimitMb || 0;
      fallback =
        eff > 0 && cfg > 0 && eff < cfg
          ? tr('recording.storage_fallback_enforcing', { mb: eff })
          : tr('recording.storage_fallback_internal');
    }
    path = s.recInfo.path
      ? tr('recording.saved_to', {
          path: s.recInfo.path.replace('/storage/emulated/0/', ''),
        })
      : tr('recording.storage_path_default');
  } else {
    const u = s.tripUsage;
    path = !u
      ? tr('trip.settings.storage_path_default')
      : u.path ||
        tr(
          s.saved.tripsStorageType === 'SD_CARD'
            ? 'trip.sd_path_default'
            : s.saved.tripsStorageType === 'USB'
            ? 'trip.usb_path_default'
            : 'trip.internal_path_default',
        );
  }

  if (section !== 'trips' && s.stats) {
    const st = s.stats;
    const bytes = section === 'surveillance' ? st.sentryBytes : st.recBytes;
    if (st.warming) {
      const { done, total } = st.warming;
      const p = total > 0 ? Math.round((done * 100) / total) : 0;
      used = trOr(
        `${
          section === 'surveillance' ? 'surveillance' : 'recording'
        }.storage_indexing`,
        { done, total, pct: p },
        `Indexing — ${done} / ${total} (${p}%)`,
      );
    } else
      used =
        section === 'surveillance'
          ? tr('surveillance.size_used', { size: st.sentryFormatted })
          : tr('recording.storage_used', { size: formatSize(bytes) });
    right =
      limit === 0
        ? NO_LIMIT()
        : tr(
            section === 'surveillance'
              ? 'surveillance.size_limit_mb'
              : 'recording.storage_limit_mb',
            { mb: limit },
          );
    pct = limit > 0 ? Math.round((bytes * 100) / (limit * 1024 * 1024)) : 0;
  } else if (section === 'surveillance' && !s.stats) {
    used = tr('surveillance.size_used_dash');
    right = tr('surveillance.size_limit_dash');
  } else if (section === 'trips' && s.tripUsage) {
    const u = s.tripUsage;
    const lim = ` / ${tr('storage.unit_mb', { n: limit })}`;
    if (limit === 0)
      used = `${formatSize(
        u.unit === 'KB' ? u.usedMb * 1024 : u.usedMb * 1024 * 1024,
      )} / ${NO_LIMIT()}`;
    else if (u.unit === 'KB') used = sizeUnit('KB', u.usedMb) + lim;
    else if (u.usedMb === 0 && u.count > 0)
      used = `< ${tr('storage.unit_mb', { n: 1 })}${lim}`;
    else used = sizeUnit('MB', u.usedMb) + lim;
    right = tr('trip.stored', { count: u.count });
    const p =
      limit > 0
        ? u.unit === 'KB'
          ? (u.usedMb / 1024 / limit) * 100
          : (u.usedMb / limit) * 100
        : 0;
    pct = Math.max(p, u.count > 0 ? 0.5 : 0);
  }

  const pendingType = type !== s.saved[typeKey] ? type : null;
  const budget = budgetMessage(s.budget, section, limit, pendingType);
  const options: { value: StorageType; label: string; disabled?: boolean }[] = [
    { value: 'INTERNAL', label: tr('trip.settings.storage_internal') },
    {
      value: 'SD_CARD',
      label: tr('trip.settings.storage_sd'),
      disabled: !v.sdCardAvailable || !!blocked,
    },
    {
      value: 'USB',
      label: tr('trip.settings.storage_usb'),
      disabled: !v.usbAvailable || !!blocked,
    },
  ];
  // Touch has no tooltips: say why SD/USB are greyed out while USB power is off.
  const unavailableHint = blocked;

  return (
    <WCard
      icon={info.icon}
      title={tr(info.title)}
      headerEnd={isDirty(s, section) ? <Unsaved /> : undefined}
    >
      <ChoiceRow
        mark={`${section}Type`}
        name={tr('trip.settings.storage_location')}
        desc={tr(info.locationDesc)}
        hint={unavailableHint}
        options={options}
        value={type}
        disabled={!loaded}
        onChange={x => storage.setType(section, x)}
      />
      {section === 'recordings' && fallback && <Banner text={fallback} />}
      <View style={styles.usage}>
        <Text
          style={[styles.name, { color: t.onSurface, fontSize: fs().body }]}
        >
          {tr(
            section === 'surveillance'
              ? 'surveillance.storage_usage'
              : 'trip.settings.storage_usage',
          )}
        </Text>
        <SettingDesc text={path} />
        {section === 'surveillance' && fallback && (
          <Text
            style={[
              styles.warnText,
              { color: t.warning, fontSize: fs().label },
            ]}
          >
            {fallback}
          </Text>
        )}
      </View>
      <Bar pct={pct} />
      <View style={styles.info}>
        <Text
          style={[
            styles.flex,
            { color: t.onSurfaceVariant, fontSize: fs().label },
          ]}
        >
          {used}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: fs().label }}>
          {right}
        </Text>
      </View>
      <SettingRow
        mark={`${section}Limit`}
        name={tr(info.limitName)}
        desc={[
          tr(
            section === 'trips'
              ? 'trip.settings.storage_limit_desc'
              : 'recording.storage_limit_desc',
          ),
        ]}
        last
        control={
          <View style={styles.limit}>
            <View style={compact && styles.flex}>
              <Slider
                value={Math.min(limit, max)}
                min={100}
                max={max}
                step={100}
                label={limit === 0 ? NO_LIMIT() : fmtMb(limit)}
                disabled={!loaded || limit === 0}
                onChange={x => storage.setLimit(section, x)}
                ends={[fmtMb(100), fmtMb(max)]}
              />
            </View>
            <CheckRow
              beside
              label={NO_LIMIT()}
              value={limit === 0}
              disabled={!loaded}
              onChange={on => storage.setNoLimit(section, on)}
            />
          </View>
        }
      />
      {budget && <Banner text={budget} />}
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  limit: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
  usage: { paddingTop: 16 },
  name: { fontWeight: '600' },
  warnText: { marginTop: 4 },
  info: { flexDirection: 'row', gap: 12 },
});
