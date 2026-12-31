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

/** Icons come through components/icons, so there is one list of what the app uses. */
const ICONS = {
  group: ['lucide-react-native', 'lucide-react-native/*', '*.svg'],
  message:
    'Import icons from @components/icons/lucide or @components/icons/lineIcons; add a new one there.',
};

const forbid = (files, group, message, excludedFiles = []) => ({
  files,
  excludedFiles,
  rules: {
    'no-restricted-imports': [
      'error',
      { patterns: [{ group, message }, ICONS] },
    ],
  },
});

module.exports = {
  root: true,
  extends: '@react-native',
  rules: { 'no-restricted-imports': ['error', { patterns: [ICONS] }] },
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
    {
      files: ['src/components/icons/{lucide,lineIcons,appIcons}.ts'],
      rules: { 'no-restricted-imports': 'off' },
    },
  ],
};
