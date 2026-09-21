import { useEffect, useState } from 'react';
import { getUserSubscription } from '../utils/subscription';

// Tells a screen whether the current student is on the FREE tier,
// using the same subscription check the rest of the app already uses.
export default function useIsFreeTier(studentId) {
  const [isFreeTier, setIsFreeTier] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const checkTier = async () => {
      if (!studentId) {
        if (isMounted) {
          setIsFreeTier(false);
          setIsLoading(false);
        }
        return;
      }

      try {
        const subscription = await getUserSubscription(studentId);
        if (isMounted) {
          setIsFreeTier(subscription.tier === 'FREE');
          setIsLoading(false);
        }
      } catch (error) {
        console.log('Failed to check subscription tier:', error);
        if (isMounted) {
          setIsFreeTier(false);
          setIsLoading(false);
        }
      }
    };

    checkTier();

    return () => {
      isMounted = false;
    };
  }, [studentId]);

  return { isFreeTier, isLoading };
}