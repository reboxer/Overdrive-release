// Shared: a page whose code is loaded when it is first opened: its own file in the browser, its own part of the start in
// the car. Not React's lazy(): that draws the page at the lowest priority, so anything else that moves meanwhile (the
// folding menu) makes it start over.
import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { loadAhead } from '@platform/loadAhead';
import { reloadPage } from '@platform/reload';
import LoadState from '@components/feedback/LoadState';
import type { RouteDef } from './navigation/types';

type Body = NonNullable<RouteDef['body']>;

/** Pages whose code nobody has asked for yet. */
const waiting = new Set<() => Promise<void>>();
/** Once a page is up, the others follow, so opening one is instant. */
const loadOthers = () => loadAhead(() => [...waiting][0]);

export function lazyPage(load: () => Promise<{ default: Body }>): Body {
  let Page: Body | undefined;
  let failed = false;
  const fetchPage = () => {
    waiting.delete(fetchPage);
    return load().then(
      m => {
        Page = m.default;
      },
      error => {
        failed = true;
        throw error;
      },
    );
  };
  waiting.add(fetchPage);
  return function LazyPage() {
    const [state, setState] = useState<{ error?: unknown }>({});
    useEffect(() => {
      if (Page) return loadOthers();
      // A browser may remember the failure, and an updated car has other files: trying again starts over.
      if (failed && Platform.OS === 'web') return reloadPage();
      fetchPage().then(
        () => {
          setState({});
          loadOthers();
        },
        error => setState({ error }),
      );
    }, []);
    if (state.error) throw state.error;
    if (Page) return <Page />;
    return Platform.OS === 'web' ? (
      <LoadState failed={false} onRetry={() => {}} />
    ) : null;
  };
}
