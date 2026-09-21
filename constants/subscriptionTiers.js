// This file defines all subscription tiers and their features
// Used throughout the app to check what features are available

export const SUBSCRIPTION_TIERS = {
  FREE: {
    name: 'Free',
    price: 0,
    billing: 'Forever',
    features: {
      questions: true,
      practiceMode: true,
      performanceTracking: true,
      competition: true,
      notebook: true,
      aiExplanations: false,
      studyMode: false,
      adaptiveRecommendations: false,
      performancePrediction: false,
      studySchedule: false,
      competitionCoaching: false,
      noAds: false,
    },
    limitations: {
      notebookLimit: 100, // Can save 100 questions max
      explanationsShown: 'Basic only',
      adsShown: true,
    },
  },

  PREMIUM: {
    name: 'Premium',
    price: 2000,
    billing: 'Monthly (₦2,000) or Yearly (₦20,000 - 17% discount)',
    features: {
      questions: true,
      practiceMode: true,
      performanceTracking: true,
      competition: true,
      notebook: true,
      aiExplanations: true,
      studyMode: true,
      adaptiveRecommendations: true,
      performancePrediction: true,
      studySchedule: true,
      competitionCoaching: true,
      noAds: true,
    },
    limitations: {
      notebookLimit: null, // Unlimited
      explanationsShown: 'Full AI explanations',
      adsShown: false,
    },
    renewalReminder: 7, // Days before expiry to show reminder
  },

  LIFETIME: {
    name: 'Lifetime',
    price: 10000,
    billing: 'One-time (₦10,000)',
    features: {
      questions: true,
      practiceMode: true,
      performanceTracking: true,
      competition: true,
      notebook: true,
      aiExplanations: true,
      studyMode: true,
      adaptiveRecommendations: true,
      performancePrediction: true,
      studySchedule: true,
      competitionCoaching: true,
      noAds: true,
    },
    limitations: {
      notebookLimit: null, // Unlimited
      explanationsShown: 'Full AI explanations',
      adsShown: false,
    },
    badge: 'Lifetime Member',
  },
};

// Helper function to check if a feature is available for a tier
export const isFeatureAvailable = (tier, featureName) => {
  if (!SUBSCRIPTION_TIERS[tier]) return false;
  return SUBSCRIPTION_TIERS[tier].features[featureName] === true;
};

// Helper function to get tier details
export const getTierDetails = (tier) => {
  return SUBSCRIPTION_TIERS[tier] || null;
};

// Helper function to check if user should see ads
export const shouldShowAds = (tier) => {
  return tier === 'FREE';
};

// Helper function to get notebook limit
export const getNotebookLimit = (tier) => {
  return SUBSCRIPTION_TIERS[tier]?.limitations?.notebookLimit || 0;
};