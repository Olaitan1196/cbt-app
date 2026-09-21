// This file handles all subscription-related logic
// Check tier, verify features, manage expiry dates, etc.

import { supabase } from '../lib/supabase';
import { SUBSCRIPTION_TIERS, isFeatureAvailable } from '../constants/subscriptionTiers';

// Get user's current subscription status
export const getUserSubscription = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('user_subscription')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      // No subscription record yet - they're on FREE tier
      return {
        tier: 'FREE',
        isActive: true,
        subscriptionStart: new Date(),
        subscriptionEnd: null,
      };
    }

    return data;
  } catch (error) {
    console.error('Error fetching subscription:', error);
    return { tier: 'FREE', isActive: true };
  }
};

// Check if user's subscription is active and not expired
export const isSubscriptionActive = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);

    if (subscription.tier === 'FREE') {
      return true; // FREE tier never expires
    }

    if (subscription.tier === 'LIFETIME') {
      return true; // LIFETIME never expires
    }

    // Check if PREMIUM subscription is expired
    if (subscription.subscriptionEnd) {
      const expiryDate = new Date(subscription.subscriptionEnd);
      const now = new Date();
      return now < expiryDate;
    }

    return false;
  } catch (error) {
    console.error('Error checking subscription status:', error);
    return false;
  }
};

// Check if a specific feature is available for user
export const isFeatureAvailableForUser = async (userId, featureName) => {
  try {
    const subscription = await getUserSubscription(userId);

    if (!subscription.isActive) {
      return false; // Subscription not active
    }

    return isFeatureAvailable(subscription.tier, featureName);
  } catch (error) {
    console.error('Error checking feature availability:', error);
    return false;
  }
};

// Get days until subscription expires
export const getDaysUntilExpiry = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);

    if (subscription.tier === 'FREE' || subscription.tier === 'LIFETIME') {
      return null; // Never expires
    }

    if (!subscription.subscriptionEnd) {
      return null;
    }

    const expiryDate = new Date(subscription.subscriptionEnd);
    const now = new Date();
    const daysRemaining = Math.ceil((expiryDate - now) / (1000 * 60 * 60 * 24));

    return daysRemaining > 0 ? daysRemaining : 0;
  } catch (error) {
    console.error('Error calculating expiry days:', error);
    return null;
  }
};

// Check if user should see renewal reminder
export const shouldShowRenewalReminder = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);

    if (subscription.tier !== 'PREMIUM') {
      return false;
    }

    const daysUntilExpiry = await getDaysUntilExpiry(userId);
    const reminderDays = SUBSCRIPTION_TIERS.PREMIUM.renewalReminder || 7;

    return daysUntilExpiry !== null && daysUntilExpiry <= reminderDays && daysUntilExpiry > 0;
  } catch (error) {
    console.error('Error checking renewal reminder:', error);
    return false;
  }
};

// Create new subscription after payment
export const createSubscription = async (userId, tier, paymentReference, amount) => {
  try {
    const now = new Date();
    let subscriptionEnd = null;

    // Calculate expiry date based on tier
    if (tier === 'PREMIUM') {
      subscriptionEnd = new Date(now);
      subscriptionEnd.setMonth(subscriptionEnd.getMonth() + 1); // 1 month
    }
    // LIFETIME has no expiry

    const { data, error } = await supabase.from('user_subscription').insert([
      {
        user_id: userId,
        tier,
        subscription_start: now,
        subscription_end: subscriptionEnd,
        payment_date: now,
        payment_reference: paymentReference,
        amount_paid: amount,
        is_active: true,
      },
    ]);

    if (error) throw error;

    // Also update profiles table with tier
    await supabase.from('profiles').update({ subscription_tier: tier }).eq('id', userId);

    return data;
  } catch (error) {
    console.error('Error creating subscription:', error);
    throw error;
  }
};

// Update subscription after renewal
export const renewSubscription = async (userId, paymentReference, amount) => {
  try {
    const now = new Date();
    const subscriptionEnd = new Date(now);
    subscriptionEnd.setMonth(subscriptionEnd.getMonth() + 1); // 1 month renewal

    const { data, error } = await supabase
      .from('user_subscription')
      .update({
        subscription_start: now,
        subscription_end: subscriptionEnd,
        payment_date: now,
        payment_reference: paymentReference,
        amount_paid: amount,
        is_active: true,
      })
      .eq('user_id', userId);

    if (error) throw error;

    return data;
  } catch (error) {
    console.error('Error renewing subscription:', error);
    throw error;
  }
};

// Cancel subscription (downgrade to FREE)
export const cancelSubscription = async (userId) => {
  try {
    const { data, error } = await supabase
      .from('user_subscription')
      .update({
        tier: 'FREE',
        is_active: false,
        subscription_end: new Date(),
      })
      .eq('user_id', userId);

    if (error) throw error;

    // Update profiles table
    await supabase.from('profiles').update({ subscription_tier: 'FREE' }).eq('id', userId);

    return data;
  } catch (error) {
    console.error('Error canceling subscription:', error);
    throw error;
  }
};

// Get subscription details for UI display
export const getSubscriptionDisplayInfo = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    const tierDetails = SUBSCRIPTION_TIERS[subscription.tier];
    const daysRemaining = await getDaysUntilExpiry(userId);

    return {
      tier: subscription.tier,
      tierName: tierDetails.name,
      price: tierDetails.price,
      daysRemaining,
      isActive: subscription.isActive,
      expiryDate: subscription.subscriptionEnd,
      renewalDue: subscription.tier === 'PREMIUM' ? daysRemaining <= 0 : false,
    };
  } catch (error) {
    console.error('Error getting subscription display info:', error);
    return null;
  }
};