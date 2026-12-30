/**
 * OverDrive prototype: one codebase for the car (Android) and the browser (React Native Web).
 * Shell.android.tsx / Shell.web.tsx pick each platform's navigation chrome.
 */
import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ReducedMotionConfig, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PaperProvider } from 'react-native-paper';
import { QueryClientProvider } from '@tanstack/react-query';
import { queries } from '@api/queries';
import { useCarSettings, useFollowCarSettings } from '@hooks/carSettings';
import PinGate from '@app/PinGate';
import Shell from '@app/Shell';
import { followLanguage } from '@i18n';
import { useTheme } from '@theme/colors';
import { usePaperTheme } from '@theme/paperTheme';
import CrashGuard from '@components/layout/CrashGuard';
import { useStill } from '@components/motion/useStill';
import DialogHost from '@components/dialog/DialogHost';
import ToastHost from '@components/toast/ToastHost';
import { useColorScheme } from '@theme/scheme';

function FollowCar() {
  useFollowCarSettings();
  return null;
}

function App() {
  const dark = useColorScheme() !== 'light';
  const { surfaceContainer } = useTheme();
  const { i18n } = useTranslation();
  const paperTheme = usePaperTheme();
  const still = useStill();
  const clock24h = useCarSettings(s => s.clock24h);
  useEffect(followLanguage, []);
  return (
    <SafeAreaProvider>
      <ReducedMotionConfig
        mode={still ? ReduceMotion.Always : ReduceMotion.Never}
      />
      {/* The car's status bar. Without its colour here, React Native keeps the one from the start. */}
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor={surfaceContainer}
      />
      <QueryClientProvider client={queries}>
        <PinGate>
          <FollowCar />
          {/* What no page's own guard catches: the menu, badges, open lists. */}
          <CrashGuard page>
            {/* Paper draws the dialogs (components/dialog) in its portal over every screen. */}
            <PaperProvider theme={paperTheme}>
              {/* A new language, clock or setting for movement redraws every screen. */}
              <Shell key={`${i18n.language} ${clock24h} ${still}`} />
              <DialogHost />
            </PaperProvider>
          </CrashGuard>
          <ToastHost />
        </PinGate>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default App;
