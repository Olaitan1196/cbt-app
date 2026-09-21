// This file defines all possible ad placements in the app
// Each placement has rules for when and where ads appear

export const AD_PLACEMENTS = {
  // Ad shown after every 10 practice questions
  AFTER_PRACTICE: {
    id: 'after_practice',
    name: 'After Practice Session',
    duration: 6,
    minGapMinutes: 10,
    description: 'Interstitial ad between practice sessions',
  },

  // Ad shown before explanation (FREE tier only)
  BEFORE_EXPLANATION: {
    id: 'before_explanation',
    name: 'Before Explanation',
    duration: 3,
    minGapMinutes: 10,
    description: 'Short ad before showing explanation',
    freeOnly: true,
  },

  // Ad on results screen (non-intrusive banner)
  RESULTS_SCREEN: {
    id: 'results_screen',
    name: 'Results Screen Banner',
    duration: 0, // Banner stays, no countdown
    minGapMinutes: 5,
    description: 'Bottom banner ad on results screen',
  },

  // Ad between exam sections (transition)
  BETWEEN_SECTIONS: {
    id: 'between_sections',
    name: 'Section Transition',
    duration: 5,
    minGapMinutes: 20,
    description: 'Transition ad between exam sections',
  },

  // Ad on dashboard when idle (sidebar banner)
  DASHBOARD_IDLE: {
    id: 'dashboard_idle',
    name: 'Dashboard Sidebar',
    duration: 0, // Banner stays
    minGapMinutes: 30,
    description: 'Non-intrusive sidebar banner on dashboard',
  },
};

// Helper to get all placements
export const getAllPlacements = () => {
  return Object.values(AD_PLACEMENTS);
};

// Helper to get placement by ID
export const getPlacementById = (id) => {
  return Object.values(AD_PLACEMENTS).find((p) => p.id === id);
};

// Helper to get free-tier-only placements
export const getFreeOnlyPlacements = () => {
  return Object.values(AD_PLACEMENTS).filter((p) => p.freeOnly === true);
};

// Ad frequency rules
export const AD_FREQUENCY_RULES = {
  maxAdsPerHour: 6, // No more than 6 ads per hour
  minGapBetweenAds: 10, // Minimum 10 minutes between ads
  noAdsFirstSession: true, // Don't show ads in first study session of day
  noAdsDuringExam: true, // No ads during timed competitions
};

// Ad sources (for future integration)
export const AD_NETWORKS = {
  ADMOB: 'admob',
  FACEBOOK: 'facebook_audience_network',
  MOCK: 'mock', // For testing/development
};