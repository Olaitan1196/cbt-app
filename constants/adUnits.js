import { TestIds } from 'react-native-google-mobile-ads';

// ONE SWITCH:
//   true  = Google test ads only (use for Closed Testing: testers can tap safely)
//   false = your real ads (use only for Production)
const USE_TEST_ADS = false;

const REAL_REWARDED_AD_UNIT_ID = 'ca-app-pub-4918925440609379/5018741547';
const REAL_INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-4918925440609379/2882011255';
// You have not created a banner unit in AdMob yet. Create one, paste it here
// BEFORE setting USE_TEST_ADS to false.
const REAL_BANNER_AD_UNIT_ID = 'ca-app-pub-4918925440609379/4388192634';

const useTest = __DEV__ || USE_TEST_ADS;

export const REWARDED_AD_UNIT_ID = useTest ? TestIds.REWARDED : REAL_REWARDED_AD_UNIT_ID;
export const INTERSTITIAL_AD_UNIT_ID = useTest ? TestIds.INTERSTITIAL : REAL_INTERSTITIAL_AD_UNIT_ID;
export const BANNER_AD_UNIT_ID = useTest ? TestIds.BANNER : REAL_BANNER_AD_UNIT_ID;