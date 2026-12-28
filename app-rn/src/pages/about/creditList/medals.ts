// Shared: supporter tiers (about.html / SettingsAboutFragment): order, names and colours.
import { tr } from '@i18n/useT';
export type Medal =
  | 'halloffame'
  | 'diamond'
  | 'platinum'
  | 'gold'
  | 'silver'
  | 'bronze';

/** Display order, highest first. */
export const MEDALS: Medal[] = [
  'halloffame',
  'diamond',
  'platinum',
  'gold',
  'silver',
  'bronze',
];

/** i18n keys. */
const LABELS: Record<Medal, string> = {
  halloffame: 'about.tier_halloffame',
  diamond: 'about.tier_diamond',
  platinum: 'about.tier_platinum',
  gold: 'about.tier_gold',
  silver: 'about.tier_silver',
  bronze: 'about.tier_bronze',
};

const DARK: Record<Medal, string> = {
  halloffame: '#B79CFF',
  diamond: '#7FE0F5',
  platinum: '#D8E2EA',
  gold: '#F0C043',
  silver: '#AFBECC',
  bronze: '#B4602C',
};

const LIGHT: Record<Medal, string> = {
  halloffame: '#6D28D9',
  diamond: '#0E8FB0',
  platinum: '#5C6A78',
  gold: '#E0A81F',
  silver: '#8494A3',
  bronze: '#9A4A22',
};

/** "hallOfFame", "hall_of_fame" and "Hall of Fame" all map to "halloffame". */
export function medalOf(tier?: string): Medal | null {
  const key = String(tier || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  return (MEDALS as string[]).includes(key) ? (key as Medal) : null;
}

export const medalLabel = (m: Medal) => tr(LABELS[m]);
export const medalColor = (m: Medal, dark: boolean) => (dark ? DARK : LIGHT)[m];

/** Only a count above 1 earns a badge; "×1" reads as "only once". */
export function countOf(raw?: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 1 ? Math.floor(n) : 0;
}
