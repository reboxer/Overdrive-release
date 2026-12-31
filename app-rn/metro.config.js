const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const aliases = require('./aliases');

const defaults = getDefaultConfig(__dirname);
const { assetExts, sourceExts } = defaults.resolver;

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  transformer: {
    babelTransformerPath: require.resolve(
      'react-native-svg-transformer/react-native',
    ),
  },
  resolver: {
    assetExts: assetExts.filter(ext => ext !== 'svg'),
    sourceExts: [...sourceExts, 'svg'],
    resolveRequest(context, name, platform) {
      const [first, ...rest] = name.split('/');
      const folder = Object.hasOwn(aliases, first) && aliases[first];
      return context.resolveRequest(
        context,
        folder ? path.join(folder, ...rest) : name,
        platform,
      );
    },
  },
};

module.exports = mergeConfig(defaults, config);
