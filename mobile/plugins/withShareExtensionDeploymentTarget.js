const {
  withXcodeProject,
  IOSConfig,
} = require("expo/config-plugins");

const SHARE_EXTENSION_TARGET = "DailyLeagueShareExtension";

/**
 * expo-share-extension hardcodes IPHONEOS_DEPLOYMENT_TARGET=15.1 on the
 * extension target. Expo modules (e.g. ExpoDomWebView) require 16.4+.
 * This plugin runs after expo-share-extension (listed first in plugins —
 * Expo applies them in reverse order) and bumps the extension configs.
 */
function withShareExtensionDeploymentTarget(config) {
  const deploymentTarget = config.ios?.deploymentTarget ?? "16.4";

  return withXcodeProject(config, (config) => {
    const project = config.modResults;
    const [, nativeTarget] = IOSConfig.Target.findNativeTargetByName(
      project,
      SHARE_EXTENSION_TARGET,
    );
    const configs = IOSConfig.XcodeUtils.getBuildConfigurationsForListId(
      project,
      nativeTarget.buildConfigurationList,
    );
    for (const [, buildConfig] of configs) {
      buildConfig.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = deploymentTarget;
    }
    return config;
  });
}

module.exports = withShareExtensionDeploymentTarget;
