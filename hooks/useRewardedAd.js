import { useEffect, useRef, useState, useCallback } from 'react';
import { Alert } from 'react-native';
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
  const cleanupRef = useRef(null);
  const retryTimerRef = useRef(null);
  const retryCountRef = useRef(0);

  useEffect(() => {
    onEarnedRef.current = onEarned;
  }, [onEarned]);

  const loadAd = useCallback(() => {
    console.log('Requesting rewarded ad with unit ID:', REWARDED_AD_UNIT_ID);
    cleanupRef.current?.(); // remove the previous ad's listeners
    clearTimeout(retryTimerRef.current);
    const rewarded = RewardedAd.createForAdRequest(REWARDED_AD_UNIT_ID);
    rewardedRef.current = rewarded;
    setIsLoaded(false);

    const unsubscribeLoaded = rewarded.addAdEventListener(RewardedAdEventType.LOADED, () => {
      retryCountRef.current = 0;
      setIsLoaded(true);
    });

    const unsubscribeEarned = rewarded.addAdEventListener(
      RewardedAdEventType.EARNED_REWARD,
      async (reward) => {
        const saveUnlock = async () => {
          try {
            await recordAdUnlock({ studentId });
            onEarnedRef.current?.(reward);
          } catch (error) {
            console.log('Failed to record ad unlock on the server:', error);
            Alert.alert(
              'Unlock not saved',
              'Check your internet connection, then tap Try again. No need to watch another ad.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Try again', onPress: saveUnlock },
              ]
            );
          }
        };

        await saveUnlock();
      }
    );

    const unsubscribeClosed = rewarded.addAdEventListener(AdEventType.CLOSED, () => {
      // Ad is used up after showing, so load the next one.
      setIsLoaded(false);
      loadAd();
    });

    const unsubscribeError = rewarded.addAdEventListener(AdEventType.ERROR, (error) => {
      console.log('Rewarded ad failed to load:', error);
      setIsLoaded(false);

      if (retryCountRef.current < 5) {
        const delay = Math.min(5000 * 2 ** retryCountRef.current, 60000);
        retryCountRef.current += 1;
        retryTimerRef.current = setTimeout(loadAd, delay);
      }
    });

    cleanupRef.current = () => {
      unsubscribeLoaded();
      unsubscribeEarned();
      unsubscribeClosed();
      unsubscribeError();
    };

    rewarded.load();
  }, [studentId]);

  useEffect(() => {
    retryCountRef.current = 0;
    loadAd();
    return () => {
      clearTimeout(retryTimerRef.current);
      cleanupRef.current?.();
    };
  }, [loadAd]);

  const show = useCallback(() => {
    if (rewardedRef.current && isLoaded) {
      rewardedRef.current.show();
    }
  }, [isLoaded]);

  return { isLoaded, show };
}