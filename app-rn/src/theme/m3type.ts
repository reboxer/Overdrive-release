// Material 3 type scale as the car's native screens use it (sizes in sp, tracking in sp).
import type { TextStyle } from 'react-native';
import { medium } from './fonts';

export const m3 = {
  headlineMedium: { fontSize: 28, lineHeight: 36 },
  headlineSmall: { fontSize: 24, lineHeight: 32 },
  titleLarge: { fontSize: 22, lineHeight: 28 },
  titleMedium: { fontSize: 16, lineHeight: 24, letterSpacing: 0.15, ...medium },
  bodyLarge: { fontSize: 16, lineHeight: 24, letterSpacing: 0.5 },
  bodyMedium: { fontSize: 14, lineHeight: 20, letterSpacing: 0.25 },
  titleSmall: { fontSize: 14, lineHeight: 20, letterSpacing: 0.1, ...medium },
  bodySmall: { fontSize: 12, lineHeight: 16, letterSpacing: 0.4 },
  labelLarge: { fontSize: 14, lineHeight: 20, letterSpacing: 0.1, ...medium },
  labelMedium: { fontSize: 12, lineHeight: 16, letterSpacing: 0.5, ...medium },
  labelSmall: { fontSize: 11, lineHeight: 16, letterSpacing: 0.5, ...medium },
} satisfies Record<string, TextStyle>;
