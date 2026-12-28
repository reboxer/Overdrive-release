module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // @formatjs/intl-pluralrules is written with these.
    '@babel/plugin-transform-class-static-block',
    // Must be the last one: moves animation code to the UI thread (react-native-reanimated).
    'react-native-worklets/plugin',
  ],
};
