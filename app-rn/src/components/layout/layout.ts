// Shared: the web pages' breakpoints (setting rows stack at 768px, choice grids at 480px).
import { usePageWidth } from './pageSize';

export const useCompact = () => usePageWidth() <= 768;
export const useNarrow = () => usePageWidth() <= 480;
