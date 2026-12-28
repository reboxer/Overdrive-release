import {
  DarkTheme,
  DefaultTheme,
  type Theme as NavTheme,
} from '@react-navigation/native';
import { useTheme } from '@theme/colors';
import { useColorScheme } from '@theme/scheme';

/** React Navigation's theme with the app's background. */
export function useNavTheme(): NavTheme {
  const t = useTheme();
  const base = useColorScheme() === 'light' ? DefaultTheme : DarkTheme;
  return { ...base, colors: { ...base.colors, background: t.background } };
}
