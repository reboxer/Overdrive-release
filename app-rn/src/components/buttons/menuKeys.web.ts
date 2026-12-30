// Browser: the arrow keys go through a menu's rows, as in a <select>.
import type { KeyboardEvent } from 'react';

const STEPS: Record<string, number> = {
  ArrowDown: 1,
  ArrowUp: -1,
  Home: -Infinity,
  End: Infinity,
};

export const menuKeys: object = {
  onKeyDown(e: KeyboardEvent<HTMLElement>) {
    const step = STEPS[e.key];
    const rows = [
      ...e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]'),
    ];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    // From the search field above them, only down.
    if (!step || (at < 0 && e.key !== 'ArrowDown')) return;
    // Not also the page's own keys, or scrolling.
    e.preventDefault();
    e.stopPropagation();
    rows[Math.min(rows.length - 1, Math.max(0, at + step))].focus();
  },
};
