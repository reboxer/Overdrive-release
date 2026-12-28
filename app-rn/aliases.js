// The short import paths ("@i18n/useT"), for Metro, Vite and Jest. tsconfig.json lists the same ones.
const path = require('path');

const FOLDERS = [
  'api',
  'app',
  'auth',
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

module.exports = Object.fromEntries(
  FOLDERS.map(name => [`@${name}`, path.join(__dirname, 'src', name)]),
);
