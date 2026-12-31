// Image imports: Metro gives an asset id, Vite a URL. An .svg is a component (.svgrrc).
declare module '*.svg' {
  const icon: import('react').FC<
    import('react').ComponentProps<typeof import('react-native-svg').default>
  >;
  export default icon;
}
declare module '*.webp' {
  const asset: string;
  export default asset;
}
