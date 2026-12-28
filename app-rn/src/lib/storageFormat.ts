// Shared: the Storage page's text helpers: sizes in the app language (storage.js formatSize / _fmtMb),
// relative times, and the combined-limit advisory (storage-budget.js), rendered and never enforced.
import i18next from 'i18next';
import type { BudgetVolume } from '@api/endpoints/externalStorage';
import { tr } from '@i18n/useT';

/** t() with a fallback when the key is missing (t returns the key itself then). */
export function trOr(
  key: string,
  vars: Record<string, unknown> | null,
  fallback: string,
): string {
  const v = tr(key, vars ?? {}) as string;
  return v && v !== key ? v : fallback;
}

function decimal(value: number, min: number, max: number): string {
  try {
    return value.toLocaleString(i18next.language || 'en', {
      minimumFractionDigits: min,
      maximumFractionDigits: max,
      useGrouping: false,
    });
  } catch {
    return max === 1 && min === 1
      ? value.toFixed(1)
      : String(Math.round(value * 10) / 10);
  }
}

/** One-decimal size with the catalog unit ("12,3 Go"). */
export function sizeUnit(unit: 'GB' | 'MB' | 'KB', value: number): string {
  const n = decimal(value, 1, 1);
  return trOr(`storage.unit_${unit.toLowerCase()}`, { n }, `${n} ${unit}`);
}

export function formatSize(bytes: number): string {
  if (bytes >= 1e9) return sizeUnit('GB', bytes / 1e9);
  if (bytes >= 1e6) return sizeUnit('MB', bytes / 1e6);
  if (bytes >= 1e3) return sizeUnit('KB', bytes / 1e3);
  return trOr('storage.unit_b', { n: bytes }, `${bytes} B`);
}

/** A slider limit: MB below 1000, else GB with up to one decimal. */
export function fmtMb(mb: number): string {
  if (!(mb >= 1000)) return tr('recording.unit_mb', { n: mb });
  return tr('recording.unit_gb', { n: decimal(mb / 1000, 0, 1) });
}

export function relativeTime(ts: number | undefined): string {
  if (!ts || ts <= 0) return tr('recording.never');
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 0) return tr('recording.just_now');
  if (s < 60) return tr('recording.seconds_ago', { n: s });
  if (s < 3600) return tr('recording.minutes_ago', { n: Math.floor(s / 60) });
  if (s < 86400) return tr('recording.hours_ago', { n: Math.floor(s / 3600) });
  return tr('recording.days_ago', { n: Math.floor(s / 86400) });
}

// ---- Combined-limit advisory ----

const mbText = (n: number) => trOr('storage.unit_mb', { n }, `${n} MB`);
const gbText = (n: string) => trOr('storage.unit_gb', { n }, `${n} GB`);
const gbApprox = (n: string) =>
  trOr('storage.unit_gb_approx', { n }, `~${n} GB`);

/** The shortest exact GB text that reads differently from `other` ("10 GB of 10.2 GB"). */
function fmtPair(mb: number, other: number | null): string {
  const n = Number(mb) || 0;
  if (n < 1000) return mbText(n);
  const o = other == null ? null : Number(other) || 0;
  const pairInGb = o != null && o >= 1000;
  for (let d = 0; d <= 2; d++) {
    const unit = d === 0 ? 1000 : d === 1 ? 100 : 10;
    if (n % unit !== 0) continue;
    const text = (n / 1000).toFixed(d);
    if (!pairInGb || text !== (o! / 1000).toFixed(d)) return gbText(text);
  }
  for (let a = 1; a <= 2; a++) {
    const text = (n / 1000).toFixed(a);
    if (!pairInGb || text !== (o! / 1000).toFixed(a)) return gbApprox(text);
  }
  return mbText(n);
}

const capacityKnown = (b: BudgetVolume) =>
  b.capacityKnown != null ? !!b.capacityKnown : !!b.measurable;

function volumeName(b: BudgetVolume): string {
  const key = {
    INTERNAL: 'trip.settings.storage_internal',
    SD_CARD: 'trip.settings.storage_sd',
    USB: 'trip.settings.storage_usb',
  }[b.storageType ?? ''];
  return key ? trOr(key, null, b.label ?? '') : b.label ?? '';
}

/** "surveillance events, recordings and trips": the other categories with a limit on the volume. */
function others(b: BudgetVolume, self: string): string {
  const out: string[] = [];
  let unnamed = 0;
  (b.categories ?? []).forEach((c, i) => {
    if (c === self) return;
    if (b.categoryLimitsMb && Number(b.categoryLimitsMb[i]) === 0) return;
    const key = `storage.category_${c}`;
    const name = tr(key) as string;
    if (!name || name === key) unnamed++;
    else out.push(name);
  });
  if (unnamed > 0)
    out.push(
      trOr('storage.category_other', { count: unnamed }, 'other features'),
    );
  if (out.length <= 1) return out[0] ?? '';
  const last = out.pop();
  return `${out.join(', ')} ${trOr('storage.list_and', null, 'and')} ${last}`;
}

