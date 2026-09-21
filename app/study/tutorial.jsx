import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { getStudyModeQuestions, getOrGenerateExplanation } from '../../utils/studyMode';
import { breakDownTopic } from '../../utils/geminiAPI';
import StudyModeHeader from '../../components/StudyModeHeader';
import AITutorMessage from '../../components/AITutorMessage';
import useRewardedAd from '../../hooks/useRewardedAd';

const FIXED_QUESTION_COUNT = 15;

const STATES = {
  LOADING_BREAKDOWN: 'loading_breakdown',
  NETWORK_ERROR: 'network_error',
  AD_GATE: 'ad_gate',
  INTRO: 'intro',
  SECTION_INTRO: 'section_intro',
  SECTION_QUIZ: 'section_quiz',
  GENERATING_REVIEW: 'generating_review',
  SECTION_REVIEW: 'section_review',
  SECTION_COMPLETE: 'section_complete',
};

const INTRO_LINES = [
  (name) =>
    `Ah, ${name || 'my dear student'}! You have found me. I am MASTER AJASA — The All-Knowing Teacher, Oracle of Knowledge, the reason examiners lose sleep at night!`,
  () =>
    "Sit well. Adjust your chair. Today, I shall pour knowledge into your brain like fuel into an empty tank — small small, so your head no go scatter.",
  (subject) =>
    `Many have tried to master ${subject || 'this subject'} without me. Very few succeeded. You, however, have made the wise decision to learn from the best.`,
];

const SKIP_WARNING_MESSAGE =
  "Ah ah, you want to skip?? Master Ajasa must warn you — if you skip this section's practice, you go enter the next battle without ammunition. Your understanding go shaky like table wey get one short leg. You wan continue?";

const PERFECT_SCORE_LINES = [
  "Perfect score! Ah ah, are you sure you are not Master Ajasa's long lost twin?",
  "100%! I taught you well — or perhaps, you were always a genius and just needed my guidance to remember it.",
];

const GOOD_EFFORT_LINES = [
  "Not bad, not bad at all. We have corrected the small small mistakes together — that is how true understanding is built.",
  "You are climbing well! Every mistake we just corrected has made your foundation stronger.",
];

