// Browser build of the same app through React Native Web.
import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';
import { fileURLToPath } from 'node:url';
import aliases from './aliases.js';

// The car's daemon (OD_CAR_URL, e.g. http://<car>:8080); `npm run web` passes its
// addresses on, like a same-origin page.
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
/** The service worker keeps the app's own files (web/worker/sw.ts): the build tells it which. */
const fileList = {
  name: 'file-list',
  generateBundle(_, bundle) {
    const worker = bundle['sw.js'];
    const start = new Set();
    const add = name => {
      if (!bundle[name] || start.has(name)) return;
      start.add(name);
      (bundle[name].imports || []).forEach(add);
    };
    Object.values(bundle).forEach(
      f => f.isEntry && f !== worker && add(f.fileName),
    );
    const list = names => JSON.stringify([...names].map(n => `/app/${n}`));
    worker.code = worker.code
      .replace(
        /\b__APP_FILES__\b/g,
        list(
          Object.keys(bundle).filter(n => n !== 'sw.js' && n !== 'index.html'),
        ),
      )
      .replace(/\b__START_FILES__\b/g, list(start));
  },
};

/** The QR code package ships its JSX as it was written, in .js files. */
const qrCode = {
  name: 'qr-code',
  enforce: 'pre',
  transform(code, id) {
    if (/react-native-qrcode-svg[\\/]src[\\/].*\.js$/.test(id))
      return transformWithOxc(code, id, { lang: 'jsx' });
  },
};

const proxy = {
  ...Object.fromEntries(paths.map(p => [p, { target: car }])),
  '/ws': { target: car, ws: true },
};

export default defineConfig(({ command }) => ({
  root: 'web',
  // Where the car serves the build's files from (WebApp.java); the page itself opens at every address.
  base: command === 'build' ? '/app/' : '/',
  plugins: [svgr({ include: '**/*.svg' }), qrCode, react(), fileList],
  resolve: {
    alias: {
      ...aliases,
      'react-native': 'react-native-web',
      // three's package doesn't let its unpacker's files be imported by name.
      '@draco': fileURLToPath(
        new URL(
          './node_modules/three/examples/js/libs/draco/gltf',
          import.meta.url,
        ),
      ),
    },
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
      input: { index: 'web/index.html', sw: 'web/worker/sw.ts' },
      output: {
        entryFileNames: chunk =>
          chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js',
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
}));
