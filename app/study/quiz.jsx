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
import { getStudyModeQuestions } from '../../utils/studyMode';
import StudyModeHeader from '../../components/StudyModeHeader';
import useIsFreeTier from '../../hooks/useIsFreeTier';
import useInterstitialAd from '../../hooks/useInterstitialAd';

const StudyQuizScreen = ({ route, navigation }) => {
  const { student, subject, topic, questionCount, yearFrom, yearTo } =
    route.params;

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Student answers: { questionId: selectedOption }
  const [answers, setAnswers] = useState({});

  const currentQuestion = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;

  const { isFreeTier } = useIsFreeTier(student.id);
  const { isLoaded: interstitialLoaded, show: showInterstitial } = useInterstitialAd();
  const hasShownAd = useRef(false);

  useEffect(() => {
    loadQuestions();
  }, []);

  const loadQuestions = async () => {
    try {
      setLoading(true);

      // Get user's exam body from profile (assuming it's passed in student object)
      const examBody = student?.profile?.selected_exam_body || 'JAMB';

      const questionsData = await getStudyModeQuestions(
        examBody,
        subject,
        topic === null ? null : topic,
        questionCount,
        yearFrom,
        yearTo,
        student?.institution || null
      );

      if (questionsData.length === 0) {
        Alert.alert(
          'No Questions',
          'No questions found for this selection. Please try another topic.'
        );
        navigation.goBack();
        return;
      }

      setQuestions(questionsData);

      if (isFreeTier && interstitialLoaded && !hasShownAd.current) {
        hasShownAd.current = true;
        showInterstitial();
      }
    } catch (error) {
      console.error('Error loading questions:', error);
      Alert.alert('Error', 'Failed to load questions');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (option) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: option,
    }));
  };

  const handleNext = () => {
    if (!answers[currentQuestion.id]) {
      Alert.alert('Answer Required', 'Please select an answer before continuing.');
      return;
    }

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      // Quiz completed - navigate to results
      navigation.navigate('StudyResults', {
        student,
        subject,
        topic,
        questions,
        answers,
      });
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleFinish = () => {
    Alert.alert(
      'Finish Early?',
      'Are you sure you want to finish the quiz now? You have answered ' +
        Object.keys(answers).length +
        ' out of ' +
        questions.length +
        ' questions.',
      [
        {
          text: 'Continue',
          onPress: () => {},
        },
        {
          text: 'Finish Now',
          onPress: () => {
            navigation.navigate('StudyResults', {
              student,
              subject,
              topic,
              questions,
              answers,
            });
          },
          style: 'destructive',
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading questions...</Text>
      </SafeAreaView>
    );
  }

  if (!currentQuestion) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <Text style={styles.errorText}>No questions loaded</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.retryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isAnswered = answers[currentQuestion.id] !== undefined;
  const selectedOption = answers[currentQuestion.id];

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <StudyModeHeader
        subject={subject}
        topic={topic || 'All Topics'}
        progress={progress}
        onBack={handleFinish}
        onMenu={() => {}}
      />

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Question Number */}
        <View style={styles.questionNumberRow}>
          <Text style={styles.questionNumber}>
            Question {currentIndex + 1} of {questions.length}
          </Text>
          <TouchableOpacity
            style={styles.finishButton}
            onPress={handleFinish}
          >
            <Text style={styles.finishButtonText}>Finish</Text>
          </TouchableOpacity>
        </View>

        {/* Question Text */}
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>{currentQuestion.question_text}</Text>
        </View>

        {/* Passage (if exists) */}
        {currentQuestion.passage && (
          <View style={styles.passageContainer}>
            <Text style={styles.passageLabel}>Passage</Text>
            <Text style={styles.passageText}>{currentQuestion.passage}</Text>
          </View>
        )}

        {/* Options */}
        <View style={styles.optionsContainer}>
          {['option_a', 'option_b', 'option_c', 'option_d', 'option_e'].map(
            (optionKey, idx) => {
              const optionLabel = String.fromCharCode(65 + idx); // A, B, C, D, E
              const optionText = currentQuestion[optionKey];

              if (!optionText) return null;

              const isSelected = selectedOption === optionLabel;

              return (
                <TouchableOpacity
                  key={optionKey}
                  style={[
                    styles.optionButton,
                    isSelected && styles.optionButtonSelected,
                  ]}
                  onPress={() => handleSelectOption(optionLabel)}
                >
                  <View
                    style={[
                      styles.optionCircle,
                      isSelected && styles.optionCircleSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        isSelected && styles.optionLabelSelected,
                      ]}
                    >
                      {optionLabel}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.optionText,
                      isSelected && styles.optionTextSelected,
                    ]}
                  >
                    {optionText}
                  </Text>
                </TouchableOpacity>
              );
            }
          )}
        </View>

        {/* Navigation Buttons */}
        <View style={styles.navigationContainer}>
          <TouchableOpacity
            style={[
              styles.navButton,
              currentIndex === 0 && styles.navButtonDisabled,
            ]}
            onPress={handlePrevious}
            disabled={currentIndex === 0}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={currentIndex === 0 ? COLORS.textLight : COLORS.primary}
            />
            <Text
              style={[
                styles.navButtonText,
                currentIndex === 0 && styles.navButtonTextDisabled,
              ]}
            >
              Previous
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.navButton,
              !isAnswered && styles.navButtonDisabled,
            ]}
            onPress={handleNext}
            disabled={!isAnswered}
          >
            <Text
              style={[
                styles.navButtonText,
                !isAnswered && styles.navButtonTextDisabled,
              ]}
            >
              {currentIndex === questions.length - 1
                ? 'View Results'
                : 'Next'}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={20}
              color={!isAnswered ? COLORS.textLight : COLORS.primary}
            />
          </TouchableOpacity>
        </View>

        {/* Answered Counter */}
        <View style={styles.counterRow}>
          <Text style={styles.counterText}>
            {Object.keys(answers).length} of {questions.length} answered
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

export default StudyQuizScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centerLoading: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textLight,
    fontSize: 14,
  },
  errorText: {
    fontSize: 16,
    color: COLORS.textDark,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  questionNumberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  questionNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textLight,
  },
  finishButton: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  finishButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
  },
  questionContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  questionText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textDark,
    lineHeight: 24,
  },
  passageContainer: {
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  passageLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 8,
  },
  passageText: {
    fontSize: 13,
    color: COLORS.textDark,
    lineHeight: 20,
  },
  optionsContainer: {
    gap: 12,
    marginBottom: 24,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    borderWidth: 2,
    borderColor: COLORS.border,
    gap: 12,
  },
  optionButtonSelected: {
    borderColor: COLORS.secondary,
    backgroundColor: '#fff9f9',
  },
  optionCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
    marginTop: 2,
  },
  optionCircleSelected: {
    backgroundColor: COLORS.secondary,
    borderColor: COLORS.secondary,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
  optionLabelSelected: {
    color: COLORS.white,
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textDark,
    lineHeight: 20,
  },
  optionTextSelected: {
    color: COLORS.secondary,
    fontWeight: '500',
  },
  navigationContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  navButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    gap: 6,
  },
  navButtonDisabled: {
    backgroundColor: COLORS.background,
  },
  navButtonText: {
    color: COLORS.white,
    fontWeight: '600',
    fontSize: 14,
  },
  navButtonTextDisabled: {
    color: COLORS.textLight,
  },
  counterRow: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  counterText: {
    fontSize: 12,
    color: COLORS.textLight,
    fontWeight: '500',
  },
});