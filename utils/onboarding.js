// This file handles the onboarding flow
// Checking if user is new, saving selections, marking as complete

import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Check if user has completed onboarding
export const hasCompletedOnboarding = async (userId) => {
  try {
    console.log("📝 hasCompletedOnboarding called for:", userId);
    
    // Check AsyncStorage first (faster)
    const cached = await AsyncStorage.getItem(`onboarding_complete_${userId}`);
    console.log("💾 AsyncStorage cached value:", cached);
    
    if (cached !== null) {
      console.log("✅ Returning cached value:", cached === 'true');
      return cached === 'true';
    }

    // Check database
    console.log("🔍 Querying database for student_selections...");
    const { data, error } = await supabase
      .from('student_selections')
      .select('id')
      .eq('user_id', userId)
      .single();

    console.log("📊 Database response:", { data, error });

    if (error && error.code === 'PGRST116') {
      // No record found - not completed
      console.log("❌ No record found - onboarding NOT completed");
      return false;
    }

    if (error) {
      console.error("⚠️ Database error:", error);
      throw error;
    }

    // Record exists - onboarding complete
    console.log("✅ Record found - onboarding completed");
    await AsyncStorage.setItem(`onboarding_complete_${userId}`, 'true');
    return true;
  } catch (error) {
    console.error('🔴 Error checking onboarding status:', error);
    return false;
  }
};

// Save student's exam body and subject selections
export const saveStudentSelections = async (userId, examBody, selectedSubjects) => {
  try {
    if (!userId || !examBody || !selectedSubjects || selectedSubjects.length === 0) {
      throw new Error('Missing required fields: userId, examBody, selectedSubjects');
    }

    // Save to database
    const { data, error } = await supabase
      .from('student_selections')
      .upsert(
        {
          user_id: userId,
          exam_body: examBody,
          selected_subjects: selectedSubjects,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (error) throw error;

    // Also update profiles table
    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        selected_exam_body: examBody,
        selected_subjects: selectedSubjects,
      })
      .eq('id', userId);

    if (profileError) throw profileError;

    // Cache in AsyncStorage
    await AsyncStorage.setItem(`student_selections_${userId}`, JSON.stringify({
      examBody,
      selectedSubjects,
    }));

    return data;
  } catch (error) {
    console.error('Error saving student selections:', error);
    throw error;
  }
};

// Mark onboarding as complete
export const markOnboardingComplete = async (userId) => {
  try {
    await AsyncStorage.setItem(`onboarding_complete_${userId}`, 'true');
  } catch (error) {
    console.error('Error marking onboarding complete:', error);
  }
};

// Get student's current selections
export const getStudentSelections = async (userId) => {
  try {
    // Try AsyncStorage first (faster)
    const cached = await AsyncStorage.getItem(`student_selections_${userId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    // Fallback to database
    const { data, error } = await supabase
      .from('student_selections')
      .select('exam_body, selected_subjects')
      .eq('user_id', userId)
      .single();

    if (error && error.code === 'PGRST116') {
      return null; // No selections made yet
    }

    if (error) throw error;

    // Cache result
    if (data) {
      await AsyncStorage.setItem(`student_selections_${userId}`, JSON.stringify({
        examBody: data.exam_body,
        selectedSubjects: data.selected_subjects,
      }));
    }

    return data ? {
      examBody: data.exam_body,
      selectedSubjects: data.selected_subjects,
    } : null;
  } catch (error) {
    console.error('Error getting student selections:', error);
    return null;
  }
};

// Update student's selections (if they change their mind)
export const updateStudentSelections = async (userId, examBody, selectedSubjects) => {
  try {
    await saveStudentSelections(userId, examBody, selectedSubjects);
    return true;
  } catch (error) {
    console.error('Error updating selections:', error);
    return false;
  }
};

// Clear onboarding cache (for testing or reset)
export const clearOnboardingCache = async (userId) => {
  try {
    await AsyncStorage.removeItem(`onboarding_complete_${userId}`);
    await AsyncStorage.removeItem(`student_selections_${userId}`);
  } catch (error) {
    console.error('Error clearing onboarding cache:', error);
  }
};

// Get subjects available for selected exam body
export const getSubjectsForExamBody = (examBody) => {
  const { SUBJECTS } = require('../constants/subjects');
  
  // Map exam body ID to subject key
  const examBodyMap = {
    jamb: 'JAMB',
    waec: 'WAEC',
    neco: 'NECO',
    nabteb: 'NABTEB',
    post_utme: 'POST_UTME',
  };

  const key = examBodyMap[examBody?.toLowerCase()];
  return key ? SUBJECTS[key] || [] : [];
};

// Validate selected subjects
export const validateSelectedSubjects = (examBody, selectedSubjects) => {
  const availableSubjects = getSubjectsForExamBody(examBody);
  
  if (!Array.isArray(selectedSubjects) || selectedSubjects.length === 0) {
    return { valid: false, error: 'At least one subject must be selected' };
  }

  const invalidSubjects = selectedSubjects.filter(s => !availableSubjects.includes(s));
  
  if (invalidSubjects.length > 0) {
    return { valid: false, error: `Invalid subjects: ${invalidSubjects.join(', ')}` };
  }

  return { valid: true };
};