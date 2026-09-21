import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ════════════════════════════════════════════════════
// EXAM BODIES
// ════════════════════════════════════════════════════

export const getExamBodies = async () => {
  try {
    // Check cache first
    const cached = await AsyncStorage.getItem('exam_bodies_cache');
    if (cached) {
      return JSON.parse(cached);
    }

    // Fetch from Supabase
    const { data, error } = await supabase
      .from('exam_bodies')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) throw error;

    // Cache the result
    await AsyncStorage.setItem('exam_bodies_cache', JSON.stringify(data));
    return data;
  } catch (error) {
    console.error('Error fetching exam bodies:', error);
    return [];
  }
};

export const getExamBodyById = async (examBodyId) => {
  try {
    const { data, error } = await supabase
      .from('exam_bodies')
      .select('*')
      .eq('id', examBodyId)
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error fetching exam body:', error);
    return null;
  }
};

// ════════════════════════════════════════════════════
// SUBJECTS
// ════════════════════════════════════════════════════

export const getSubjectsForExamBody = async (examBodyId) => {
  try {
    // Check cache first
    const cached = await AsyncStorage.getItem(
      `subjects_cache_${examBodyId}`
    );
    if (cached) {
      return JSON.parse(cached);
    }

    // Fetch from Supabase
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .eq('exam_body_id', examBodyId)
      .eq('is_active', true)
      .order('order', { ascending: true });

    if (error) throw error;

    // Cache the result
    await AsyncStorage.setItem(
      `subjects_cache_${examBodyId}`,
      JSON.stringify(data)
    );
    return data;
  } catch (error) {
    console.error(
      `Error fetching subjects for ${examBodyId}:`,
      error
    );
    return [];
  }
};

export const getAllSubjects = async () => {
  try {
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .eq('is_active', true)
      .order('exam_body_id', { ascending: true })
      .order('order', { ascending: true });

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error fetching all subjects:', error);
    return [];
  }
};

// ════════════════════════════════════════════════════
// INSTITUTIONS
// ════════════════════════════════════════════════════

export const getInstitutions = async (category = null) => {
  try {
    // Check cache first
    const cacheKey = category
      ? `institutions_cache_${category}`
      : 'institutions_cache_all';
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    // Build query
    let query = supabase
      .from('institutions')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    // Filter by category if provided
    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;

    if (error) throw error;

    // Cache the result
    await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
    return data;
  } catch (error) {
    console.error('Error fetching institutions:', error);
    return [];
  }
};

export const getInstitutionsByCategory = async (category) => {
  return getInstitutions(category);
};

export const getInstitutionById = async (institutionId) => {
  try {
    const { data, error } = await supabase
      .from('institutions')
      .select('*')
      .eq('id', institutionId)
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Error fetching institution:', error);
    return null;
  }
};

// ════════════════════════════════════════════════════
// CACHE MANAGEMENT
// ════════════════════════════════════════════════════

export const clearDynamicDataCache = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter(
      (key) =>
        key.includes('_cache') &&
        (key.includes('exam_bodies') ||
          key.includes('subjects') ||
          key.includes('institutions'))
    );
    await AsyncStorage.multiRemove(cacheKeys);
    console.log('Dynamic data cache cleared');
  } catch (error) {
    console.error('Error clearing cache:', error);
  }
};

export const refreshDynamicData = async () => {
  try {
    await clearDynamicDataCache();
    await getExamBodies();
    console.log('Dynamic data refreshed');
  } catch (error) {
    console.error('Error refreshing data:', error);
  }
};