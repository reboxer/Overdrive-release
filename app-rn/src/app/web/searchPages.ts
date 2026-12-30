// Browser: finding a page, a tab or a setting by its name (search.js), in the current language or in English.
import i18n from '@i18n';
import { tr } from '@i18n/useT';
import { navText } from '@app/navigation/navText';
import { routeForHref } from '@app/navigation/routes';
import { SEARCH_INDEX } from '@generated/searchIndex';
import { WEB_NAV } from '@generated/webNav';
import { hiddenIn, isSimple, useUiMode } from './uiMode';
import type { LineArt } from '@components/icons/LineIcon';

export interface Found {
  id: string;
  route: string;
  tab?: string;
  /** A setting: scrolled to once its page is open. */
  setting: boolean;
  label: string;
  /** "Page › Tab". */
  crumb: string;
  svg?: LineArt;
}
interface Entry extends Found {
  /** What the words typed may match, with how many points each loses. */
  names: [text: string, less: number][];
  bonus: number;
}

const MOST = 30;

/** Without capitals and accents: "bat" finds "Bật". */
const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

function entries(): Entry[] {
  const english = i18n.getFixedT('en');
  const keyName = (key: string) => key.split('.').pop()!.replace(/_/g, ' ');
  const hidden = hiddenIn(isSimple(useUiMode.getState()));
  const pages = new Map(
    WEB_NAV.filter(e => !hidden(e)).flatMap(e => {
      const route = e.href && routeForHref(e.href);
      return route && route.body ? [[e.href, { e, route }] as const] : [];
    }),
  );
  const out: Entry[] = [...pages.values()].map(({ e, route }) => ({
    id: route.id,
    route: route.id,
    setting: false,
    label: navText(e),
    crumb: '',
    svg: e.svg,
    names: [
      [navText(e), 0],
      [e.label ?? '', 4],
    ],
    bonus: 10,
  }));
  for (const { href, tab, key, tabKey, setting = false } of SEARCH_INDEX) {
    const page = pages.get(href);
    if (!page) continue;
    const { e, route } = page;
    const label = tr(key);
    const crumb = [navText(e), tabKey && tr(tabKey)]
      .filter(Boolean)
      .join(' › ');
    out.push({
      id: `${route.id}/${tab ?? ''}/${setting}/${key}`,
      route: route.id,
      tab,
      setting,
      label,
      crumb,
      svg: e.svg,
      names: [
        [label, 0],
        [english(key), 4],
        [crumb, 12],
        [`${e.label} ${tabKey ? english(tabKey) : ''}`, 14],
        [keyName(key), 18],
      ],
      bonus: setting ? 0 : 5,
    });
  }
  return out;
}

function points(query: string, text: string): number {
  const at = text.indexOf(query);
  if (at === 0) return 100;
  if (at > 0) return /[\s\-_›.]/.test(text[at - 1]) ? 80 : 60;
  if (query.length < 3) return 0;
  // The letters in this order, with others between them.
  let next = 0;
  for (const c of text) if (c === query[next]) next++;
  return next === query.length ? 30 : 0;
}

/** Prepared once per opening, so the names follow the language. */
export function searcher() {
  const all = entries().map(e => ({
    ...e,
    names: e.names.map(([text, less]) => [plain(text), less] as const),
  }));
  return (typed: string): Found[] => {
    const query = plain(typed.trim());
    if (!query) return all.filter(e => !e.crumb);
    return all
      .map(e => ({
        e,
        score: Math.max(
          ...e.names.map(([text, less]) => points(query, text) - less),
        ),
      }))
      .filter(r => r.score > 0)
      .sort(
        (a, b) =>
          b.score + b.e.bonus - a.score - a.e.bonus ||
          a.e.label.length - b.e.label.length,
      )
      .slice(0, MOST)
      .map(r => r.e);
  };
}
