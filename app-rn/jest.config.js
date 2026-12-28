const aliases = require('./aliases');

module.exports = {
  preset: '@react-native/jest-preset',
  // "./Foo" is the car's Foo.android, as in the app.
  haste: { defaultPlatform: 'android', platforms: ['android', 'web'] },
  setupFiles: ['./jest.setup.js'],
  // These packages ship untranslated code.
  transformIgnorePatterns: [
    'node_modules/(?!(@formatjs|@react-native|react-native|@react-navigation|lucide-react-native|react-native-[^/]+)/)',
  ],
  testMatch: ['<rootDir>/src/**/*.test.[jt]s?(x)'],
  moduleNameMapper: Object.fromEntries(
    Object.keys(aliases).map(name => [
      `^${name}(/.*)?$`,
      `<rootDir>/src/${name.slice(1)}$1`,
    ]),
  ),
};
