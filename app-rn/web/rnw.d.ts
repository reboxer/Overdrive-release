declare module 'react-native-web/dist/modules/useLocale' {
  /** What start and end mean below it. */
  export const LocaleProvider: React.ComponentType<
    React.PropsWithChildren<{ locale: string }>
  >;
}
