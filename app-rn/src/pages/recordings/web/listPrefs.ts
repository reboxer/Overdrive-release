// Browser: how many clips a page of the list has.
import { remember, remembered } from '@platform/storage';

const KEY = 'byd.events.pageSize';
export const PAGE_SIZES = [12, 24, 48, 96, 200];

export const savedPageSize = () => {
  const n = Number(remembered(KEY));
  return PAGE_SIZES.includes(n) ? n : PAGE_SIZES[0];
};
export const savePageSize = (n: number) => remember(KEY, String(n));
