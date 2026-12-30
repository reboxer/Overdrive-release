// Shared: which cards are folded, kept per page across restarts (app-collapse.js).
import { useEffect, useState } from 'react';
import { useRoute } from '@react-navigation/native';
import { useUiMode } from '@hooks/uiMode';
import { remember, remembered } from '@platform/storage';

const waiting = new Set<() => void>();

/** Opens every card of the page, for a search result that may be inside one. They stay as saved. */
export const openFolds = () => waiting.forEach(open => open());

/** On the new interface's one-page settings a card starts closed; `classic` is what it does on the classic page. */
export function useCardFold<C extends 'never' | 'closed' | undefined>(
  classic?: C,
) {
  return useUiMode(s => s.newInterface) ? 'closed' : classic;
}

export interface Fold {
  open: boolean;
  toggle: () => void;
}

export function useFold(name: string, closed = false): Fold {
  const key = `ot-card-collapsed:${useRoute().name}:${name}`;
  const [open, setOpen] = useState(() => {
    const saved = remembered(key);
    return saved === null ? !closed : saved !== '1';
  });
  useEffect(() => {
    const show = () => setOpen(true);
    waiting.add(show);
    return () => void waiting.delete(show);
  }, []);
  return {
    open,
    toggle: () => {
      remember(key, open ? '1' : '0');
      setOpen(!open);
    },
  };
}
