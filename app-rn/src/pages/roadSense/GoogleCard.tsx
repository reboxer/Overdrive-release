// Shared: RoadSense → Map → Google Maps with the driver's own key.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import i18next from 'i18next';
import type {
  GoogleApi,
  GoogleFeature,
  GoogleProbe,
  GoogleSku,
  GoogleStatus,
  Pricing,
} from '@api/endpoints/navMap';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { sizes } from '@theme/sizes';
import ChoiceCards from '@components/forms/ChoiceCards';
import FormField from '@components/forms/FormField';
import InfoBox from '@components/feedback/InfoBox';
import InfoNote from '@components/feedback/InfoNote';
import SettingHint from '@components/rows/SettingHint';
import SettingRow from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useWebTokens } from '@theme/webTokens';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import { Buttons } from './parts';
import { say } from './roadSenseStore';
import {
  apiOf,
  APIS,
  badge,
  dayOver,
  paused,
  toastGoogle,
  toCents,
  useGoogle,
} from './useGoogle';
import { MapPinIcon } from '@components/icons/lucide';

const CONSOLE = 'https://console.cloud.google.com/';
const PAGES = {
  project: 'projectcreate',
  billing: 'billing',
  tiles: 'apis/library/tile.googleapis.com',
  routes: 'apis/library/routes.googleapis.com',
  places: 'apis/library/places.googleapis.com',
  geocode: 'apis/library/geocoding-backend.googleapis.com',
  credentials: 'apis/credentials',
  quotas: 'google/maps-apis/quotas',
  budgets: 'billing/budgets',
};
type Page = keyof typeof PAGES;
const open = (page: Page) => openUrl(CONSOLE + PAGES[page]);

const QUOTAS: GoogleSku[] = [
  'tiles',
  'routes',
  'autocomplete',
  'placeDetails',
  'textSearch',
  'geocode',
];
const USAGE: GoogleSku[] = [
  'tiles',
  'routes',
  'routesTraffic',
  'autocomplete',
  'placeDetails',
  'textSearch',
  'geocode',
];
const FEATURES: GoogleFeature[] = [
  'basemap',
  'traffic',
  'routing',
  'routeTraffic',
  'search',
];
/** placeDetails -> place_details */
const snake = (s: string) => s.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);
const skuName = (sku: GoogleSku) => say(`google_sku_${snake(sku)}`);

