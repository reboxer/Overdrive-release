// Car: the guided tour through the deeper settings (ExpertTourCoach), from the rail's help row.
import { tr } from '@i18n/useT';
import {
  navigation,
  placeOf,
  startGuide,
  waitForPlace,
  type ShowCard,
} from './guide';

interface Stop {
  /** onboarding_expert_<text>_title and _body. */
  text: string;
  /** The page to open first, and what to pass it. */
  page?: [route: string, params?: object];
  spot: string;
  locked?: boolean;
  /** Pointed at, with its own _body, when the page is open without the spot. */
  instead?: { text: string; spot: string };
}

/** One entry a chapter, in the order they are walked. The Dashboard's own tour is chapter 1. */
const CHAPTERS: Stop[][] = [
  [{ text: 'vehicle', page: ['dashboard'], spot: 'dashboard.vehicle' }],
  [
    {
      text: 'recordings',
      page: ['recordings'],
      spot: 'recordings.source',
      // The timeline has no Dashcam / Surveillance choice.
      instead: { text: 'recordings_timeline', spot: 'recordings.view' },
    },
  ],
  [{ text: 'live', spot: 'rail.live', locked: true }],
  [{ text: 'trips', spot: 'rail.trips', locked: true }],
  [
    {
      text: 'integrations',
      page: ['integrations'],
      spot: 'integrations.status',
    },
    { text: 'bydcloud', spot: 'integrations.byd_cloud' },
  ],
  [
    { text: 'roadsense', page: ['roadSense'], spot: 'page.roadSense' },
    { text: 'blindspot', spot: 'page.roadSense' },
  ],
  [{ text: 'maps', spot: 'rail.map', locked: true }],
  [
    {
      text: 'surveillance',
      page: ['settings', { section: 'surveillance' }],
      spot: 'settings.surveillance',
    },
  ],
  [
    {
      text: 'camprobe',
      page: ['diagnostics'],
      spot: 'diagnostics.camera',
      locked: true,
    },
    { text: 'traffic', spot: 'diagnostics.traffic', locked: true },
  ],
  [
    {
      text: 'daemons',
      page: ['daemons'],
      spot: 'daemons.list',
      locked: true,
    },
  ],
  [
    {
      text: 'security',
      page: ['settings', { section: 'security' }],
      spot: 'security.pin',
    },
  ],
];

const say = (text: string) => ({
  title: tr(`onboarding.expert_${text}_title`),
  body: tr(`onboarding.expert_${text}_body`),
});

async function tour(show: ShowCard) {
  const begin = await show({
    ...say('menu'),
    primary: tr('onboarding.expert_menu_start'),
    secondary: tr('onboarding.exit'),
  });
  if (begin === 'secondary') return;
  for (const [i, stops] of CHAPTERS.entries())
    for (const { text, page, spot, locked, instead } of stops) {
      if (page) navigation.navigate(...page);
      const other =
        instead && (await waitForPlace(instead.spot)) && !(await placeOf(spot))
          ? instead
          : undefined;
      const pressed = await show({
        title: say(text).title,
        body: say(other?.text ?? text).body,
        spot: other?.spot ?? spot,
        locked,
        step: tr('onboarding.expert_chapter_label', {
          chapter: i + 2,
          total: CHAPTERS.length + 1,
        }),
        primary: tr('onboarding.next'),
        secondary: tr('onboarding.exit'),
      });
      if (pressed === 'secondary') return;
    }
  navigation.navigate('settings', { section: 'privacy' });
  await show({
    ...say('reset'),
    spot: 'settings.privacy',
    locked: true,
    primary: tr('onboarding.expert_finish'),
  });
  await show({ ...say('done'), primary: tr('onboarding.done_short') });
}

export const startExpertTour = () => startGuide(tour);
