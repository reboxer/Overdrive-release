// Browser: the timeline's icons (timeline-view.js).
import {
  ArrowRightLeftIcon,
  CalendarIcon,
  ListFilterIcon,
  ListIcon,
  MaximizeIcon,
  MinimizeIcon,
  ShareIcon,
} from '@components/icons/lucide';

export const ICON = {
  before:
    '<path d="M5 5h2.6v14H5zM19.5 5.2v13.6L9 12z" fill="currentColor" stroke="none"/>',
  after:
    '<path d="M16.4 5H19v14h-2.6zM4.5 5.2v13.6L15 12z" fill="currentColor" stroke="none"/>',
  play: '<path d="M8 4.8v14.4L19.4 12z" fill="currentColor" stroke="none"/>',
  pause:
    '<path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z" fill="currentColor" stroke="none"/>',
  day: CalendarIcon,
  caret: '<path d="M7 10l5 5 5-5z" fill="currentColor" stroke="none"/>',
  filter: ListFilterIcon,
  list: ListIcon,
  swap: ArrowRightLeftIcon,
  full: MaximizeIcon,
  small: MinimizeIcon,
  share: ShareIcon,
  playing:
    '<path d="M4 19V11h3v8zM10.5 19V4h3v15zM17 19V8h3v11z" fill="currentColor" stroke="none"/>',
};
