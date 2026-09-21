import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { getPracticeDataForPrediction } from '../../utils/studyMode';
import { predictExamScore } from '../../utils/geminiAPI';
import useRewardedAd from '../../hooks/useRewardedAd';

const STATES = {
  INPUT: 'input',
  LOADING: 'loading',
  RESULT: 'result',
  AD_GATE: 'ad_gate',
  ERROR: 'error',
  NO_DATA: 'no_data',
};

export default function StudyPredictScoreScreen({ route, navigation }) {
  const { student } = route.params;
  const examBody = student?.profile?.selected_exam_body || 'JAMB';

  const [screenState, setScreenState] = useState(STATES.INPUT);
  const [targetScore, setTargetScore] = useState('');
  const [prediction, setPrediction] = useState(null);

  const { isLoaded: rewardedAdLoaded, show: showRewardedAd } = useRewardedAd({
    studentId: student.id,
    onEarned: () => {
      runPrediction();
    },
  });

  const runPrediction = async () => {
    setScreenState(STATES.LOADING);
    try {
      const practiceQuestionsData = await getPracticeDataForPrediction(student.id, examBody);

      if (!practiceQuestionsData || practiceQuestionsData.length === 0) {
        setScreenState(STATES.NO_DATA);
        return;
      }

      const result = await predictExamScore({
        practiceQuestionsData,
        examBody,
        targetScore: targetScore ? Number(targetScore) : undefined,
        studentId: student.id,
      });

      setPrediction(result);
      setScreenState(STATES.RESULT);
    } catch (error) {
      console.error('Error predicting exam score:', error);
      if (error?.status === 429) {
        setScreenState(STATES.AD_GATE);
      } else {
        setScreenState(STATES.ERROR);
      }
    }
  };

  const handlePredictPress = () => {
    runPrediction();
  };

  // ── INPUT ──
  if (screenState === STATES.INPUT) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Predict My Score</Text>
        </View>

        <ScrollView style={styles.container}>
          <Text style={styles.introIcon}>🔮</Text>
          <Text style={styles.introTitle}>Where Do You Stand?</Text>
          <Text style={styles.introText}>
            Master Ajasa will study your recent practice sessions and predict
            how you'd score if you sat for {examBody} today.
          </Text>

          <Text style={styles.inputLabel}>Target Score (optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 280"
            placeholderTextColor={COLORS.textLight}
            keyboardType="number-pad"
            value={targetScore}
            onChangeText={setTargetScore}
          />

          <TouchableOpacity style={styles.primaryButton} onPress={handlePredictPress}>
            <Text style={styles.primaryButtonText}>Predict My Score</Text>
            <Ionicons name="sparkles" size={18} color={COLORS.white} />
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── LOADING ──
  if (screenState === STATES.LOADING) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Master Ajasa is crunching the numbers...</Text>
      </SafeAreaView>
    );
  }

  // ── NO DATA ──
  if (screenState === STATES.NO_DATA) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <Text style={styles.errorIcon}>📊</Text>
        <Text style={styles.errorTitle}>Not Enough Practice Yet</Text>
        <Text style={styles.errorText}>
          Master Ajasa needs to see some practice sessions first before he can
          predict anything. Go attempt a few quizzes, then come back.
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => navigation.goBack()}>
          <Text style={styles.retryButtonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ── AD GATE ──
  if (screenState === STATES.AD_GATE) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <Text style={styles.errorIcon}>🎬</Text>
        <Text style={styles.errorTitle}>Out of Free Unlocks</Text>
        <Text style={styles.errorText}>
          Watch a short ad to unlock your score prediction.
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

  // ── ERROR ──
  if (screenState === STATES.ERROR) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <Text style={styles.errorIcon}>📡</Text>
        <Text style={styles.errorTitle}>Ah ah, Network Wahala!</Text>
        <Text style={styles.errorText}>
          Master Ajasa could not calculate your prediction right now. Please try again.
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={runPrediction}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ── RESULT ──
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Your Prediction</Text>
      </View>

      <ScrollView style={styles.container}>
        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Predicted Score</Text>
          <Text style={styles.scoreValue}>{prediction?.predicted_score ?? '—'}</Text>
          <Text style={styles.scoreRange}>Range: {prediction?.score_range || 'N/A'}</Text>
          <Text style={styles.scoreConfidence}>
            Confidence: {prediction?.confidence_level || 'N/A'}
          </Text>
        </View>

        {prediction?.gap_to_target && (
          <View style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>🎯 Gap to Target</Text>
            <Text style={styles.infoCardText}>{prediction.gap_to_target}</Text>
          </View>
        )}

        {prediction?.subjects_strength?.length > 0 && (
          <View style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>💪 Strong Subjects</Text>
            <Text style={styles.infoCardText}>{prediction.subjects_strength.join(', ')}</Text>
          </View>
        )}

        {prediction?.subjects_weakness?.length > 0 && (
          <View style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>⚠️ Needs Work</Text>
            <Text style={styles.infoCardText}>{prediction.subjects_weakness.join(', ')}</Text>
          </View>
        )}

        {prediction?.improvement_strategy && (
          <View style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>📈 Strategy</Text>
            <Text style={styles.infoCardText}>{prediction.improvement_strategy}</Text>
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
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 20,
  },
  backButton: { marginRight: 12 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.white, flex: 1 },
  loadingText: { marginTop: 12, color: COLORS.textLight, fontSize: 14, textAlign: 'center' },

  introIcon: { fontSize: 56, textAlign: 'center', marginTop: 20, marginBottom: 8 },
  introTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.textDark, textAlign: 'center', marginBottom: 10 },
  introText: { fontSize: 14, color: COLORS.textLight, textAlign: 'center', lineHeight: 20, marginBottom: 24 },

  inputLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textDark, marginBottom: 8 },
  input: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    padding: 14,
    fontSize: 15,
    color: COLORS.textDark,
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
  primaryButtonDisabled: { backgroundColor: COLORS.border },
  primaryButtonText: { color: COLORS.white, fontSize: 15, fontWeight: 'bold' },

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

  scoreCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  scoreLabel: { fontSize: 13, color: COLORS.white, opacity: 0.8, marginBottom: 4 },
  scoreValue: { fontSize: 48, fontWeight: 'bold', color: COLORS.white },
  scoreRange: { fontSize: 13, color: COLORS.white, opacity: 0.9, marginTop: 6 },
  scoreConfidence: { fontSize: 12, color: COLORS.white, opacity: 0.8, marginTop: 2 },

  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  infoCardTitle: { fontSize: 14, fontWeight: 'bold', color: COLORS.textDark, marginBottom: 6 },
  infoCardText: { fontSize: 13, color: COLORS.textLight, lineHeight: 19 },
});