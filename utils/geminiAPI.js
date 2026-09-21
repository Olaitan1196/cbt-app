// This file handles all Gemini API calls
// It's a wrapper around the Supabase Edge Functions
// so the mobile app doesn't expose the API key

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../constants/api';

const GEMINI_FUNCTIONS = {
  generateQuestions: 'generate-questions-from-syllabus',
  generateExplanation: 'generate-explanation',
  getStudyGuidance: 'get-ai-study-guidance',
  predictExamScore: 'predict-exam-score',
  generateStudySchedule: 'generate-study-schedule',
  breakDownTopic: 'break-down-topic',
  recordAdUnlock: 'record-ad-unlock',
};

const REQUEST_TIMEOUT_MS = 15000;

// Custom error type so callers can eventually distinguish failure
// modes (network vs timeout vs rate-limit vs API error vs bad response)
// instead of getting one generic Error for everything.
class EdgeFunctionError extends Error {
  constructor(message, type, status = null) {
    super(message);
    this.name = 'EdgeFunctionError';
    this.type = type; // 'network' | 'timeout' | 'rate_limit' | 'api' | 'parse'
    this.status = status;
  }
}

// Helper function to call Edge Functions
const callEdgeFunction = async (functionName, payload, { timeoutMs = REQUEST_TIMEOUT_MS, retries = 1 } = {}) => {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/${functionName}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'apikey': SUPABASE_ANON_KEY,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      if (response.status === 429) {
        let message = 'Too many requests — please wait a moment and try again.';
        try {
          const errorBody = await response.json();
          if (errorBody?.error) message = errorBody.error;
        } catch (_parseError) {
          // Keep the generic message if the body wasn't valid JSON
        }
        throw new EdgeFunctionError(message, 'rate_limit', 429);
      }

      if (!response.ok) {
        let errorMessage = `Edge function failed (${response.status})`;
        try {
          const errorBody = await response.json();
          if (errorBody?.error) errorMessage = errorBody.error;
        } catch (_parseError) {
          // Error response body wasn't valid JSON — keep the generic
          // status-based message instead of throwing here and losing
          // the real failure reason.
        }
        throw new EdgeFunctionError(errorMessage, 'api', response.status);
      }

      try {
        return await response.json();
      } catch (_parseError) {
        throw new EdgeFunctionError(
          'Received an unreadable response from the server.',
          'parse',
          response.status
        );
      }
    } catch (error) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        lastError = new EdgeFunctionError(
          'Request timed out — check your connection.',
          'timeout'
        );
      } else if (error instanceof EdgeFunctionError) {
        lastError = error;
        // Don't retry client errors (4xx) or rate limits — retrying
        // hits the same wall again. Only network/timeout are worth a retry.
        if (error.type === 'api' && error.status && error.status < 500) break;
      } else {
        lastError = new EdgeFunctionError(
          error.message || 'Network error — check your connection.',
          'network'
        );
      }

      if (attempt < retries && (lastError.type === 'network' || lastError.type === 'timeout')) {
        continue;
      }
      break;
    }
  }

  console.error(`Error calling ${functionName}:`, lastError);
  throw lastError;
};

// Generate questions from syllabus
export const generateQuestionsFromSyllabus = async ({
  syllabus,
  examBody,
  subject,
  topic,
  numberOfQuestions,
  difficulty = 'medium',
}) => {
  if (!syllabus || !numberOfQuestions) {
    throw new Error('Syllabus and number of questions are required');
  }

  return callEdgeFunction(GEMINI_FUNCTIONS.generateQuestions, {
    syllabus,
    examBody,
    subject,
    topic,
    numberOfQuestions,
    difficulty,
  });
};

// Generate explanation for a wrong answer
export const generateExplanation = async ({
  questionText,
  options,
  correctAnswer,
  studentAnswer,
}) => {
  if (!questionText || !correctAnswer) {
    throw new Error('Question text and correct answer are required');
  }

  return callEdgeFunction(GEMINI_FUNCTIONS.generateExplanation, {
    questionText,
    options,
    correctAnswer,
    studentAnswer,
  });
};

// Break a topic down into teachable sections
export const breakDownTopic = async ({ subject, topic, examBody, studentId }) => {
  if (!subject || !topic) {
    throw new Error('Subject and topic are required');
  }

  return callEdgeFunction(
    GEMINI_FUNCTIONS.breakDownTopic,
    { subject, topic, examBody, studentId },
    { timeoutMs: 30000 }
  );
};

// Get AI study guidance based on performance
export const getAIStudyGuidance = async ({
  studentPerformanceData,
  subject,
  examBody,
  studentId,
}) => {
  if (!studentPerformanceData) {
    throw new Error('Performance data is required');
  }

  return callEdgeFunction(GEMINI_FUNCTIONS.getStudyGuidance, {
    studentPerformanceData,
    subject,
    examBody,
    studentId,
  });
};

// Predict exam score based on practice performance
export const predictExamScore = async ({
  practiceQuestionsData,
  examBody,
  targetScore,
  studentId,
}) => {
  if (!practiceQuestionsData || !examBody) {
    throw new Error('Practice data and exam body are required');
  }

  return callEdgeFunction(GEMINI_FUNCTIONS.predictExamScore, {
    practiceQuestionsData,
    examBody,
    targetScore,
    studentId,
  });
};

// Generate personalized study schedule
export const generateStudySchedule = async ({
  daysUntilExam,
  subjects,
  weakAreas,
  examBody,
  studentId,
}) => {
  if (!daysUntilExam || !subjects) {
    throw new Error('Days until exam and subjects are required');
  }

  return callEdgeFunction(
    GEMINI_FUNCTIONS.generateStudySchedule,
    { daysUntilExam, subjects, weakAreas, examBody, studentId },
    { timeoutMs: 30000 }
  );
};

// Tell the server a student just earned a rewarded-ad unlock
export const recordAdUnlock = async ({ studentId }) => {
  if (!studentId) {
    throw new Error('studentId is required');
  }

  return callEdgeFunction(GEMINI_FUNCTIONS.recordAdUnlock, {
    studentId,
  });
};

// Test connection to Gemini API
export const testGeminiConnection = async () => {
  try {
    const response = await generateExplanation({
      questionText: 'Test question: What is 2+2?',
      options: { A: '3', B: '4', C: '5', D: '6' },
      correctAnswer: 'B',
      studentAnswer: 'A',
    });
    return { success: true, message: 'Gemini API is working' };
  } catch (error) {
    return { success: false, error: error.message };
  }
};