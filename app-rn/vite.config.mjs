// Browser build of the same app through React Native Web.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import aliases from './aliases.js';

// The car's daemon (OD_CAR_URL, e.g. http://<car>:8080); the browser build reaches it through the preview server, like a
// same-origin page.
const car = process.env.OD_CAR_URL || 'http://127.0.0.1:8080';
const paths = [
  '/api',
  '/auth',
  '/status',
  '/parking/asset',
  '/thumb',
  '/video',
  '/hls',
  '/shared',
];
const proxy = {
  ...Object.fromEntries(paths.map(p => [p, { target: car }])),
  '/ws': { target: car, ws: true },
};

export default defineConfig({
  root: 'web',
  plugins: [react()],
  resolve: {
    alias: { ...aliases, 'react-native': 'react-native-web' },
    extensions: [
      '.web.tsx',
      '.web.ts',
      '.web.jsx',
      '.web.js',
      '.tsx',
      '.ts',
      '.jsx',
      '.js',
      '.json',
    ],
  },
  define: {
    __DEV__: 'false',
    'process.env.NODE_ENV': '"production"',
    global: 'globalThis',
  },
  build: {
    outDir: '../web-dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1300,
    rolldownOptions: {
      output: {
        // Each page is a file of its own; what several pages use comes in one more instead of dozens of tiny ones.
        codeSplitting: {
          groups: [
            {
              name: 'pages',
              // Not three.js: only the 3D car needs it.
              test: /[\\/]src[\\/]|node_modules[\\/](?!three|gsap)/,
              minShareCount: 3,
            },
          ],
        },
      },
    },
  },
  server: { port: 8790, host: '127.0.0.1', proxy },
  preview: { port: 8790, host: '127.0.0.1', proxy },
});
