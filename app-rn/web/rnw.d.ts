declare module 'react-native-web/dist/modules/useLocale' {
  /** What start and end mean below it. */
  export const LocaleProvider: React.ComponentType<
    React.PropsWithChildren<{ locale: string }>
  >;
}

declare module '*?url' {
  /** Where the build put the file. */
  const url: string;
  export default url;
}
