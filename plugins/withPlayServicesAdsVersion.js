const { withProjectBuildGradle } = require('@expo/config-plugins');

// Forces a play-services-ads version that's new enough to have the
// AgeRestrictedTreatment API this library's code needs, but old enough
// to not require Kotlin 2.3 (which our toolchain can't fully read yet).
module.exports = function withPlayServicesAdsVersion(config) {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language === 'groovy') {
      const forceBlock = `
allprojects {
  configurations.all {
    resolutionStrategy {
      force 'com.google.android.gms:play-services-ads:25.3.0'
      force 'com.google.android.gms:play-services-ads-lite:25.3.0'
    }
  }
}
`;
      // Remove any previous force block for this dependency before adding the new one
      config.modResults.contents = config.modResults.contents.replace(
        /\nallprojects \{\s*\n\s*configurations\.all \{\s*\n\s*resolutionStrategy \{\s*\n\s*force 'com\.google\.android\.gms:play-services-ads:[^\n]*\n\s*force 'com\.google\.android\.gms:play-services-ads-lite:[^\n]*\n\s*\}\s*\n\s*\}\s*\n\}\n/g,
        ''
      );
      config.modResults.contents += forceBlock;
    }
    return config;
  });
};