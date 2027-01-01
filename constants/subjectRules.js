const RULES = {
  jamb: { compulsory: ['English Language'], min: 4, max: 4 },
  waec: { compulsory: ['English Language', 'Mathematics'], min: 2, max: 9 },
  neco: { compulsory: ['English Language', 'Mathematics'], min: 2, max: 9 },
};

const DEFAULT_RULES = { compulsory: [], min: 1, max: Infinity };

export const getSubjectRules = (examId) =>
  RULES[String(examId).toLowerCase()] || DEFAULT_RULES;

// Returns null when the selection is valid, otherwise a message
export const getSelectionError = (examId, names) => {
  const { compulsory, min, max } = getSubjectRules(examId);
  const missing = compulsory.filter((name) => !names.includes(name));

  if (missing.length > 0) return `${missing.join(' and ')} is compulsory.`;
  if (names.length < min) return `Please select ${min} subjects.`;
  if (names.length > max) return `You can select at most ${max} subjects.`;
  return null;
};