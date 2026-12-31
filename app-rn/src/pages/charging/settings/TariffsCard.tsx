// Shared: the rates saved for places, with the editor under the list.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  deleteTariff,
  setDefaultTariff,
  type Tariff,
  type TariffReply,
} from '@api/endpoints/charging';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useNarrow } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { money } from '@lib/tripFormat';
import Pill from '@components/feedback/Pill';
import { askDanger } from '../chargingActions';
import { tariffName } from './tariffMatch';
import type { Charging } from '../useCharging';
import TariffEditor from './TariffEditor';
import {
  MapPinIcon,
  PenLineIcon,
  StarIcon,
  TrashIcon,
} from '@components/icons/lucide';

const saved = (r: TariffReply | null): r is TariffReply =>
  !!(r?.success || r?.tariffSaved);

/** Says what a change did to the charges already recorded. */
function tellResult(r: TariffReply, plain: string | null) {
  if (r.repriced)
    showToast(tr('charge.tariff_repriced', { count: r.repriced }), 'success');
  else if (plain) showToast(plain, 'success');
  const status = r.repricingStatus;
  if (!status || status === 'complete') return;
  if (status === 'failed')
    showToast(r.error || tr('charge.tariff_reprice_failed'), 'error');
  else
    showToast(
      tr(
        `charge.tariff_reprice_${
          status === 'pending' ? 'pending' : 'unconfirmed'
        }`,
      ),
      'warn',
    );
}

