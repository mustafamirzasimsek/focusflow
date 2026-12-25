/**
 * Dynamic Expo config wrapper around app.json.
 * Sets experiments.baseUrl ONLY during GitHub Pages static web exports
 * so local development (Expo Go, tunnel, localhost web) remains unaffected.
 */
module.exports = ({ config }) => {
  const browserKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (browserKey && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(browserKey)) {
    // Never include the supplied value in output: this can run in CI.
    throw new Error('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY must contain a Supabase publishable key.');
  }

  const nativeAppId = (kind, value, current) => {
    if (!value) return current;
    if (!/^[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*){2,}$/.test(value)) {
      throw new Error(`${kind} must be a reverse-DNS application identifier.`);
    }
    return value;
  };
  const iosBundleIdentifier = nativeAppId('BUTINO_IOS_BUNDLE_ID', process.env.BUTINO_IOS_BUNDLE_ID, config.ios?.bundleIdentifier);
  const androidPackage = nativeAppId('BUTINO_ANDROID_PACKAGE', process.env.BUTINO_ANDROID_PACKAGE, config.android?.package);
  if (iosBundleIdentifier) {
    config = {
      ...config,
      ios: { ...config.ios, bundleIdentifier: iosBundleIdentifier },
      // The Lock Screen countdown lives in an extension whose own identifier comes from the app's.
      // Without one the plugin fails, and Expo reads the plugins for a web export too.
      plugins: [
        ...(config.plugins ?? []),
        ['expo-widgets', { widgets: [], enablePushNotifications: false, frequentUpdates: false }],
      ],
    };
  }
  if (androidPackage) config = { ...config, android: { ...config.android, package: androidPackage } };
  const isGitHubPages = process.env.GITHUB_PAGES === 'true';

  if (!isGitHubPages) {
    return config;
  }

  return {
    ...config,
    experiments: {
      ...config.experiments,
      baseUrl: '/focusflow',
    },
  };
};
