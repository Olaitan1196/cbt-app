// This file handles dashboard personalization
// Fetch only the data relevant to user's selected exam body and subjects

import { supabase } from '../lib/supabase';
import { getStudentSelections } from './onboarding';

// Get student's selected subjects
export const getStudentSubjects = async (userId) => {
  try {
    const selections = await getStudentSelections(userId);
    return selections?.selectedSubjects || [];
  } catch (error) {
    console.error('Error getting student subjects:', error);
    return [];
  }
};

// Get student's selected exam body
export const getStudentExamBody = async (userId) => {
  try {
    const selections = await getStudentSelections(userId);
    return selections?.examBody || null;
  } catch (error) {
    console.error('Error getting exam body:', error);
    return null;
  }
};

// Get performance data for ONLY student's selected subjects
export const getPersonalizedPerformance = async (userId) => {
  try {
    const selectedSubjects = await getStudentSubjects(userId);

    if (selectedSubjects.length === 0) {
      return null; // No subjects selected yet
    }

    // Fetch performance data from local database or Supabase
    // This would depend on your performance tracking implementation
    // For now, returning the structure
    return {
      selectedSubjects,
      overallAccuracy: 0, // Calculate from questions answered
      subjectPerformance: selectedSubjects.map(subject => ({
        subject,
        accuracy: 0,
        questionsAnswered: 0,
        correctCount: 0,
      })),
    };
  } catch (error) {
    console.error('Error getting personalized performance:', error);
    return null;
  }
};

// Get questions filtered by selected subjects
export const getFilteredQuestions = async (userId, limit = 10) => {
  try {
    const selectedSubjects = await getStudentSubjects(userId);

    if (selectedSubjects.length === 0) {
      return []; // No subjects selected
    }

    // Fetch questions only for selected subjects
    const { data, error } = await supabase
      .from('questions')
      .select('*')
      .in('subject', selectedSubjects)
      .limit(limit);

    if (error) throw error;

    return data || [];
  } catch (error) {
    console.error('Error getting filtered questions:', error);
    return [];
  }
};

// Get recent activity for selected exam body only
export const getRecentActivity = async (userId, days = 7) => {
  try {
    const examBody = await getStudentExamBody(userId);
    const selectedSubjects = await getStudentSubjects(userId);

    if (!examBody || selectedSubjects.length === 0) {
      return []; // No selections made
    }

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Fetch recent study sessions for selected subjects
    const { data, error } = await supabase
      .from('study_sessions')
      .select('*')
      .eq('user_id', userId)
      .in('subject', selectedSubjects)
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    return data || [];
  } catch (error) {
    console.error('Error getting recent activity:', error);
    return [];
  }
};

// Get dashboard quick stats
export const getDashboardStats = async (userId) => {
  try {
    const selectedSubjects = await getStudentSubjects(userId);
    const examBody = await getStudentExamBody(userId);

    if (!examBody || selectedSubjects.length === 0) {
      return {
        examBody: null,
        subjectsCount: 0,
        totalQuestionsAnswered: 0,
        averageAccuracy: 0,
        currentStreak: 0,
      };
    }

    // Get today's study sessions
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: todaySessions, error: sessionsError } = await supabase
      .from('study_sessions')
      .select('accuracy, questions_asked')
      .eq('user_id', userId)
      .in('subject', selectedSubjects)
      .gte('created_at', today.toISOString());

    if (sessionsError) throw sessionsError;

    const sessions = todaySessions || [];
    const totalQuestions = sessions.reduce((sum, s) => sum + (s.questions_asked || 0), 0);
    const avgAccuracy = sessions.length > 0
      ? sessions.reduce((sum, s) => sum + (s.accuracy || 0), 0) / sessions.length
      : 0;

    return {
      examBody,
      subjectsCount: selectedSubjects.length,
      totalQuestionsAnswered: totalQuestions,
      averageAccuracy: Math.round(avgAccuracy),
      currentStreak: sessions.length > 0 ? 1 : 0, // Simplified
      lastStudyTime: sessions.length > 0 ? sessions[0].ended_at : null,
    };
  } catch (error) {
    console.error('Error getting dashboard stats:', error);
    return null;
  }
};

// Get suggested topics for next study (based on performance)
export const getSuggestedTopics = async (userId) => {
  try {
    const selectedSubjects = await getStudentSubjects(userId);

    if (selectedSubjects.length === 0) {
      return []; // No subjects selected
    }

    // Get questions from weak subjects/topics
    // This is simplified - in production you'd analyze performance data
    const { data, error } = await supabase
      .from('questions')
      .select('subject, topic')
      .in('subject', selectedSubjects)
      .limit(5)
      .order('id', { ascending: false });

    if (error) throw error;

    return data || [];
  } catch (error) {
    console.error('Error getting suggested topics:', error);
    return [];
  }
};

// Clear dashboard cache (if needed)
export const clearDashboardCache = async (userId) => {
  // Implement if using AsyncStorage caching
  // await AsyncStorage.removeItem(`dashboard_${userId}`);
};