const num = (n: unknown) => (Number(n) || 0).toLocaleString(i18next.language);
const usd = (cents: number, digits: 0 | 2) =>
  (cents / 100).toLocaleString(i18next.language, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const clock = (ms?: number) =>
  Number(ms) > 0
    ? new Date(Number(ms)).toLocaleTimeString(i18next.language, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

function Small({ text, color }: { text: string; color?: string }) {
  const t = useWebTokens();
  const fs = sizes.fs.label;
  return (
    <Text
      style={[
        styles.small,
        {
          color: color ?? t.onSurfaceVariant,
          fontSize: fs,
          lineHeight: fs * 1.5,
        },
      ]}
    >
      {text}
    </Text>
  );
}

function Guide({
  open: shown,
  onToggle,
  paid,
}: {
  open: boolean;
  onToggle: () => void;
  paid: boolean;
}) {
  const t = useWebTokens();
  const link = (page: Page, label = say('google_open')) => (
    <WButton key={page} secondary label={label} onPress={() => open(page)} />
  );
  const steps: [string, React.ReactNode?][] = [
    ['google_step1', link('project')],
    ['google_step2', link('billing')],
    ['google_step3', APIS.map(a => link(a, say(`google_api_${a}_name`)))],
    ['google_step4', link('credentials')],
    ['google_step5', link('quotas')],
    [paid ? 'google_step6_paid' : 'google_step6', link('budgets')],
    ['google_step7'],
  ];
  return (
    <View style={[styles.guide, { backgroundColor: t.cssWell }]}>
      <View style={styles.guideHead}>
        <Text
          style={[
            styles.guideTitle,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {say('google_guide_title')}
        </Text>
        <WButton
          secondary
          label={say(shown ? 'google_guide_hide' : 'google_guide_show')}
          onPress={onToggle}
        />
      </View>
      {shown &&
        steps.map(([key, links], i) => (
          <View key={key} style={styles.step}>
            <Small text={`${i + 1}. ${say(key)}`} />
            {i === 0 && (
              <Small text={say('google_step1_warn')} color={t.warning} />
            )}
            {links && <View style={styles.links}>{links}</View>}
          </View>
        ))}
    </View>
  );
}

function SpendRows({
  status: s,
  busy,
  set,
}: {
  status: GoogleStatus | null;
  busy: boolean;
  set: ReturnType<typeof useGoogle>['set'];
}) {
  // Paid was picked, but it needs a limit first.
  const [asking, setAsking] = useState(false);
  const paid = s?.spendMode === 'paid';
  const showPaid = paid || asking;
  const cents = Number(s?.monthlyBudgetCents) || 0;
  const [text, setText] = useState<string | null>(null);
  const saved = cents > 0 ? (cents / 100).toFixed(2) : '';
  const pick = async (mode: 'free' | 'paid') => {
    if (mode === 'free') {
      setAsking(false);
      if (paid) set({ spendMode: 'free' });
      return;
    }
    const limit = toCents(text ?? saved);
    if (limit === null) setAsking(true);
    else if (await set({ spendMode: 'paid', monthlyBudgetCents: limit }))
      setText(null);
  };
  const saveLimit = async (typed: string) => {
    const limit = toCents(typed);
    if (limit === null) return toastGoogle('budget_required');
    const ok = await set({
      monthlyBudgetCents: limit,
      ...(showPaid ? { spendMode: 'paid' } : {}),
    });
    if (ok) setAsking(false);
    setText(null);
  };
  return (
    <>
      <SettingRow
        stack
        name={say('google_spend_title')}
        desc={say('google_spend_desc')}
        control={
          <ChoiceCards
            options={[
              {
                value: 'free' as const,
                label: say('google_spend_free'),
                desc: say('google_spend_free_desc'),
              },
              {
                value: 'paid' as const,
                label: say('google_spend_paid_title'),
                desc: say('google_spend_paid_desc'),
              },
            ]}
            value={showPaid ? 'paid' : 'free'}
            disabled={busy}
            onChange={pick}
          />
        }
      />
      {showPaid && (
        <SettingRow
          name={say('google_budget_title')}
          desc={[
            paid
              ? say('google_spend_estimate_amounts', {
                  spent: usd(Number(s?.estimatedSpendCents) || 0, 2),
                  limit: usd(cents, cents % 100 ? 2 : 0),
                })
              : say('google_budget_desc'),
            say('google_spend_note'),
          ]}
          control={
            <TextInputField
              width={120}
              autoFocus={asking}
              keyboardType="numeric"
              label={say('google_spend_budget_aria')}
              placeholder="10.00"
              value={saved}
              disabled={busy}
              onChangeText={setText}
              onCommit={saveLimit}
            />
          }
        />
      )}
    </>
  );
}

function ApiRows({ probe }: { probe: GoogleProbe }) {
  const t = useWebTokens();
  const line = (api: GoogleApi) => {
    const state = probe.apiState?.[api] ?? 'unknown';
    const reason = probe.apiReason?.[api];
    if (state === 'ok')
      return reason === 'unverified'
        ? ['unverified', t.onSurface]
        : ['ok', t.online];
    if (state === 'disabled') return ['disabled', t.bad];
    if (state === 'denied')
      return [reason === 'billing' ? 'billing' : 'denied', t.bad];
    return ['unknown', t.onSurface];
  };
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.apis, { backgroundColor: t.cssWell }]}
    >
      {APIS.map(api => {
        const [text, color] = line(api);
        return (
          <View key={api} style={styles.api}>
            <Text
              style={[
                styles.apiName,
                { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
              ]}
            >
              {say(
                api === 'places' ? 'google_api_places' : `google_sku_${api}`,
              )}
            </Text>
            <Text style={{ color, fontSize: sizes.fs.label }}>
              {say(`google_state_${text}`)}
            </Text>
            {text === 'disabled' && (
              <WButton
                secondary
                label={say('google_open')}
                onPress={() => open(api)}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

function Usage({ status: s }: { status: GoogleStatus }) {
  const time = clock(s.resetAtMs);
  const u = s.usage;
  const paid = s.spendMode === 'paid';
  const recommended = (paid && s.recommendedPaid) || s.recommended || {};
  const over = dayOver(s);
  return (
    <SettingRow
      last
      name={say('google_usage_title')}
      desc={[
        time ? say('google_usage_reset', { time }) : null,
        u ? null : say('google_usage_none'),
      ]}
    >
      {u && (
        <InfoBox
          rows={USAGE.map(sku => {
            const cap = Number(s.caps?.[sku]) || 0;
            const text = say(
              paid ? 'google_usage_row_paid' : 'google_usage_row',
              {
                day: num(over ? 0 : u.day?.[sku]),
                dayMax: num(u.allowance?.[sku] ?? recommended[sku]),
                month: num(u.month?.[sku]),
                monthMax: num(Math.floor(cap * 0.95)),
                free: num(cap),
              },
            );
            return {
              label: skuName(sku),
              value: paused(s, apiOf(sku))
                ? `${text} · ${say('google_usage_paused')}`
                : text,
            };
          })}
        />
      )}
    </SettingRow>
  );
}

export default function GoogleCard() {
  const google = useGoogle();
  const { status: s, probe, busy } = google;
  const [guide, setGuide] = useState<boolean | null>(null);
  const [terms, setTerms] = useState(false);
  const [key, setKey] = useState('');
  const hasKey = !!s?.hasKey;
  const paid = s?.spendMode === 'paid';
  const pricing: Pricing = s?.pricing === 'india' ? 'india' : 'global';
  const time = clock(s?.resetAtMs);
  const recommended = (paid && s?.recommendedPaid) || s?.recommended || {};
  // One Google quota covers both kinds of route request, so the smaller one counts.
  const routeColours =
    s?.features?.routeTraffic !== false && recommended.routesTraffic != null;
  const state = badge(s);
  const save = async () => {
    if (await google.save(key.trim(), terms, pricing)) setKey('');
  };
  const clear = async () => {
    if (await google.clear()) setKey('');
  };
  return (
    <WCard
      icon={MapPinIcon}
      title={say('google_title')}
      headerEnd={
        <StatusBadge
          state={
            state === 'active'
              ? 'active'
              : state === 'attention'
              ? 'errored'
              : 'inactive'
          }
          text={
            state === 'off' ? tr('status.off') : say(`google_status_${state}`)
          }
        />
      }
    >
      <SettingHint text={say('google_intro')} />
      <Guide
        open={guide ?? !hasKey}
        onToggle={() => setGuide(!(guide ?? !hasKey))}
        paid={paid}
      />
      {!paid && (
        <SettingRow
          name={say('google_free_title')}
          desc={[
            say('google_free_limits'),
            time
              ? say('google_free_pause_at', { time })
              : say('google_free_pause'),
          ]}
        />
      )}
      <SelectRow
        name={say('google_pricing')}
        desc={[
          say('google_pricing_desc'),
          s?.suggestedPricing === 'india' &&
            pricing !== 'india' &&
            say('google_pricing_hint_india'),
        ]}
        options={[
          { value: 'global', label: say('google_pricing_global') },
          { value: 'india', label: say('google_pricing_india') },
        ]}
        value={pricing}
        disabled={busy}
        onChange={v => google.set({ pricing: v })}
      />
      <SpendRows status={s} busy={busy} set={google.set} />
      <SettingRow
        name={say('google_quotas_title')}
        desc={say(paid ? 'google_quotas_desc_paid' : 'google_quotas_desc')}
      >
        <InfoBox
          rows={QUOTAS.map(sku => {
            const n = Number(
              recommended[
                sku === 'routes' && routeColours ? 'routesTraffic' : sku
              ],
            );
            return {
              label: skuName(sku),
              value: n > 0 ? say('google_per_day', { n: num(n) }) : '--',
            };
          })}
        />
        {routeColours && <Small text={say('google_quotas_routes_note')} />}
        {paid && Number(recommended.tiles) > 15000 && (
          <Small text={say('google_quotas_tiles_note')} />
        )}
      </SettingRow>
      {!s?.termsAccepted && (
        <>
          <InfoNote warning text={say('google_terms_body')} />
          <SwitchRow
            name={say('google_terms_accept')}
            desc={say('google_terms_accept_desc')}
            value={terms}
            onChange={setTerms}
          />
        </>
      )}
      <FormField
        secret
        label={say('google_key')}
        hint={say('google_key_desc')}
        value={key}
        onChangeText={setKey}
        maxLength={64}
        placeholder={say(hasKey ? 'google_key_set_ph' : 'google_key_ph')}
      />
      <Buttons>
        <WButton
          secondary
          label={say('google_clear')}
          disabled={busy}
          onPress={clear}
        />
        <WButton
          secondary
          label={say('google_test')}
          disabled={busy}
          onPress={google.test}
        />
        <WButton label={say('google_save')} disabled={busy} onPress={save} />
      </Buttons>
      {probe?.apiState && <ApiRows probe={probe} />}
      {hasKey &&
        FEATURES.map(f => (
          <SwitchRow
            key={f}
            name={say(`google_feature_${snake(f)}`)}
            desc={say(`google_feature_${snake(f)}_desc`)}
            value={s?.features?.[f] !== false}
            disabled={busy}
            onChange={on => google.set({ [f]: on })}
          />
        ))}
      {s && hasKey && <Usage status={s} />}
    </WCard>
  );
}

const styles = StyleSheet.create({
  small: { marginTop: 4 },
  guide: { padding: 16, borderRadius: 14, marginTop: 4 },
  guideHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  guideTitle: { fontWeight: '600', flexShrink: 1 },
  step: { marginTop: 8 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  apis: { marginTop: 16, padding: 16, borderRadius: 12, gap: 8 },
  api: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  apiName: { flex: 1 },
});
