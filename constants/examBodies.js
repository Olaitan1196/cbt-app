// This file holds the list of all Nigerian secondary exam bodies
// Each exam body has subjects that students can choose from

export const EXAM_BODIES = {
  JAMB: {
    id: 'jamb',
    name: 'JAMB',
    fullName: 'Joint Admissions and Matriculation Board',
    description: 'For university admissions',
    maxSubjects: 4, // Students pick 4 subjects
    icon: '🎓',
  },

  WAEC: {
    id: 'waec',
    name: 'WAEC',
    fullName: 'West African Examinations Council',
    description: 'For secondary school leaving certificate',
    maxSubjects: null, // Can take any number of subjects
    icon: '📚',
  },

  NECO: {
    id: 'neco',
    name: 'NECO',
    fullName: 'National Examination Council',
    description: 'Alternative to WAEC for secondary students',
    maxSubjects: null,
    icon: '📖',
  },

  NABTEB: {
    id: 'nabteb',
    name: 'NABTEB',
    fullName: 'National Business and Technical Examinations Board',
    description: 'For vocational and technical studies',
    maxSubjects: null,
    icon: '🔧',
  },

  POST_UTME: {
    id: 'post_utme',
    name: 'Post UTME',
    fullName: 'Post JAMB Unified Tertiary Matriculation Examination',
    description: 'For institution-specific entrance exams',
    maxSubjects: null,
    icon: '🎖️',
  },
};

// Helper function to get exam body by ID
export const getExamBodyById = (id) => {
  const examBody = Object.values(EXAM_BODIES).find((e) => e.id === id);
  return examBody || null;
};

// Helper function to get all exam bodies
export const getAllExamBodies = () => {
  return Object.values(EXAM_BODIES).map((e) => ({
    id: e.id,
    name: e.name,
    fullName: e.fullName,
    icon: e.icon,
  }));
};

// Helper function to get exam body display name
export const getExamBodyName = (id) => {
  const examBody = getExamBodyById(id);
  return examBody ? examBody.name : 'Unknown';
};

// Helper function to validate exam body
export const isValidExamBody = (id) => {
  return Object.values(EXAM_BODIES).some((e) => e.id === id);
};