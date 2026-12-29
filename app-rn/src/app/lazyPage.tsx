// Shared: a page whose code is loaded when it is first opened: its own file in the browser, its own part of the start in
// the car. Not React's lazy(): that draws the page at the lowest priority, so anything else that moves meanwhile (the
// folding menu) makes it start over.
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { reloadPage } from '@platform/reload';
import LoadState from '@components/feedback/LoadState';
import type { RouteDef } from './navigation/types';

type Body = NonNullable<RouteDef['body']>;

export function lazyPage(load: () => Promise<{ default: Body }>): Body {
  let Page: Body | undefined;
  let failed = false;
  return function LazyPage(props) {
    const [state, setState] = useState<{ error?: unknown }>({});
    useEffect(() => {
      if (Page) return;
      // A browser may remember the failure, and an updated car has other files: trying again starts over.
      if (failed && Platform.OS === 'web') return reloadPage();
      load().then(
        m => {
          Page = m.default;
          setState({});
        },
        error => {
          failed = true;
          setState({ error });
        },
      );
    }, []);
    if (state.error) throw state.error;
    if (Page) return <Page {...props} />;
    return (
      <View>
        {props.header}
        {Platform.OS === 'web' && (
          <LoadState failed={false} onRetry={() => {}} />
        )}
      </View>
    );
  };
}
