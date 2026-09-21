// API configuration - only PUBLIC keys here
// Secret keys (Gemini, Paystack) are ONLY on Supabase, accessed via Edge Functions

import Constants from 'expo-constants';

// Get public keys from .env file
const ENV = Constants.expoConfig?.extra || {};

// Supabase configuration (public keys - safe to expose)
export const SUPABASE_URL = ENV.SUPABASE_URL || 'https://zvixygkrmdgsruckoxvd.supabase.co';
export const SUPABASE_ANON_KEY = ENV.SUPABASE_ANON_KEY || 'YOUR_ANON_KEY_HERE';

// Gemini API - NOT stored here (secret key is on Supabase only)
// The app calls edge functions instead
export const GEMINI_ENDPOINT = `${SUPABASE_URL}/functions/v1`;

// Paystack configuration (public key only - secret key is on Supabase)
export const PAYSTACK_PUBLIC_KEY = ENV.PAYSTACK_PUBLIC_KEY || 'YOUR_PAYSTACK_PUBLIC_KEY_HERE';
export const PAYSTACK_BASE_URL = 'https://api.paystack.co';

// API timeout (milliseconds)
export const API_TIMEOUT = 30000;

// App version
export const APP_VERSION = '1.0.0';

console.log('API Configuration Loaded:', {
  supabaseUrl: SUPABASE_URL,
  paystackPublicKey: PAYSTACK_PUBLIC_KEY ? '***' : 'Not set',
  geminiEndpoint: GEMINI_ENDPOINT,
});