// Car: opens the page a launch asks for, with the names the classic app takes (MainActivity.handleNavigateExtra).
import { isRemote } from '@platform/interfaceMode';
import { linksNative, type LaunchLink } from '@platform/linksNative';
import { SCREENS } from '@app/screens';
import { navigation } from './guide/guide';
import { keepPage, lastPage } from './lastPage';

const PAGES: Record<string, [route: string, params?: object]> = {
  trips: ['trips'],
  charging: ['charging'],
  roadsense: ['roadSense'],
  widgets: ['widgets'],
  recordings: ['recordings'],
  parking: ['parking'],
  live: ['live'],
  vehicle: ['vehicle'],
  dashboard: ['dashboard'],
  assistant: ['assistant'],
  automations: ['automations'],
  seats: ['seatPositions'],
  // Trip Briefing's "Name this place".
  assistant_briefing: ['assistant', { tab: 'briefing' }],
  // The home's MIC chip while only the voice assistant has the microphone.
  assistant_voice: ['assistant', { tab: 'voice' }],
  // The same chip while the website listens to the cabin.
  remote_communication: ['settings', { section: 'overlay' }],
  maintenance: ['maintenance'],
  // The launcher's Departure card: the climate schedule.
  departure: ['vehicle', { tab: 'schedule' }],
  // The launcher's Units: the tyre pressure unit is on this tab.
  notifications: ['notifications', { tab: 'vehicle' }],
};

function target({ page, clipId }: LaunchLink) {
  // Without `view` a remembered timeline would open instead of the list.
  if (page === 'sentry')
    return ['recordings', { filter: 'sentry', view: 'list', id: clipId }];
  // Android restored the app (LinksPackage.LAST_PAGE).
  if (page === 'last_page') {
    const last = lastPage();
    return last && last[0] !== navigation.getCurrentRoute()?.name ? last : null;
  }
  return Object.hasOwn(PAGES, page) ? PAGES[page] : null;
}

/** Once the pages are up, and again for each link that comes while the app runs. */
export async function openLaunchLink() {
  if (!navigation.isReady()) return;
  // A link is meant for the car's own screen.
  const link = isRemote ? null : await linksNative.take();
  const to = link && target(link);
  if (to && SCREENS.some(s => s.route.id === to[0]))
    navigation.navigate(...(to as [string, object?]));
  // A start says nothing about its first page.
  else keepPage(navigation.getRootState());
}

/** Returns how to stop. */
export function watchLaunchLinks(): () => void {
  const sub = linksNative.onLink(openLaunchLink);
  return () => sub.remove();
}
