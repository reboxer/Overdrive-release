// Browser: its own tooltip on a view, given as the view's ref.
import type { View } from 'react-native';

export const hint = (text?: string) => (el: View | null) => {
  if (el && text) (el as unknown as HTMLElement).title = text;
};
