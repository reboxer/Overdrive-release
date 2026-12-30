// Shared: how the cards of a one-page settings page show: closed until opened, or, after "Custom settings active" ›
// Show in Simple, open with a tag on the settings that differ from their default.
import { createContext, useContext } from 'react';

interface PageLook {
  /** The page is one of the new interface's. */
  onePage: boolean;
  /** Settings to point at, by the `mark` of their row. */
  changed: readonly string[];
  /** Only the changed ones are shown: their cards stay open. */
  revealed: boolean;
}

const CLASSIC_LOOK: PageLook = {
  onePage: false,
  changed: [],
  revealed: false,
};

export const PageLookContext = createContext(CLASSIC_LOOK);

export const useChanged = (mark?: string) => {
  const { changed, revealed } = useContext(PageLookContext);
  return revealed && !!mark && changed.includes(mark);
};
