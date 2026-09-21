// This file manages the ads framework
// Tracks impressions, determines placement, checks frequency rules

import { supabase } from '../lib/supabase';
import { AD_PLACEMENTS, AD_FREQUENCY_RULES } from '../constants/adPlacements';
import { getUserSubscription } from './subscription';

// Check if user should see ads (only FREE tier)
export const shouldShowAds = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    return subscription.tier === 'FREE';
  } catch (error) {
    console.error('Error checking if should show ads:', error);
    return false;
  }
};

// Check if enough time has passed since last ad
export const hasMinimumGapPassed = async (userId, placementId) => {
  try {
    const placement = AD_PLACEMENTS[Object.keys(AD_PLACEMENTS).find(k => AD_PLACEMENTS[k].id === placementId)];
    
    if (!placement) return true;

    const { data, error } = await supabase
      .from('ad_impressions')
      .select('timestamp')
      .eq('user_id', userId)
      .eq('placement', placementId)
      .order('timestamp', { ascending: false })
      .limit(1);

    if (error || !data || data.length === 0) {
      return true; // No previous ad, so minimum gap has passed
    }

    const lastAdTime = new Date(data[0].timestamp);
    const now = new Date();
    const minutesPassed = (now - lastAdTime) / (1000 * 60);

    return minutesPassed >= placement.minGapMinutes;
  } catch (error) {
    console.error('Error checking minimum gap:', error);
    return true; // Default to allow ad
  }
};

// Check daily ad frequency limit
export const hasNotExceededDailyLimit = async (userId) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('ad_impressions')
      .select('id')
      .eq('user_id', userId)
      .gte('timestamp', today.toISOString());

    if (error) throw error;

    const adCount = data?.length || 0;
    return adCount < AD_FREQUENCY_RULES.maxAdsPerHour;
  } catch (error) {
    console.error('Error checking daily limit:', error);
    return true; // Default to allow ad
  }
};

// Determine if ad should be shown at this placement
export const shouldShowAdAtPlacement = async (userId, placementId) => {
  try {
    // Check if user should see ads at all
    const canSeeAds = await shouldShowAds(userId);
    if (!canSeeAds) return false;

    // Check minimum gap between ads
    const hasGap = await hasMinimumGapPassed(userId, placementId);
    if (!hasGap) return false;

    // Check daily frequency limit
    const notExceeded = await hasNotExceededDailyLimit(userId);
    if (!notExceeded) return false;

    return true;
  } catch (error) {
    console.error('Error determining if should show ad:', error);
    return false;
  }
};

// Record ad impression (track that an ad was shown)
export const recordAdImpression = async (userId, adType, placement) => {
  try {
    const { data, error } = await supabase.from('ad_impressions').insert([
      {
        user_id: userId,
        ad_type: adType,
        placement,
        clicked: false,
        timestamp: new Date().toISOString(),
      },
    ]);

    if (error) throw error;

    return data;
  } catch (error) {
    console.error('Error recording ad impression:', error);
  }
};

// Record ad click
export const recordAdClick = async (impressionId) => {
  try {
    const { data, error } = await supabase
      .from('ad_impressions')
      .update({
        clicked: true,
        clicked_at: new Date().toISOString(),
      })
      .eq('id', impressionId);

    if (error) throw error;

    return data;
  } catch (error) {
    console.error('Error recording ad click:', error);
  }
};

// Get ad placement details
export const getPlacementDetails = (placementId) => {
  const placement = Object.values(AD_PLACEMENTS).find(p => p.id === placementId);
  return placement || null;
};

// Get all available placements for FREE tier
export const getAvailablePlacements = () => {
  return Object.values(AD_PLACEMENTS);
};

// Get today's ad stats
export const getTodayAdStats = async (userId) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('ad_impressions')
      .select('*')
      .eq('user_id', userId)
      .gte('timestamp', today.toISOString());

    if (error) throw error;

    const impressions = data || [];
    const clicks = impressions.filter(ad => ad.clicked).length;

    return {
      totalImpressions: impressions.length,
      totalClicks: clicks,
      clickThroughRate: impressions.length > 0 ? (clicks / impressions.length) * 100 : 0,
    };
  } catch (error) {
    console.error('Error getting ad stats:', error);
    return null;
  }
};

// Check if this is first study session of day (no ads)
export const isFirstStudySessionOfDay = async (userId) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('study_sessions')
      .select('id')
      .eq('user_id', userId)
      .gte('created_at', today.toISOString())
      .limit(1);

    if (error) throw error;

    // If no study sessions today, this is the first one
    return (!data || data.length === 0);
  } catch (error) {
    console.error('Error checking first study session:', error);
    return false;
  }
};