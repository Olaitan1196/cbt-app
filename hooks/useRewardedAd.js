import { useEffect, useRef, useState, useCallback } from 'react';
import { RewardedAd, RewardedAdEventType, AdEventType } from 'react-native-google-mobile-ads';
import { REWARDED_AD_UNIT_ID } from '../constants/adUnits';
import { recordAdUnlock } from '../utils/geminiAPI';

/**
 * Loads and shows a rewarded ad. Call show() when the student taps
 * "watch ad to unlock" — onEarned fires only when the SDK confirms
 * the ad was actually watched to completion (the real, unspoofable signal).
 */
export default function useRewardedAd({ studentId, onEarned } = {}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const rewardedRef = useRef(null);
  const onEarnedRef = useRef(onEarned);

  useEffect(() => {
    onEarnedRef.current = onEarned;
  }, [onEarned]);

  const loadAd = useCallback(() => {
    console.log('Requesting rewarded ad with unit ID:', REWARDED_AD_UNIT_ID);
    const rewarded = RewardedAd.createForAdRequest(REWARDED_AD_UNIT_ID);
    rewardedRef.current = rewarded;
    setIsLoaded(false);

    const unsubscribeLoaded = rewarded.addAdEventListener(RewardedAdEventType.LOADED, () => {
      setIsLoaded(true);
    });

    const unsubscribeEarned = rewarded.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      async (reward) => {
        try {
          await recordAdUnlock({ studentId });
        } catch (error) {
          console.log('Failed to record ad unlock on the server:', error);
        }
        onEarnedRef.current?.(reward);
      }
    );

    const unsubscribeClosed = rewarded.addAdEventListener(AdEventType.CLOSED, () => {
      // Ad is used up after showing — load the next one so it's ready immediately.
      setIsLoaded(false);
      loadAd();
    });

    const unsubscribeError = rewarded.addAdEventListener(AdEventType.ERROR, (error) => {
      console.log('Rewarded ad failed to load:', error);
      setIsLoaded(false);
    });

    rewarded.load();

    return () => {
      unsubscribeLoaded();
      unsubscribeEarned();
      unsubscribeClosed();
      unsubscribeError();
    };
 }, [studentId]);

  useEffect(() => {
    const cleanup = loadAd();
    return cleanup;
  }, [loadAd]);

  const show = useCallback(() => {
    if (rewardedRef.current && isLoaded) {
      rewardedRef.current.show();
    }
  }, [isLoaded]);

  return { isLoaded, show };
}