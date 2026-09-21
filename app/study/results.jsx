import React, { useEffect, useState, useRef } from 'react';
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
import {
  saveStudySession,
  getOrGenerateExplanation,
} from '../../utils/studyMode';
import AITutorMessage from '../../components/AITutorMessage';
import useIsFreeTier from '../../hooks/useIsFreeTier';
import useInterstitialAd from '../../hooks/useInterstitialAd';



const StudyResultsScreen = ({ route, navigation }) => {
  const { student, subject, topic, questions, answers } = route.params;

  const [loading, setLoading] = useState(true);
  const [explanations, setExplanations] = useState({});
  const [expandedQuestions, setExpandedQuestions] = useState({});

  const { isFreeTier } = useIsFreeTier(student.id);
  const { isLoaded: interstitialLoaded, show: showInterstitial } = useInterstitialAd();
  const hasShownAd = useRef(false);

  // Calculate stats
  const totalQuestions = questions.length;
  const answeredQuestions = Object.keys(answers).length;
  const correctCount = questions.filter((q) => {
    const userAnswer = answers[q.id];
    return userAnswer === q.correct_option;
  }).length;

  const wrongCount = answeredQuestions - correctCount;
  const scorePercentage = (correctCount / totalQuestions) * 100;

  useEffect(() => {
    saveSession();
    generateExplanations();
  }, []);

  useEffect(() => {
    if (isFreeTier && interstitialLoaded && !hasShownAd.current) {
      hasShownAd.current = true;
      showInterstitial();
    }
  }, [isFreeTier, interstitialLoaded, showInterstitial]);

  const saveSession = async () => {
    try {
      await saveStudySession(
        student.id,
        student.profile?.selected_exam_body || 'JAMB',
        subject,
        topic || 'All Topics',
        totalQuestions,
        correctCount,
        Date.now() - 1800000, // Approximate 30 min session
        Date.now()
      );
    } catch (error) {
      console.error('Error saving session:', error);
    }
  };

  const generateExplanations = async () => {
  try {
    const exps = {};

    for (const question of questions) {
      const wasCorrect = answers[question.id] === question.correct_option;

      const explanation = await getOrGenerateExplanation(
        question.id,
        question.question_text,
        question.option_a,
        question.option_b,
        question.option_c,
        question.option_d,
        question.option_e,
        question.correct_option,
        wasCorrect,
        student.id
      );

      if (explanation) {
        exps[question.id] = explanation;
      }
    }

    setExplanations(exps);
  } catch (error) {
    console.error('Error generating explanations:', error);
  } finally {
    setLoading(false);
  }
};

  const toggleQuestion = (questionId) => {
    setExpandedQuestions((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const handleRetakeQuiz = () => {
    navigation.navigate('StudyTopicSelect', { student });
  };

  const handleBackToDashboard = () => {
    navigation.navigate('Dashboard');
  };

  // ═══════════════════════════════════════════════
  // MASTER AJASA'S IN-CHARACTER FEEDBACK
  // ═══════════════════════════════════════════════
  const getMasterAjasaFeedback = (score, wrong, total) => {
    if (score >= 90) {
      return [
        `${Math.round(score)}%?! Ah ah! Somebody call the newspapers — a genius has been made, and I, Master Ajasa, made am!`,
        "I taught kings and queens of knowledge before, but you... you are something else entirely. Sharp like razor, correct like calculator!",
      ];
    }
    if (score >= 70) {
      return [
        `${Math.round(score)}%! Very good, very good. You are climbing the mountain of genius steadily, and Master Ajasa is pleased.`,
        `We still have ${wrong} small small gap${wrong !== 1 ? 's' : ''} to close, but I have seen worse students become legends. You go soon reach my level — well, almost.`,
      ];
    }
    if (score >= 50) {
      return [
        `${Math.round(score)}%. Hmm. Not bad, but Master Ajasa expected slightly more razor sharpness from you today.`,
        `${wrong} question${wrong !== 1 ? 's' : ''} still dey trouble you. No vex — even the greatest scholars stumbled before they soared. Go through the corrections below carefully.`,
      ];
    }
    return [
      `${Math.round(score)}%... Ah ah, my dear student. Today was not your finest hour under my tutelage.`,
      `But listen well — Master Ajasa does not abandon his students at the valley. We shall go through every single mistake together, small small, until your head clears like sky after heavy rain. Sit up, let us correct am!`,
    ];
  };

  const getRankByScore = (score) => {
    if (score >= 90) return { emoji: '🏆', text: 'Outstanding!' };
    if (score >= 80) return { emoji: '🌟', text: 'Excellent!' };
    if (score >= 70) return { emoji: '✨', text: 'Great!' };
    if (score >= 60) return { emoji: '👍', text: 'Good!' };
    if (score >= 50) return { emoji: '📚', text: 'Keep Going!' };
    return { emoji: '💪', text: 'Keep Practicing!' };
  };

  const rank = getRankByScore(scorePercentage);
  const ajasaFeedback = getMasterAjasaFeedback(scorePercentage, wrongCount, totalQuestions);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Study Complete! 🎉</Text>
          <Text style={styles.headerSubtitle}>
            {subject} {topic ? `• ${topic}` : ''}
          </Text>
        </View>

        {/* Score Circle */}
        <View style={styles.scoreSection}>
          <View style={styles.scoreCircle}>
            <Text style={styles.rankEmoji}>{rank.emoji}</Text>
            <Text style={styles.scoreNumber}>
              {Math.round(scorePercentage)}%
            </Text>
            <Text style={styles.rankText}>{rank.text}</Text>
          </View>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>✅</Text>
            <Text style={styles.statValue}>{correctCount}</Text>
            <Text style={styles.statLabel}>Correct</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>❌</Text>
            <Text style={styles.statValue}>{wrongCount}</Text>
            <Text style={styles.statLabel}>Incorrect</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statIcon}>📊</Text>
            <Text style={styles.statValue}>{totalQuestions}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
        </View>

        {/* Master Ajasa's Verdict */}
        <View style={styles.tipsSection}>
          <View style={styles.ajasaHeader}>
            <Text style={styles.ajasaIcon}>🧙🏾‍♂️</Text>
            <Text style={styles.tipsTitle}>Master Ajasa's Verdict</Text>
          </View>
          {ajasaFeedback.map((line, idx) => (
            <AITutorMessage
              key={idx}
              message={line}
              type={scorePercentage >= 70 ? 'encouragement' : 'hint'}
              style={styles.tipMessage}
            />
          ))}
        </View>

        {/* Wrong Answers with Explanations */}
        {wrongCount > 0 && (
          <View style={styles.explanationsSection}>
            <Text style={styles.explanationsTitle}>
              📖 Let's Correct These Together ({wrongCount})
            </Text>
            <Text style={styles.explanationsSubtitle}>
              Master Ajasa will walk through each mistake with you
            </Text>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.loadingText}>
                  Master Ajasa is preparing your corrections...
                </Text>
              </View>
            ) : (
              questions.map((question, idx) => {
                const userAnswer = answers[question.id];
                const isWrong = userAnswer !== question.correct_option;

                if (!isWrong) return null;

                const isExpanded = expandedQuestions[question.id];
                const explanation = explanations[question.id];

                return (
                  <View key={question.id} style={styles.questionReviewCard}>
                    {/* Question Header */}
                    <TouchableOpacity
                      style={styles.questionHeaderButton}
                      onPress={() => toggleQuestion(question.id)}
                    >
                      <View style={styles.questionHeaderLeft}>
                        <Text style={styles.wrongIcon}>❌</Text>
                        <View style={styles.questionHeaderContent}>
                          <Text style={styles.questionNumber}>
                            Q{idx + 1}: {question.question_text.substring(0, 50)}
                            {question.question_text.length > 50 ? '...' : ''}
                          </Text>
                          <View style={styles.answerBadges}>
                            <View style={styles.wrongBadge}>
                              <Text style={styles.badgeText}>
                                Your answer: {userAnswer}
                              </Text>
                            </View>
                            <View style={styles.correctBadge}>
                              <Text style={styles.badgeText}>
                                Correct: {question.correct_option}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={24}
                        color={COLORS.textLight}
                      />
                    </TouchableOpacity>

                    {/* Expanded Explanation */}
                    {isExpanded && (
                      <View style={styles.explanationBox}>
                        {explanation ? (
                          <>
                            <Text style={styles.explanationLabel}>
                              🧙🏾‍♂️ Master Ajasa Explains
                            </Text>
                            <Text style={styles.explanationText}>
                              {explanation}
                            </Text>
                          </>
                        ) : (
                          <Text style={styles.explanationText}>
                            Master Ajasa could not generate an explanation for
                            this one right now. Please try again later.
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Correct Answers Summary */}
        {correctCount > 0 && (
          <View style={styles.correctSection}>
            <Text style={styles.correctTitle}>
              ✅ Correct Answers ({correctCount})
            </Text>
            <View style={styles.correctList}>
              {questions.map((question, idx) => {
                const userAnswer = answers[question.id];
                const isCorrect = userAnswer === question.correct_option;

                if (!isCorrect) return null;

                const isExpanded = expandedQuestions[question.id];
                const explanation = explanations[question.id];

                return (
                  <View key={question.id} style={styles.correctCard}>
                    <TouchableOpacity
                      style={styles.correctCardHeader}
                      onPress={() => toggleQuestion(question.id)}
                    >
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={COLORS.success}
                      />
                      <Text style={styles.correctText}>
                        {question.question_text.substring(0, 60)}
                        {question.question_text.length > 60 ? '...' : ''}
                      </Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={COLORS.textLight}
                      />
                    </TouchableOpacity>

                    {isExpanded && (
                      <View style={styles.explanationBox}>
                        <Text style={styles.explanationText}>
                          {explanation ||
                            'Master Ajasa could not generate an explanation for this one right now.'}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleRetakeQuiz}
          >
            <Ionicons name="reload" size={20} color={COLORS.white} />
            <Text style={styles.primaryButtonText}>Try Another Topic</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleBackToDashboard}
          >
            <Ionicons name="home" size={20} color={COLORS.primary} />
            <Text style={styles.secondaryButtonText}>Back to Dashboard</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

export default StudyResultsScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    backgroundColor: COLORS.primary,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingVertical: 24,
    paddingTop: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.white,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.textLight,
  },
  scoreSection: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  scoreCircle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: COLORS.secondary,
    elevation: 4,
  },
  rankEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  scoreNumber: {
    fontSize: 48,
    fontWeight: 'bold',
    color: COLORS.secondary,
  },
  rankText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 4,
  },
  tipsSection: {
    marginBottom: 24,
  },
  ajasaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  ajasaIcon: {
    fontSize: 22,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
  tipMessage: {
    marginBottom: 8,
  },
  explanationsSection: {
    marginBottom: 24,
  },
  explanationsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
    marginBottom: 4,
  },
  explanationsSubtitle: {
    fontSize: 12,
    color: COLORS.textLight,
    marginBottom: 12,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textLight,
    fontSize: 14,
  },
  questionReviewCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.error,
  },
  questionHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  questionHeaderLeft: {
    flexDirection: 'row',
    gap: 12,
    flex: 1,
  },
  wrongIcon: {
    fontSize: 20,
  },
  questionHeaderContent: {
    flex: 1,
  },
  questionNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textDark,
    marginBottom: 6,
    lineHeight: 18,
  },
  answerBadges: {
    flexDirection: 'row',
    gap: 8,
  },
  wrongBadge: {
    backgroundColor: '#ffebee',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  correctBadge: {
    backgroundColor: '#e8f5e9',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textDark,
  },
  explanationBox: {
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  explanationLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 8,
  },
  explanationText: {
    fontSize: 13,
    color: COLORS.textDark,
    lineHeight: 20,
  },
  correctSection: {
    marginBottom: 24,
  },
  correctTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
    marginBottom: 12,
  },
  correctList: {
    gap: 8,
  },
  correctCard: {
  backgroundColor: COLORS.white,
  borderRadius: 12,
  overflow: 'hidden',
},
correctCardHeader: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  padding: 12,
},
  correctText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textDark,
    lineHeight: 18,
  },
  actionButtons: {
    gap: 12,
    marginTop: 20,
    marginBottom: 20,
  },
  primaryButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: 'bold',
  },
});