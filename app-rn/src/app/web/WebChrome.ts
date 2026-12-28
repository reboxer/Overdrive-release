import { createContext, useContext } from 'react';

/** Lets pages open the phone menu sheet that the bottom bar's More opens, and the search box. */
export const WebChrome = createContext({
  openMenu: () => {},
  openSearch: () => {},
});

export const useWebChrome = () => useContext(WebChrome);
