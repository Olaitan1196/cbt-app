import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../constants/api';
import { supabase } from '../lib/supabase';
import { getDb } from '../database/localCache';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ════════════════════════════════════════════════════
// FETCH QUESTIONS FOR STUDY MODE
// ════════════════════════════════════════════════════

export const getStudyModeQuestions = async (
  examBody,
  subject,
  topic,
  questionCount,
  yearFrom = null,
  yearTo = null,
  institution = null
) => {
  try {
    const db = await getDb();
    let query = `SELECT * FROM questions WHERE exam_body = ? AND subject = ?`;
    let params = [examBody, subject];

    // Filter by topic if provided
    if (topic) {
      query += ` AND topic = ?`;
      params.push(topic);
    }

    // Filter by institution if POST_UTME
    if (examBody === 'POST_UTME' && institution) {
      query += ` AND institution_id = ?`;
      params.push(institution.id);
    }

    // Filter by year range if provided
    if (yearFrom && yearTo) {
      query += ` AND year BETWEEN ? AND ?`;
      params.push(yearFrom, yearTo);
    }

    // Limit and randomize
    query += ` ORDER BY RANDOM() LIMIT ?`;
    params.push(questionCount);

    const questions = db.getAllSync(query, params);
    return questions;
  } catch (error) {
    console.error('Error fetching study questions:', error);
    return [];
  }
};

//// ════════════════════════════════════════════════════
// GET STUDY EXPLANATION (cache check — both variants)
// ════════════════════════════════════════════════════

export const getStudyExplanation = async (questionId) => {
  try {
    const cached = await AsyncStorage.getItem(`study_exp_${questionId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    const { data, error } = await supabase
      .from('study_explanations')
      .select('*')
      .eq('question_id', questionId)
      .single();

    if (error && error.code === 'PGRST116') {
      return null;
    }

    if (error) throw error;

    if (data) {
      await AsyncStorage.setItem(
        `study_exp_${questionId}`,
        JSON.stringify(data)
      );
    }

    return data;
  } catch (error) {
    console.error('Error fetching study explanation:', error);
    return null;
  }
};

// ════════════════════════════════════════════════════
// GENERATE STUDY EXPLANATION VIA EDGE FUNCTION (both variants, one call)
// ════════════════════════════════════════════════════

export const generateStudyExplanation = async (
  questionId,
  questionText,
  optionA,
  optionB,
  optionC,
  optionD,
  optionE,
  correctOption,
  studentId
) => {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/generate-study-explanation`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          questionId,
          questionText,
          optionA,
          optionB,
          optionC,
          optionD,
          optionE,
          correctOption,
          studentId,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Edge Function error: ${response.status}`);
    }

    const data = await response.json();

    if (data.success && data.full_explanation && data.light_explanation) {
      const record = {
        question_id: questionId,
        ai_explanation: data.full_explanation,
        light_explanation: data.light_explanation,
      };

      await AsyncStorage.setItem(
        `study_exp_${questionId}`,
        JSON.stringify(record)
      );

      return record;
    }

    throw new Error('Failed to generate explanation');
  } catch (error) {
    console.error('Error generating study explanation:', error);
    return null;
  }
};

// ════════════════════════════════════════════════════
// GET OR GENERATE EXPLANATION — returns the version matching
// whether the student answered correctly or not
// ════════════════════════════════════════════════════

export const getOrGenerateExplanation = async (
  questionId,
  questionText,
  optionA,
  optionB,
  optionC,
  optionD,
  optionE,
  correctOption,
  wasCorrect,
  studentId
) => {
  try {
    let record = await getStudyExplanation(questionId);

    if (!record || !record.ai_explanation || !record.light_explanation) {
      record = await generateStudyExplanation(
        questionId,
        questionText,
        optionA,
        optionB,
        optionC,
        optionD,
        optionE,
        correctOption,
        studentId
      );
    }

    if (!record) return null;

    return wasCorrect ? record.light_explanation : record.ai_explanation;
  } catch (error) {
    console.error('Error in getOrGenerateExplanation:', error);
    return null;
  }
};

// ════════════════════════════════════════════════════
// SAVE STUDY SESSION
// ════════════════════════════════════════════════════

export const saveStudySession = async (
  studentId,
  examBody,
  subject,
  topic,
  totalQuestions,
  correctAnswers,
  timeStarted,
  timeEnded
) => {
  try {
    const db = await getDb();
    const scorePercentage = (correctAnswers / totalQuestions) * 100;
    const dateTaken = new Date().toISOString().split('T')[0];
    const timeTaken = Math.round((timeEnded - timeStarted) / 1000 / 60); // minutes

    db.runSync(
      `INSERT INTO sessions 
       (student_id, exam_body, subject, topic, date_taken, total_questions, 
        correct_answers, score_percentage)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        studentId,
        examBody,
        subject,
        topic || null,
        dateTaken,
        totalQuestions,
        correctAnswers,
        scorePercentage,
      ]
    );

    return {
      scorePercentage,
      timeTaken,
      correctAnswers,
      totalQuestions,
    };
  } catch (error) {
    console.error('Error saving study session:', error);
    return null;
  }
};

