// Shared: a page's bottom bar says how high it is, so that messages show above it while the page is open.
import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useOnFocus } from '@hooks/useOnFocus';
import { useToastArea } from '@components/toast/toastArea';

/** The bar's onLayout. */
export function useToastLift() {
  const [lift, setLift] = useState(0);
  useOnFocus(() => {
    useToastArea.setState({ lift });
    return () => useToastArea.setState({ lift: 0 });
  }, [lift]);
  return (e: LayoutChangeEvent) => setLift(e.nativeEvent.layout.height);
}
