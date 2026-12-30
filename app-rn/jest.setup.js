// The car's own modules, as far as the tests need them.
const { NativeModules } = require('react-native');

NativeModules.OverDriveAppearance = {
  locale: () => 'en',
  read: () => ({ newInterface: false, advanced: false }),
};
NativeModules.OverDriveSession = {
  token: jest.fn(async renew => (renew ? 'second' : 'first')),
};
NativeModules.OverDriveStorage = {
  values: {},
  set: jest.fn(),
  remove: jest.fn(),
};
NativeModules.OverDriveToast = { show: jest.fn() };
