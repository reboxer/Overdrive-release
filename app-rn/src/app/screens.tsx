import React from 'react';
import { ROUTES } from './navigation/routes';
import type { RouteDef } from './navigation/types';
import PageFrame from './PageFrame';

/** One screen component per route, framed for the platform (PageFrame.android / .web). */
export const SCREENS = ROUTES.map((route: RouteDef) => ({
  route,
  component: () => <PageFrame route={route} />,
}));
