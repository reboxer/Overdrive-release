// Browser: finding a page, a tab or a setting by its name (search.js), in the current language or in English.
import { plain } from '@lib/search';
import i18n from '@i18n';
import { tr } from '@i18n/useT';
import { routeById } from '@app/navigation/routes';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { hiddenIn } from './hiddenPages';
import { MENU } from './menu';
import { SEARCH } from './searchIndex';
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

function entries(): Entry[] {
  const english = i18n.getFixedT('en');
  const keyName = (key: string) => key.split('.').pop()!.replace(/_/g, ' ');
  const mode = useUiMode.getState();
  const simple = isSimple(mode);
  const hidden = hiddenIn(simple);
  const pages: Entry[] = [];
  const inside: Entry[] = [];
  for (const link of MENU.flatMap(g => g.links)) {
    const route = routeById(link.route);
    if (!route || hidden(link)) continue;
    const page = tr(route.navLabel);
    const place = { route: route.id, svg: link.icon };
    pages.push({
      ...place,
      id: route.id,
      setting: false,
      label: page,
      crumb: '',
      names: [
        [page, 0],
        [english(route.navLabel), 4],
        [route.webPath.replace(/-/g, ' '), 18],
      ],
      bonus: 10,
    });
    const add = (key: string, tab?: string, tabTitle?: string) => {
      const setting = key !== tabTitle;
      const label = tr(key);
      const parent = setting && tabTitle;
      const crumb = parent ? `${page} › ${tr(parent)}` : page;
      inside.push({
        ...place,
        id: `${route.id}/${tab ?? ''}/${setting}/${key}`,
        tab,
        setting,
        label,
        crumb,
        names: [
          [label, 0],
          [english(key), 4],
          [crumb, 12],
          [`${english(route.navLabel)} ${parent ? english(parent) : ''}`, 14],
          [keyName(key), 18],
        ],
        bonus: setting ? 0 : 5,
      });
    };
    for (const { tab, title, settings = [] } of SEARCH[route.id] ?? []) {
      if (title) add(title, tab, title);
      for (const s of settings) {
        const { key, advanced, only } =
          typeof s === 'string' ? { key: s, advanced: false, only: '' } : s;
        if (advanced && simple) continue;
        if (only && (only === 'new') !== mode.newInterface) continue;
        add(key, tab, title);
      }
    }
  }
  return [...pages, ...inside];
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
