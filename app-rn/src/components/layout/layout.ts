// Shared: the web pages' breakpoints (setting rows stack at 768px, choice grids at 480px).
import { sizes } from '@theme/sizes';
import { usePageWidth } from './pageSize';

export const useCompact = () => usePageWidth() <= 768;
export const useNarrow = () => usePageWidth() <= 480;
/** The margin at both sides of a page. */
export const usePagePad = () => (useCompact() ? 16 : sizes.pagePadH);
