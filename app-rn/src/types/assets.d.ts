// Image imports: Metro gives an asset id, Vite a URL.
declare module '*.webp' {
  const asset: string;
  export default asset;
}
