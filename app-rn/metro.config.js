const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const aliases = require('./aliases');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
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

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
