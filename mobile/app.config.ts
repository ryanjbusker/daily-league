import type { ConfigContext, ExpoConfig } from "expo/config";

const APP_GROUP = "group.com.ryanjbusker.dailyleague";
const BUNDLE_ID = "com.ryanjbusker.dailyleague";
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://daily-league.onrender.com";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Daily League",
  slug: "daily-league",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  scheme: "dailyleague",
  userInterfaceStyle: "dark",
  backgroundColor: "#1a1a1a",
  ios: {
    supportsTablet: false,
    bundleIdentifier: BUNDLE_ID,
    buildNumber: "10",
    deploymentTarget: "16.4",
    usesAppleSignIn: false,
    infoPlist: {
      AppGroup: APP_GROUP,
      AppGroupIdentifier: APP_GROUP,
      CFBundleDisplayName: "Daily League",
      ITSAppUsesNonExemptEncryption: false,
    },
    entitlements: {
      "com.apple.security.application-groups": [APP_GROUP],
    },
    privacyManifests: {
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType:
            "NSPrivacyAccessedAPICategoryFileTimestamp",
          NSPrivacyAccessedAPITypeReasons: ["C617.1"],
        },
        {
          NSPrivacyAccessedAPIType:
            "NSPrivacyAccessedAPICategoryUserDefaults",
          NSPrivacyAccessedAPITypeReasons: ["CA92.1"],
        },
      ],
    },
    config: {
      usesNonExemptEncryption: false,
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
      backgroundColor: "#1a1a1a",
    },
    package: "com.ryanjbusker.dailyleague",
  },
  web: {
    favicon: "./assets/favicon.png",
    bundler: "metro",
  },
  plugins: [
    // FIRST so it runs LAST (Expo applies plugins in reverse order) and
    // overrides expo-share-extension's hardcoded 15.1 deployment target.
    "./plugins/withShareExtensionDeploymentTarget",
    "expo-router",
    "expo-secure-store",
    "expo-web-browser",
    "expo-font",
    [
      "expo-splash-screen",
      {
        backgroundColor: "#1a1a1a",
        image: "./assets/splash-icon.png",
        imageWidth: 200,
      },
    ],
    [
      "expo-share-extension",
      {
        activationRules: [
          { type: "text" },
          { type: "image", max: 3 },
          { type: "url", max: 1 },
        ],
        // Safari / in-app browser webpage shares need this to enable
        // NSExtensionActivationSupportsWebPageWithMaxCount and to extract
        // title/url/selection into preprocessingResults.
        preprocessingFile: "./preprocessing.js",
        // Fully opaque so the sheet never flashes system-white behind RN.
        backgroundColor: {
          red: 26,
          green: 26,
          blue: 26,
          alpha: 1,
        },
        height: 360,
        excludedPackages: [
          "expo-dev-client",
          "expo-splash-screen",
          "expo-updates",
          "expo-font",
          "expo-router",
          // Keychain from the extension (without a shared access group) is a
          // common blank-screen crash; we read the App Group token file instead.
          "expo-secure-store",
          "expo-web-browser",
        ],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    apiBaseUrl: API_BASE_URL,
    appGroup: APP_GROUP,
    eas: {
      projectId:
        process.env.EAS_PROJECT_ID ?? "45c9a4a6-36dd-4099-a057-c3f9067e1956",
    },
  },
  owner: process.env.EXPO_OWNER ?? "ryanbusker",
});