export default function StudyTutorialScreen({ route, navigation }) {
  const { student, subject, topic } = route.params;
  const examBody = student?.profile?.selected_exam_body || 'JAMB';
  const studentName = student?.name || student?.profile?.full_name;

  const [screenState, setScreenState] = useState(STATES.LOADING_BREAKDOWN);
  const [sections, setSections] = useState([]);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);

  const [sectionQuestions, setSectionQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [sectionAnswers, setSectionAnswers] = useState({});

  const [wrongQuestions, setWrongQuestions] = useState([]);
  const [explanations, setExplanations] = useState({});
  const [reviewIndex, setReviewIndex] = useState(0);

  const [wasSkipped, setWasSkipped] = useState(false);

  const { isLoaded: rewardedAdLoaded, show: showRewardedAd } = useRewardedAd({
    studentId: student.id,
    onEarned: () => {
      // Student watched the ad and earned a credit — retry the breakdown call.
      loadBreakdown();
    },
  });

  useEffect(() => {
    loadBreakdown();
  }, []);

  const loadBreakdown = async () => {
    setScreenState(STATES.LOADING_BREAKDOWN);
    try {
      const result = await breakDownTopic({ subject, topic, examBody, studentId: student.id });

      if (!result || !Array.isArray(result.sections) || result.sections.length === 0) {
        setScreenState(STATES.NETWORK_ERROR);
        return;
      }

      setSections(result.sections);
      setCurrentSectionIndex(0);
      setScreenState(STATES.INTRO);
    } catch (error) {
      console.error('Error loading topic breakdown:', error);
      if (error?.status === 429) {
        // Ad-gate block — student is out of free unlocks, not a real network failure.
        setScreenState(STATES.AD_GATE);
      } else {
        setScreenState(STATES.NETWORK_ERROR);
      }
    }
  };

  const handleBeginLesson = () => {
    setScreenState(STATES.SECTION_INTRO);
  };

  const loadSectionQuestions = async () => {
    const questions = await getStudyModeQuestions(
      examBody,
      subject,
      topic,
      FIXED_QUESTION_COUNT,
      null,
      null,
      student?.institution || null
    );

    if (!questions || questions.length === 0) {
      // No questions available for this topic — Master Ajasa can't quiz here.
      // Skip straight to section complete with an honest note, so the
      // student isn't stuck waiting on something that will never load.
      Alert.alert(
        'No Practice Questions',
        `Master Ajasa could not find enough practice questions for "${topic}" right now. Moving on to the next section.`
      );
      goToSectionComplete(false, true);
      return;
    }

    setSectionQuestions(questions);
    setCurrentQuestionIndex(0);
    setSectionAnswers({});
    setScreenState(STATES.SECTION_QUIZ);
  };

  const handleQuizMe = () => {
    loadSectionQuestions();
  };

  const handleSkipSection = () => {
    Alert.alert('Skip This Section?', SKIP_WARNING_MESSAGE, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Skip Anyway',
        style: 'destructive',
        onPress: () => goToSectionComplete(false, true),
      },
    ]);
  };

  const handleSelectOption = (questionId, option) => {
    setSectionAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < sectionQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      submitSectionQuiz();
    }
  };

  const submitSectionQuiz = async () => {
  const wrong = sectionQuestions.filter(
    (q) => sectionAnswers[q.id] !== q.correct_option
  );

  setWrongQuestions(sectionQuestions); // review ALL questions now, not just wrong ones
  setReviewIndex(0);
  setScreenState(STATES.GENERATING_REVIEW);

  const exps = {};
  for (const q of sectionQuestions) {
    const wasCorrect = sectionAnswers[q.id] === q.correct_option;
    const explanation = await getOrGenerateExplanation(
      q.id,
      q.question_text,
      q.option_a,
      q.option_b,
      q.option_c,
      q.option_d,
      q.option_e,
      q.correct_option,
      wasCorrect,
      student.id
    );
    exps[q.id] = explanation;
  }
  setExplanations(exps);
  setScreenState(STATES.SECTION_REVIEW);
};

  const handleNextReviewItem = () => {
    if (reviewIndex < wrongQuestions.length - 1) {
      setReviewIndex(reviewIndex + 1);
    } else {
      goToSectionComplete(false, false);
    }
  };

  const goToSectionComplete = (wasPerfect, skipped) => {
    setWasSkipped(skipped);
    setScreenState(STATES.SECTION_COMPLETE);
  };

  const handleNextSection = () => {
    if (currentSectionIndex < sections.length - 1) {
      setCurrentSectionIndex(currentSectionIndex + 1);
      setScreenState(STATES.SECTION_INTRO);
    } else {
      // All sections done — hand off to the final quiz
      navigation.navigate('StudyQuiz', {
        student,
        subject,
        topic,
        questionCount: FIXED_QUESTION_COUNT,
        yearFrom: null,
        yearTo: null,
      });
    }
  };

  const currentSection = sections[currentSectionIndex];
  const currentQuestion = sectionQuestions[currentQuestionIndex];
  const currentReviewQuestion = wrongQuestions[reviewIndex];

  // ── LOADING BREAKDOWN ──
  if (screenState === STATES.LOADING_BREAKDOWN) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>
          Master Ajasa is preparing your lesson...
        </Text>
      </SafeAreaView>
    );
  }

  // ── NETWORK ERROR ──
  if (screenState === STATES.NETWORK_ERROR) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <Text style={styles.errorIcon}>📡</Text>
        <Text style={styles.errorTitle}>Ah ah, Network Wahala!</Text>
        <Text style={styles.errorText}>
          Master Ajasa says your device is having a network glitch. Please
          check your connection and try again.
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadBreakdown}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ── AD GATE: out of free unlocks, offer a rewarded ad ──
  if (screenState === STATES.AD_GATE) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <Text style={styles.errorIcon}>🎬</Text>
        <Text style={styles.errorTitle}>Out of Free Unlocks</Text>
        <Text style={styles.errorText}>
          Master Ajasa needs one more sign of your dedication — watch a short
          ad to unlock this lesson.
        </Text>
        <TouchableOpacity
          style={[styles.retryButton, !rewardedAdLoaded && styles.primaryButtonDisabled]}
          onPress={showRewardedAd}
          disabled={!rewardedAdLoaded}
        >
          <Text style={styles.retryButtonText}>
            {rewardedAdLoaded ? 'Watch Ad to Unlock' : 'Loading Ad...'}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StudyModeHeader
        subject={subject}
        topic={
          screenState === STATES.INTRO
            ? 'Introduction'
            : `Section ${currentSectionIndex + 1} of ${sections.length}`
        }
        progress={
          screenState === STATES.INTRO
            ? 0
            : ((currentSectionIndex + 1) / sections.length) * 100
        }
        onBack={() => navigation.goBack()}
        onMenu={() => {}}
      />

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

        {/* ── INTRO: MASTER AJASA INTRODUCES HIMSELF ── */}
        {screenState === STATES.INTRO && (
          <View style={styles.introContainer}>
            <Text style={styles.masterAjasaIcon}>🧙🏾‍♂️</Text>
            {INTRO_LINES.map((lineFn, idx) => (
              <AITutorMessage
                key={idx}
                message={lineFn(idx === 0 ? studentName : subject)}
                type="explanation"
              />
            ))}
            <TouchableOpacity style={styles.primaryButton} onPress={handleBeginLesson}>
              <Text style={styles.primaryButtonText}>Begin the Lesson</Text>
              <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        )}

        {/* ── SECTION INTRO ── */}
        {screenState === STATES.SECTION_INTRO && currentSection && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>{currentSection.title}</Text>
            <AITutorMessage message={currentSection.summary} type="explanation" />

            <TouchableOpacity style={styles.primaryButton} onPress={handleQuizMe}>
              <Text style={styles.primaryButtonText}>I Understand, Quiz Me</Text>
              <Ionicons name="checkmark-circle" size={20} color={COLORS.white} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.skipButton} onPress={handleSkipSection}>
              <Text style={styles.skipButtonText}>Skip This Section</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── SECTION QUIZ ── */}
        {screenState === STATES.SECTION_QUIZ && currentQuestion && (
          <View style={styles.quizContainer}>
            <Text style={styles.questionCounter}>
              Question {currentQuestionIndex + 1} of {sectionQuestions.length}
            </Text>
            <View style={styles.questionBox}>
              <Text style={styles.questionText}>{currentQuestion.question_text}</Text>
            </View>

            {['option_a', 'option_b', 'option_c', 'option_d', 'option_e'].map(
              (key, idx) => {
                const label = String.fromCharCode(65 + idx);
                const text = currentQuestion[key];
                if (!text) return null;
                const isSelected = sectionAnswers[currentQuestion.id] === label;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                    onPress={() => handleSelectOption(currentQuestion.id, label)}
                  >
                    <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                      {label}
                    </Text>
                    <Text style={styles.optionText}>{text}</Text>
                  </TouchableOpacity>
                );
              }
            )}

            <TouchableOpacity
              style={[
                styles.primaryButton,
                !sectionAnswers[currentQuestion.id] && styles.primaryButtonDisabled,
              ]}
              onPress={handleNextQuestion}
              disabled={!sectionAnswers[currentQuestion.id]}
            >
              <Text style={styles.primaryButtonText}>
                {currentQuestionIndex === sectionQuestions.length - 1 ? 'Submit' : 'Next'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── GENERATING REVIEW ── */}
        {screenState === STATES.GENERATING_REVIEW && (
          <View style={styles.centerInline}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>
              Master Ajasa is reviewing your answers...
            </Text>
          </View>
        )}

        {/* ── SECTION REVIEW (wrong answers, one at a time) ── */}
        {screenState === STATES.SECTION_REVIEW && currentReviewQuestion && (() => {
          const wasCorrect = sectionAnswers[currentReviewQuestion.id] === currentReviewQuestion.correct_option;

          return (
            <View style={styles.reviewContainer}>
              <Text style={styles.reviewCounter}>
                {wasCorrect ? 'Reviewing' : 'Correcting'} {reviewIndex + 1} of {wrongQuestions.length}
              </Text>
              <View style={styles.questionBox}>
                <Text style={styles.questionText}>
                  {currentReviewQuestion.question_text}
                </Text>
              </View>

              {wasCorrect ? (
                <Text style={styles.answerLine}>
                  ✅ You got this one right ({currentReviewQuestion.correct_option})
                </Text>
              ) : (
                <Text style={styles.answerLine}>
                  Your answer: {sectionAnswers[currentReviewQuestion.id]}  •  Correct: {currentReviewQuestion.correct_option}
                </Text>
              )}

              {explanations[currentReviewQuestion.id] ? (
                <AITutorMessage
                  message={explanations[currentReviewQuestion.id]}
                  type={wasCorrect ? 'encouragement' : 'correction'}
                />
              ) : (
                <AITutorMessage
                  message="Hmm, I could not generate an explanation for this one right now. Let's move on."
                  type={wasCorrect ? 'encouragement' : 'correction'}
                />
              )}

              <TouchableOpacity style={styles.primaryButton} onPress={handleNextReviewItem}>
                <Text style={styles.primaryButtonText}>
                  {reviewIndex === wrongQuestions.length - 1 ? 'Continue' : 'Next'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })()}

        {/* ── SECTION COMPLETE (praise or skip note) ── */}
        {screenState === STATES.SECTION_COMPLETE && (
          <View style={styles.sectionContainer}>
            {wasSkipped ? (
              <AITutorMessage
                message="Section skipped. Master Ajasa has noted it — we move forward, but remember: gaps in foundation show up later. Come back to this one when you can."
                type="hint"
              />
            ) : wrongQuestions.length === 0 ? (
              <AITutorMessage
                message={PERFECT_SCORE_LINES[currentSectionIndex % PERFECT_SCORE_LINES.length]}
                type="encouragement"
              />
            ) : (
              <AITutorMessage
                message={GOOD_EFFORT_LINES[currentSectionIndex % GOOD_EFFORT_LINES.length]}
                type="encouragement"
              />
            )}

            <TouchableOpacity style={styles.primaryButton} onPress={handleNextSection}>
              <Text style={styles.primaryButtonText}>
                {currentSectionIndex === sections.length - 1
                  ? 'Finish & Take Final Quiz'
                  : 'Next Section'}
              </Text>
              <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  centerLoading: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  centerInline: { alignItems: 'center', paddingVertical: 60 },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  loadingText: { marginTop: 12, color: COLORS.textLight, fontSize: 14, textAlign: 'center' },
  errorIcon: { fontSize: 48, marginBottom: 12 },
  errorTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.textDark, marginBottom: 8 },
  errorText: { fontSize: 14, color: COLORS.textLight, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 10,
  },
  retryButtonText: { color: COLORS.white, fontWeight: 'bold', fontSize: 15 },

  introContainer: { paddingTop: 8 },
  masterAjasaIcon: { fontSize: 56, textAlign: 'center', marginBottom: 12 },

  sectionContainer: { paddingTop: 8 },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.textDark, marginBottom: 12 },

  quizContainer: { paddingTop: 8 },
  questionCounter: { fontSize: 13, fontWeight: '600', color: COLORS.textLight, marginBottom: 12 },
  questionBox: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  questionText: { fontSize: 16, fontWeight: '600', color: COLORS.textDark, lineHeight: 24 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: COLORS.border,
    gap: 12,
  },
  optionRowSelected: { borderColor: COLORS.secondary, backgroundColor: '#fff9f9' },
  optionLabel: { fontSize: 14, fontWeight: 'bold', color: COLORS.textDark },
  optionLabelSelected: { color: COLORS.secondary },
  optionText: { flex: 1, fontSize: 14, color: COLORS.textDark, lineHeight: 20 },

  reviewContainer: { paddingTop: 8 },
  reviewCounter: { fontSize: 13, fontWeight: '600', color: COLORS.textLight, marginBottom: 12 },
  answerLine: { fontSize: 13, color: COLORS.textDark, marginBottom: 12, fontWeight: '600' },

  primaryButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  primaryButtonDisabled: { backgroundColor: COLORS.border },
  primaryButtonText: { color: COLORS.white, fontSize: 15, fontWeight: 'bold' },
  skipButton: { alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  skipButtonText: { color: COLORS.textLight, fontSize: 13, textDecorationLine: 'underline' },
});