// ════════════════════════════════════════════════════
// FIND STUDENT'S WEAKEST SUBJECT + TOPIC
// (used by Master Ajasa to pick where to focus)
// ════════════════════════════════════════════════════

export const getWeakestArea = async (studentId, minSessionsForTopicLevel = 2) => {
  try {
    const db = await getDb();

    // Try topic-level first (needs sessions that actually have a topic recorded)
    const topicRows = db.getAllSync(
      `SELECT subject, topic, COUNT(*) as attempts, AVG(score_percentage) as avg_score
       FROM sessions
       WHERE student_id = ? AND topic IS NOT NULL
       GROUP BY subject, topic
       ORDER BY avg_score ASC`,
      [studentId]
    );

    if (topicRows.length >= minSessionsForTopicLevel) {
      const weakest = topicRows[0];
      return {
        level: 'topic',
        subject: weakest.subject,
        topic: weakest.topic,
        averageScore: Math.round(weakest.avg_score),
        attempts: weakest.attempts,
      };
    }

    // Fallback: subject-level only (not enough topic history yet)
    const subjectRows = db.getAllSync(
      `SELECT subject, COUNT(*) as attempts, AVG(score_percentage) as avg_score
       FROM sessions
       WHERE student_id = ?
       GROUP BY subject
       ORDER BY avg_score ASC`,
      [studentId]
    );

    if (subjectRows.length > 0) {
      const weakest = subjectRows[0];
      return {
        level: 'subject',
        subject: weakest.subject,
        topic: null, // Master Ajasa should ask the student to pick a topic
        averageScore: Math.round(weakest.avg_score),
        attempts: weakest.attempts,
      };
    }

    // No history at all — brand new student
    return null;
  } catch (error) {
    console.error('Error finding weakest area:', error);
    return null;
  }
};

// ════════════════════════════════════════════════════
// PERFORMANCE SUMMARY FOR AI STUDY GUIDANCE
// ════════════════════════════════════════════════════

export const getPerformanceSummaryForGuidance = async (studentId) => {
  try {
    const db = await getDb();

    const topicRows = db.getAllSync(
      `SELECT subject, topic, COUNT(*) as attempts,
              AVG(score_percentage) as avg_score, MAX(date_taken) as last_practiced
       FROM sessions
       WHERE student_id = ? AND topic IS NOT NULL
       GROUP BY subject, topic`,
      [studentId]
    );

    const overall = db.getFirstSync(
      `SELECT COUNT(*) as total_sessions, AVG(score_percentage) as avg_score
       FROM sessions WHERE student_id = ?`,
      [studentId]
    );

    const today = new Date();

    const topics = topicRows.map((row) => {
      const lastDate = new Date(row.last_practiced);
      const daysSincePracticed = Math.floor(
        (today - lastDate) / (1000 * 60 * 60 * 24)
      );
      return {
        subject: row.subject,
        topic: row.topic,
        attempts: row.attempts,
        averageScore: Math.round(row.avg_score),
        daysSincePracticed,
      };
    });

    return {
      topics,
      overallAverage: Math.round(overall?.avg_score || 0),
      totalSessions: overall?.total_sessions || 0,
    };
  } catch (error) {
    console.error('Error building performance summary:', error);
    return { topics: [], overallAverage: 0, totalSessions: 0 };
  }
};

