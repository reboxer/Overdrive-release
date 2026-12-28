// Shared: a page whose code is loaded when it is first opened: its own file in the browser, its own part of the start in
// the car.
import React, { lazy, Suspense } from 'react';
import { Platform, View } from 'react-native';
import { reloadPage } from '@platform/reload';
import LoadState from '@components/feedback/LoadState';
import type { RouteDef } from './navigation/types';

type Body = NonNullable<RouteDef['body']>;

export function lazyPage(load: () => Promise<{ default: Body }>): Body {
  let Page = lazy(() =>
    load().catch(e => {
      // A browser may remember the failure, and an updated car has other files: trying again starts over.
      if (Platform.OS === 'web')
        Page = lazy(() => {
          reloadPage();
          return new Promise(() => {});
        });
      throw e;
    }),
  );
  return props => (
    <Suspense
      fallback={
        <View>
          {props.header}
          {Platform.OS === 'web' && (
            <LoadState failed={false} onRetry={() => {}} />
          )}
        </View>
      }
    >
      <Page {...props} />
    </Suspense>
  );
}
