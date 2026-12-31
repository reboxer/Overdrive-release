// The short import paths ("@i18n/useT"), for Metro, Vite and Jest. tsconfig.json lists the same ones.
const path = require('path');

const FOLDERS = [
  'api',
  'app',
  'components',
  'features',
  'generated',
  'hooks',
  'i18n',
  'lib',
  'pages',
  'platform',
  'theme',
];

module.exports = {
  '@assets': path.join(__dirname, 'assets'),
  ...Object.fromEntries(
    FOLDERS.map(name => [`@${name}`, path.join(__dirname, 'src', name)]),
  ),
};