// ════════════════════════════════════════════════════
// ANALYZE PERFORMANCE & GET TIPS
// ════════════════════════════════════════════════════

export const getStudyTips = (scorePercentage, totalQuestions, wrongCount) => {
  const tips = [];

  if (scorePercentage >= 80) {
    tips.push('🎉 Excellent performance! You have a strong grasp of this topic.');
    tips.push('💡 Try more challenging topics to further improve.');
  } else if (scorePercentage >= 60) {
    tips.push('✅ Good progress! You\'re on the right track.');
    tips.push('📚 Review the explanations for wrong answers to solidify your understanding.');
    tips.push('🔄 Practice this topic more to improve your score.');
  } else if (scorePercentage >= 40) {
    tips.push('⚠️ You need more practice on this topic.');
    tips.push('📖 Study the concept behind the questions before attempting again.');
    tips.push('💪 Keep practicing! Consistency is key.');
  } else {
    tips.push('❌ This topic needs significant review.');
    tips.push('📝 Go back and study the fundamental concepts.');
    tips.push('🎯 Take this test again after reviewing the material.');
  }

  tips.push(`📊 You got ${totalQuestions - wrongCount} out of ${totalQuestions} questions correct.`);

  return tips;
};

// ════════════════════════════════════════════════════
// CLEAR STUDY EXPLANATION CACHE
// ════════════════════════════════════════════════════

export const clearStudyExplanationCache = async () => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const explanationKeys = keys.filter((key) => key.startsWith('study_exp_'));
    await AsyncStorage.multiRemove(explanationKeys);
    console.log('Study explanation cache cleared');
  } catch (error) {
    console.error('Error clearing cache:', error);
  }
};

// ════════════════════════════════════════════════════
// RECENT PRACTICE DATA FOR SCORE PREDICTION
// (last 50 sessions, most recent first)
// ════════════════════════════════════════════════════

export const getPracticeDataForPrediction = async (studentId, examBody) => {
  try {
    const db = await getDb();

    const rows = db.getAllSync(
      `SELECT subject, topic, date_taken, total_questions,
              correct_answers, score_percentage
       FROM sessions
       WHERE student_id = ? AND exam_body = ?
       ORDER BY date_taken DESC
       LIMIT 50`,
      [studentId, examBody]
    );

    return rows.map((row) => ({
      subject: row.subject,
      topic: row.topic,
      date: row.date_taken,
      totalQuestions: row.total_questions,
      correctAnswers: row.correct_answers,
      scorePercentage: Math.round(row.score_percentage),
    }));
  } catch (error) {
    console.error('Error building practice data for prediction:', error);
    return [];
  }
};

// ════════════════════════════════════════════════════
// DOWNLOADED SUBJECTS (for auto-populating study schedule)
// ════════════════════════════════════════════════════

export const getDownloadedSubjects = async (examBody) => {
  try {
    const db = await getDb();

    const rows = db.getAllSync(
      `SELECT DISTINCT subject FROM questions WHERE exam_body = ? ORDER BY subject ASC`,
      [examBody]
    );

    return rows.map((r) => r.subject);
  } catch (error) {
    console.error('Error fetching downloaded subjects:', error);
    return [];
  }
};

// ════════════════════════════════════════════════════
// WEAK SUBJECTS (for auto-populating study schedule)
// Subjects where the student's average score is below 50%,
// based on their local session history.
// ════════════════════════════════════════════════════

export const getWeakSubjectsForSchedule = async (studentId, examBody) => {
  try {
    const db = await getDb();

    const rows = db.getAllSync(
      `SELECT subject, AVG(score_percentage) as avg_score
       FROM sessions
       WHERE student_id = ? AND exam_body = ?
       GROUP BY subject
       HAVING avg_score < 50
       ORDER BY avg_score ASC`,
      [studentId, examBody]
    );

    return rows.map((r) => r.subject);
  } catch (error) {
    console.error('Error fetching weak subjects for schedule:', error);
    return [];
  }
};
