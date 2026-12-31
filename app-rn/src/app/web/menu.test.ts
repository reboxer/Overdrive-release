// The menu and the search list are kept by hand: the pages and texts they name exist.
import en from '@i18n/locales/en';
import { BOTTOM_ROUTES, MENU } from './menu';
import { SEARCH } from './searchIndex';

jest.mock('@components/icons/lineIcons', () => ({}));

const textOf = (key: string) =>
  key.split('.').reduce((at: any, part) => at?.[part], en);

test('the bottom bar and the search name pages of the menu', () => {
  const links = MENU.flatMap(g => g.links.map(l => l.route));
  const named = [...BOTTOM_ROUTES, ...Object.keys(SEARCH)];
  expect(named.filter(id => !links.includes(id))).toEqual([]);
});

test('every text exists', () => {
  const tabs = Object.values(SEARCH).flat();
  const settings = tabs.flatMap(t => t.settings ?? []);
  const keys = [
    ...MENU.map(g => g.title),
    ...tabs.flatMap(t => t.title ?? []),
    ...settings.map(s => (typeof s === 'string' ? s : s.key)),
  ];
  expect(keys.filter(key => typeof textOf(key) !== 'string')).toEqual([]);
});
