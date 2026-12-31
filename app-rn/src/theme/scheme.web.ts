// Browser: dark, light or the system's look (theme.js), kept in this browser. Dark until one is picked.
import { create } from 'zustand';
import type { ThemeChoice } from '@platform/appearanceTypes';
import { remember, remembered } from '@platform/storage';

const KEY = 'overdrive_theme'; // shared with the classic web pages
const CHOICES: ThemeChoice[] = ['dark', 'light', 'auto'];
const system = window.matchMedia('(prefers-color-scheme: light)');

export const isThemeChoice = (v: unknown): v is ThemeChoice =>
  CHOICES.includes(v as ThemeChoice);

function saved(): ThemeChoice {
  const v = remembered(KEY);
  return isThemeChoice(v) ? v : 'dark';
}

export const useThemeChoice = create(() => ({
  choice: saved(),
  systemLight: system.matches,
}));

const resolve = (s: { choice: ThemeChoice; systemLight: boolean }) =>
  s.choice === 'light' || (s.choice === 'auto' && s.systemLight)
    ? ('light' as const)
    : ('dark' as const);

export const useColorScheme = () => useThemeChoice(resolve);

/** What the browser draws itself: scroll bars, the page behind the app, the tab's icon. */
function stamp() {
  const scheme = resolve(useThemeChoice.getState());
  document.documentElement.style.colorScheme = scheme;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon) icon.href = icon.href.replace(/dark|light/, scheme);
}

export function setThemeChoice(choice: ThemeChoice) {
  remember(KEY, choice);
  useThemeChoice.setState({ choice });
}

useThemeChoice.subscribe(stamp);
system.addEventListener('change', e =>
  useThemeChoice.setState({ systemLight: e.matches }),
);
stamp();
