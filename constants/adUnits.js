import { TestIds } from 'react-native-google-mobile-ads';

// Your real Rewarded Ad Unit ID from AdMob — only used in production builds.
// Test ID is used automatically during development so no real ad requests
// ever fire from a dev build.
const REAL_REWARDED_AD_UNIT_ID = 'ca-app-pub-4918925440609379/5018741547';

// TODO: replace with your real Interstitial Ad Unit ID once created in AdMob
const REAL_INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-4918925440609379/2882011255';

export const REWARDED_AD_UNIT_ID = __DEV__ ? TestIds.REWARDED : REAL_REWARDED_AD_UNIT_ID;
export const INTERSTITIAL_AD_UNIT_ID = __DEV__ ? TestIds.INTERSTITIAL : REAL_INTERSTITIAL_AD_UNIT_ID;