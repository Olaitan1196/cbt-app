import { useEffect, useRef, useState, useCallback } from 'react';
import { InterstitialAd, AdEventType } from 'react-native-google-mobile-ads';
import { INTERSTITIAL_AD_UNIT_ID } from '../constants/adUnits';

/**
 * Loads and shows an interstitial (automatic, full-screen) ad.
 * Unlike the rewarded ad, there's no reward — this is just shown
 * at natural break points for FREE-tier students.
 */
export default function useInterstitialAd() {
  const [isLoaded, setIsLoaded] = useState(false);
  const interstitialRef = useRef(null);
  const onClosedCallbackRef = useRef(null);

  const loadAd = useCallback(() => {
    const interstitial = InterstitialAd.createForAdRequest(INTERSTITIAL_AD_UNIT_ID);
    interstitialRef.current = interstitial;
    setIsLoaded(false);

    const unsubscribeLoaded = interstitial.addAdEventListener(AdEventType.LOADED, () => {
      setIsLoaded(true);
    });

    const unsubscribeClosed = interstitial.addAdEventListener(AdEventType.CLOSED, () => {
      // Ad is used up after showing — load the next one so it's ready for next time.
      setIsLoaded(false);
      const callback = onClosedCallbackRef.current;
      onClosedCallbackRef.current = null;
      loadAd();
      callback?.();
    });

    const unsubscribeError = interstitial.addAdEventListener(AdEventType.ERROR, (error) => {
      console.log('Interstitial ad failed to load:', error);
      setIsLoaded(false);
    });

    interstitial.load();

    return () => {
      unsubscribeLoaded();
      unsubscribeClosed();
      unsubscribeError();
    };
  }, []);

  useEffect(() => {
    const cleanup = loadAd();
    return cleanup;
  }, [loadAd]);

  const show = useCallback((onClosed) => {
    if (interstitialRef.current && isLoaded) {
      onClosedCallbackRef.current = onClosed || null;
      interstitialRef.current.show();
      return true; // ad was shown
    }
    return false; // ad wasn't ready — caller should continue without waiting
  }, [isLoaded]);

  return { isLoaded, show };
}