// Car: runs the guide (OnboardingHost). A tour is an async function that shows one card after another and goes on
// with the button that was pressed; GuideOverlay draws the card and the hole over the control it is about.
import { findNodeHandle } from 'react-native';
import { createNavigationContainerRef } from '@react-navigation/native';
import { create } from 'zustand';
import { onIgnition } from '@platform/ignition';
import { onboardingNative, type Place } from '@platform/onboardingNative';
import { spotViews } from '@hooks/spots';

export interface GuideCard {
  title: string;
  body: string;
  /** Small line above the title. */
  step?: string;
  primary?: string;
  secondary?: string;
  /** A bar that fills over this many ms, for something that takes that long. */
  fills?: number;
  /** The control the card points at (spots); in the middle of the screen without one, or when it isn't shown. */
  spot?: string;
  /** Presses on the control do nothing, so that reading a warning can't set it off. */
  locked?: boolean;
}

type GuideAnswer = 'primary' | 'secondary';
export type ShowCard = (card: GuideCard) => Promise<GuideAnswer>;

export interface OpenCard extends GuideCard {
  /** Where the control is; null for the middle. */
  place: Place | null;
  answer: (a: GuideAnswer) => void;
}

export const useGuide = create<{ card: OpenCard | null }>(() => ({
  card: null,
}));

/** Shell's navigation, for the tours that walk through the pages. */
export const navigation =
  createNavigationContainerRef<Record<string, object | undefined>>();

const LOOK_EVERY_MS = 100;
const LOOK_TIMES = 20;
export const wait = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

/** Where the control is now; null while it isn't on screen. */
export async function placeOf(spot: string): Promise<Place | null> {
  for (const view of spotViews(spot)) {
    const tag = findNodeHandle(view);
    const place = tag === null ? null : await onboardingNative.locate(tag);
    if (place) return place;
  }
  return null;
}

/** A page that was just opened needs a moment. */
export async function waitForPlace(spot: string): Promise<Place | null> {
  for (let i = 0; i < LOOK_TIMES; i++) {
    const place = await placeOf(spot);
    if (place) return place;
    await wait(LOOK_EVERY_MS);
  }
  return null;
}

let run = 0;
let stopWatching: (() => void) | undefined;

export const guideRunning = () => stopWatching !== undefined;

function stopGuide() {
  run++;
  stopWatching?.();
  stopWatching = undefined;
  useGuide.setState({ card: null });
}

/** Takes the card away while the tour shows something of its own. */
export const hideCard = () => useGuide.setState({ card: null });

/** Starts a tour in place of the one on screen. A stopped tour's cards are never answered, so it goes no further. */
export function startGuide(tour: (show: ShowCard) => Promise<void>) {
  stopGuide();
  const mine = run;
  // Nothing may cover the screen while somebody drives.
  stopWatching = onIgnition(stopGuide);
  const show: ShowCard = async card => {
    const place = card.spot ? await waitForPlace(card.spot) : null;
    return new Promise(answer => {
      if (mine === run) useGuide.setState({ card: { ...card, place, answer } });
    });
  };
  tour(show)
    .catch(e => console.warn('guide stopped', e))
    .then(() => mine === run && stopGuide());
}
