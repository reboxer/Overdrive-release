// Shared: a page whose name in the browser's header follows its open tab.
import { useEffect } from 'react';
import { useRoute } from '@react-navigation/native';
import { create } from 'zustand';

const useTitles = create<Record<string, string>>(() => ({}));

/** The name a page gave itself; none on the others. */
export const usePageTitle = (page: string): string | undefined =>
  useTitles(s => s[page]);

export function useOwnTitle(title: string) {
  const { name } = useRoute();
  useEffect(() => useTitles.setState({ [name]: title }), [name, title]);
}