function forCategory(budget: BudgetVolume[], category: string) {
  for (const b of budget) {
    const i = b.categories?.indexOf(category) ?? -1;
    if (i === -1) continue;
    if (b.categoryLimitsMb && Number(b.categoryLimitsMb[i]) === 0) return null;
    return b;
  }
  return null;
}

function isMeasured(b: BudgetVolume, category: string) {
  if (!b.measuredCategories) return b.measuredConfiguredMb == null;
  return b.measuredCategories.includes(category);
}

function measuredBase(b: BudgetVolume): number {
  if (b.measuredConfiguredMb != null) return Number(b.measuredConfiguredMb);
  if (b.measuredCategories && b.categories && b.categoryLimitsMb) {
    let sum = 0;
    b.categories.forEach((c, i) => {
      const lim = b.categoryLimitsMb![i];
      if (b.measuredCategories!.includes(c) && lim != null) sum += Number(lim);
    });
    return sum;
  }
  return Number(b.configuredMb) || 0;
}

const clampMeasured = (m: number, configured: number) =>
  Math.max(0, Math.min(Number(m) || 0, Math.max(0, Number(configured) || 0)));

function flags(c: BudgetVolume): BudgetVolume {
  c.overCapacity = capacityKnown(c) && c.configuredMb > c.usableMb;
  c.overReachable =
    !!c.measurable && (c.measuredConfiguredMb ?? 0) > c.reachableMb;
  return c;
}

/** The volume as it would be with this category's unsaved limit. */
function withPending(b: BudgetVolume, category: string, pendingMb: number) {
  const i = b.categories?.indexOf(category) ?? -1;
  if (i === -1 || b.categoryLimitsMb?.[i] == null) return b;
  const delta = (Number(pendingMb) || 0) - Number(b.categoryLimitsMb[i]);
  if (!delta) return b;
  const configuredMb = b.configuredMb + delta;
  return flags({
    ...b,
    configuredMb,
    measuredConfiguredMb: clampMeasured(
      measuredBase(b) + (isMeasured(b, category) ? delta : 0),
      configuredMb,
    ),
  });
}

/** Categories that move with `leader` (they follow its volume). */
function followers(b: BudgetVolume, leader: string) {
  const names: string[] = [];
  let mb = 0;
  for (const f of b.categoryFollows ?? []) {
    if (!f?.category || f.followsVolumeOf !== leader) continue;
    const at = b.categories?.indexOf(f.category) ?? -1;
    if (at === -1) continue;
    names.push(f.category);
    const lim = b.categoryLimitsMb?.[at];
    if (lim != null) mb += Number(lim);
  }
  return { names, mb };
}

/** The destination volume with the moved categories' limits added. */
function withAdded(b: BudgetVolume, addedMb: number, moved: string[]) {
  let already = 0;
  let alreadyMeasured = 0;
  const names = [...(b.categories ?? [])];
  const lims = [...(b.categoryLimitsMb ?? [])];
  for (const m of moved) {
    const at = (b.categories ?? []).indexOf(m);
    if (at !== -1) {
      const lim = b.categoryLimitsMb?.[at];
      if (lim != null) {
        already += Number(lim);
        if (isMeasured(b, m)) alreadyMeasured += Number(lim);
      }
    } else {
      names.push(m);
      lims.push(null);
    }
  }
  const configuredMb = Math.max(0, b.configuredMb + addedMb - already);
  const measured = [...(b.measuredCategories ?? [])];
  for (const m of moved) if (!measured.includes(m)) measured.push(m);
  return flags({
    ...b,
    categories: names,
    categoryLimitsMb: lims,
    configuredMb,
    measuredConfiguredMb: clampMeasured(
      measuredBase(b) + addedMb - alreadyMeasured,
      configuredMb,
    ),
    measuredCategories: measured,
  });
}

/**
 * The advisory for `category` with its unsaved limit, or null. `pendingType` is the unsaved volume
 * pick only (null while the type is unchanged).
 */
export function budgetMessage(
  budget: BudgetVolume[],
  category: string,
  pendingMb: number,
  pendingType: string | null,
): string | null {
  let b = forCategory(budget, category);
  if (Number(pendingMb) === 0) b = null;
  if (b && pendingType && b.storageType !== pendingType) {
    const dest = budget.find(v => v.storageType === pendingType);
    if (!dest) b = null;
    else {
      const f = followers(b, category);
      b = withAdded(dest, (Number(pendingMb) || 0) + f.mb, [
        category,
        ...f.names,
      ]);
    }
  } else if (b) {
    b = withPending(b, category, pendingMb);
  }
  if (!b || (!b.overCapacity && !b.overReachable)) return null;
  const rest = others(b, category);
  const ceiling = b.overCapacity ? b.usableMb : b.reachableMb;
  const total = b.overCapacity ? b.configuredMb : measuredBase(b);
  const key = b.overCapacity
    ? rest
      ? 'storage.budget_over_capacity'
      : 'storage.budget_over_capacity_solo'
    : rest
    ? 'storage.budget_over_free'
    : 'storage.budget_over_free_solo';
  const msg = tr(key, {
    volume: volumeName(b),
    total: fmtPair(total, ceiling),
    capacity: fmtPair(ceiling, total),
    others: rest,
  }) as string;
  return msg && msg !== key ? msg : null;
}