export default function TariffsCard({
  data,
  onChanged,
}: {
  data: Charging;
  /** Past charges may cost something else now. */
  onChanged: () => void;
}) {
  const t = usePageColors();
  const narrow = useNarrow();
  const fs = sizes.fs;
  const { tariffs: list, config, units, reloadTariffs } = data;
  const tariffs = list?.tariffs ?? [];
  /** The tariff being changed. */
  const [editing, setEditing] = useState<Tariff['id'] | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  /** None once it was deleted meanwhile. */
  const edited = tariffs.find(x => x.id === editing);

  const done = (r: TariffReply, plain: string | null) => {
    tellResult(r, plain);
    reloadTariffs();
    onChanged();
  };
  const close = () => {
    setEditing(null);
    setAdding(false);
  };
  const add = () => {
    setEditing(null);
    setAdding(true);
    // It is saved for where the car is now, not where it was when the page opened.
    reloadTariffs();
  };
  const toggleDefault = async (id: Tariff['id']) => {
    setBusy(true);
    const r = await setDefaultTariff(id === list?.defaultTariffId ? '' : id);
    setBusy(false);
    if (saved(r)) done(r, tr('charge.tariff_saved'));
    else showToast(tr('charge.tariff_err_save'), 'error');
  };
  const remove = (id: Tariff['id']) =>
    askDanger(
      tr('common.delete'),
      tr('charge.tariff_confirm_delete'),
      tr('common.delete'),
      async () => {
        const r = await deleteTariff(id);
        if (saved(r)) done(r, tr('charge.tariff_deleted'));
        else showToast(tr('charge.tariff_err_delete'), 'error');
        return saved(r);
      },
    );

  const muted = { color: t.onSurfaceVariant, fontSize: fs.label };
  const size = sizes.button.height > 48 ? 56 : 44;
  const button = (
    icon: LineArt,
    label: string,
    onPress: () => void,
    look: { color?: string; back?: string; selected?: boolean } = {},
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, selected: look.selected }}
      disabled={busy}
      onPress={onPress}
      style={[
        styles.button,
        {
          width: size,
          height: size,
          backgroundColor: look.back ?? t.well,
        },
      ]}
    >
      <LineIcon
        icon={icon}
        size={18}
        color={look.color ?? t.onSurfaceVariant}
      />
    </Pressable>
  );
  const row = (x: Tariff, i: number) => {
    const here = x.id === list?.matchedTariffId;
    const fallback = x.id === list?.defaultTariffId;
    const rates = (
      [
        [x.acRate, 'charge.tariff_ac_short'],
        [x.dcRate, 'charge.tariff_dc_short'],
      ] as const
    )
      .filter(([rate]) => rate > 0)
      .map(
        ([rate, key]) =>
          `${money(rate, x.currency || units.currency)} ${tr(key)}`,
      );
    return (
      <View
        key={x.id}
        style={[
          styles.row,
          narrow && styles.rowNarrow,
          i > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
          here && { backgroundColor: t.primarySoft },
          x.enabled === false && styles.off,
        ]}
      >
        <View style={narrow ? undefined : styles.flex}>
          <View style={styles.name}>
            <Text
              style={[styles.bold, { color: t.onSurface, fontSize: fs.body }]}
            >
              {tariffName(x)}
            </Text>
            {here && (
              <Pill
                text={tr('charge.tariff_pill_here')}
                back={t.primarySoft}
                ink={t.primary}
              />
            )}
            {fallback && (
              <Pill
                text={tr('charge.tariff_pill_default')}
                back={t.secondaryContainer}
                ink={t.onSecondaryContainer}
              />
            )}
          </View>
          <Text
            style={[styles.rates, { color: t.onSurface, fontSize: fs.label }]}
          >
            {rates.join(' · ') || tr('charge.tariff_no_rate')}
          </Text>
          <Text
            style={[
              styles.sub,
              { color: t.onSurfaceVariant, fontSize: fs.caption },
            ]}
          >
            {[
              `${Math.round(x.radiusM)} m`,
              (x.useCount ?? 0) > 0 &&
                tr('charge.tariff_used_count', { count: x.useCount! }),
              `${x.lat.toFixed(3)}, ${x.lng.toFixed(3)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <View style={styles.actions}>
          {button(
            StarIcon,
            tr('charge.tariff_set_default'),
            () => toggleDefault(x.id),
            fallback
              ? { color: t.primary, back: t.primarySoft, selected: true }
              : undefined,
          )}
          {button(PenLineIcon, tr('common.edit'), () => {
            setAdding(false);
            setEditing(x.id);
          })}
          {button(TrashIcon, tr('common.delete'), () => remove(x.id), {
            color: t.bad,
          })}
        </View>
      </View>
    );
  };

  const def = tariffs.find(x => x.id === list?.defaultTariffId);
  const fallbackNote =
    def && def.enabled !== false && def.acRate > 0
      ? tr('charge.tariff_fallback_default', { label: tariffName(def) })
      : tariffs.length > 0 && (config?.electricityRate ?? 0) > 0
      ? tr('charge.tariff_fallback_global', {
          rate: money(config!.electricityRate!, units.currency),
        })
      : '';
  const full = tariffs.length >= (list?.maxTariffs ?? 40);
  return (
    <WCard icon={MapPinIcon} title={tr('charge.tariffs_title')}>
      <Text style={[muted, styles.intro]}>{tr('charge.tariffs_desc')}</Text>
      {tariffs.map(row)}
      {list && !tariffs.length && (
        <>
          <Text style={muted}>{tr('charge.tariffs_empty')}</Text>
          <Text style={muted}>{tr('charge.tariffs_empty_hint')}</Text>
        </>
      )}
      {fallbackNote !== '' && (
        <Text style={[muted, styles.fallback]}>{fallbackNote}</Text>
      )}
      <View style={styles.add}>
        <WButton
          secondary
          label={tr(full ? 'charge.tariff_limit' : 'charge.tariff_add_here')}
          disabled={!list || full}
          onPress={add}
        />
      </View>
      {(adding || edited) && (
        <TariffEditor
          key={edited?.id ?? 'new'}
          tariff={edited}
          data={data}
          onCancel={close}
          onSaved={(reply, radius) => {
            close();
            if (!edited)
              showToast(tr('charge.tariff_auto_hint', { radius }), 'success');
            done(reply, edited ? tr('charge.tariff_saved') : null);
          }}
        />
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  intro: { marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  rowNarrow: { flexDirection: 'column', alignItems: 'stretch' },
  off: { opacity: 0.55 },
  name: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  bold: { fontWeight: '600' },
  rates: { marginTop: 4, fontVariant: ['tabular-nums'] },
  sub: { marginTop: 2 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  button: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  fallback: { marginTop: 12 },
  add: { marginTop: 16, alignItems: 'flex-start' },
});
