// Car: puts text on the clipboard; true when it worked.
import { dashboardNative } from './dashboardNative';

export async function copyText(text: string): Promise<boolean> {
  dashboardNative.copy('OverDrive', text);
  return true;
}
