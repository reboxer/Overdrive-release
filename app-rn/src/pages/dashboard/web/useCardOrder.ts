// Browser: the order of the Dashboard's cards, dragged by their grip and remembered in this browser.
import { useState } from 'react';
import { remember, remembered } from '@platform/storage.web';

const CARDS = ['commands', 'charging', 'location', 'info', 'safekeep'] as const;
export type CardId = (typeof CARDS)[number];

/** The classic page's key, so an order made there stays. */
const KEY = 'overdrive.dashboard.cardOrder';

function savedOrder(): CardId[] {
  let saved: unknown;
  try {
    saved = JSON.parse(remembered(KEY) ?? 'null');
  } catch {
    saved = null;
  }
  const known = (Array.isArray(saved) ? saved : []).filter(
    (id, i, all): id is CardId => CARDS.includes(id) && all.indexOf(id) === i,
  );
  return [...CARDS.filter(id => !known.includes(id)), ...known];
}

export function useCardOrder() {
  const [order, setOrder] = useState(savedOrder);
  const keep = (next: CardId[]) => {
    setOrder(next);
    remember(KEY, JSON.stringify(next));
  };
  return [order, keep] as const;
}
