const SHARED = [
  'api',
  'auth',
  'components',
  'features',
  'hooks',
  'i18n',
  'lib',
  'platform',
  'theme',
];

const forbid = (files, group, message, excludedFiles = []) => ({
  files,
  excludedFiles,
  rules: {
    'no-restricted-imports': ['error', { patterns: [{ group, message }] }],
  },
});

module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    // React Native's own list ends at .ts and .tsx.
    { files: ['*.mts'], parser: '@typescript-eslint/parser' },
    // Inside a page the paths are relative, so "@pages" there is another page.
    forbid(
      ['src/pages/**'],
      ['@pages/*'],
      'A page does not use another page: move what both need to features, components, hooks or lib.',
      // Settings shows whole pages as its sections.
      ['src/pages/settings/SettingsScreen.*'],
    ),
    forbid(
      SHARED.map(name => `src/${name}/**`),
      ['@pages/*', '@app/*'],
      'Shared code does not depend on a page or on the shell.',
    ),
  ],
};
