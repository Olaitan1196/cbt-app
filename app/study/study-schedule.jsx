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
import { getDownloadedSubjects, getWeakSubjectsForSchedule } from '../../utils/studyMode';
import { generateStudySchedule } from '../../utils/geminiAPI';
import useRewardedAd from '../../hooks/useRewardedAd';

const STATES = {
  INPUT: 'input',
  LOADING: 'loading',
  RESULT: 'result',
  AD_GATE: 'ad_gate',
  ERROR: 'error',
  NO_SUBJECTS: 'no_subjects',
};

export default function StudyScheduleScreen({ route, navigation }) {
  const { student } = route.params;
  const examBody = student?.profile?.selected_exam_body || 'JAMB';

  const [screenState, setScreenState] = useState(STATES.INPUT);
  const [daysUntilExam, setDaysUntilExam] = useState('30');
  const [schedule, setSchedule] = useState(null);

  const { isLoaded: rewardedAdLoaded, show: showRewardedAd } = useRewardedAd({
    studentId: student.id,
    onEarned: () => {
      runSchedule();
    },
  });

  const runSchedule = async () => {
    setScreenState(STATES.LOADING);
    try {
      const subjects = await getDownloadedSubjects(examBody);

      if (!subjects || subjects.length === 0) {
        setScreenState(STATES.NO_SUBJECTS);
        return;
      }

      const weakAreas = await getWeakSubjectsForSchedule(student.id, examBody);

      const result = await generateStudySchedule({
        daysUntilExam: Number(daysUntilExam) || 30,
        subjects,
        weakAreas,
        examBody,
        studentId: student.id,
      });

      setSchedule(result);
      setScreenState(STATES.RESULT);
    } catch (error) {
      console.error('Error generating study schedule:', error);
      if (error?.status === 429) {
        setScreenState(STATES.AD_GATE);
      } else {
        setScreenState(STATES.ERROR);
      }
    }
  };

  const handleGeneratePress = () => {
    runSchedule();
  };

  // ── INPUT ──
  if (screenState === STATES.INPUT) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Study Schedule</Text>
        </View>

        <ScrollView style={styles.container}>
          <Text style={styles.introIcon}>🗓️</Text>
          <Text style={styles.introTitle}>Plan Your Path</Text>
          <Text style={styles.introText}>
            Master Ajasa will build you a week-by-week study plan using every
            subject you've downloaded, with extra focus on your weak areas.
          </Text>

          <Text style={styles.inputLabel}>Days Until Your Exam</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 30"
            placeholderTextColor={COLORS.textLight}
            keyboardType="number-pad"
            value={daysUntilExam}
            onChangeText={setDaysUntilExam}
          />

          <TouchableOpacity style={styles.primaryButton} onPress={handleGeneratePress}>
            <Text style={styles.primaryButtonText}>Generate My Schedule</Text>
            <Ionicons name="calendar" size={18} color={COLORS.white} />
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
        <Text style={styles.loadingText}>Master Ajasa is drawing up your plan...</Text>
      </SafeAreaView>
    );
  }

  // ── NO SUBJECTS ──
  if (screenState === STATES.NO_SUBJECTS) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <Text style={styles.errorIcon}>📂</Text>
        <Text style={styles.errorTitle}>No Subjects Downloaded</Text>
        <Text style={styles.errorText}>
          Master Ajasa needs at least one downloaded subject to build a
          schedule. Go download some study materials first.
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
          Watch a short ad to unlock your study schedule.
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
          Master Ajasa could not build your schedule right now. Please try again.
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={runSchedule}>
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
        <Text style={styles.headerTitle}>Your Study Schedule</Text>
      </View>

      <ScrollView style={styles.container}>
        {schedule?.weekly_plans?.map((week, idx) => (
          <View key={idx} style={styles.weekCard}>
            <Text style={styles.weekTitle}>Week {week.week}: {week.theme}</Text>

            {week.daily_schedule?.map((day, dIdx) => (
              <View key={dIdx} style={styles.dayRow}>
                <Text style={styles.dayName}>{day.day}</Text>
                <Text style={styles.dayFocus}>{day.focus} — {day.duration_hours}h</Text>
                {day.tasks?.map((task, tIdx) => (
                  <Text key={tIdx} style={styles.taskText}>• {task}</Text>
                ))}
              </View>
            ))}
          </View>
        ))}

        {schedule?.daily_tips?.length > 0 && (
          <View style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>💡 Daily Tips</Text>
            {schedule.daily_tips.map((tip, idx) => (
              <Text key={idx} style={styles.infoCardText}>• {tip}</Text>
            ))}
          </View>
        )}

        {schedule?.final_week_strategy && (
          <View style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>🏁 Final Week Strategy</Text>
            <Text style={styles.infoCardText}>{schedule.final_week_strategy}</Text>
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

  weekCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
  },
  weekTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.textDark, marginBottom: 10 },
  dayRow: { marginBottom: 10 },
  dayName: { fontSize: 13, fontWeight: 'bold', color: COLORS.primary },
  dayFocus: { fontSize: 13, color: COLORS.textDark, marginBottom: 4 },
  taskText: { fontSize: 12, color: COLORS.textLight, lineHeight: 18, marginLeft: 8 },

  infoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  infoCardTitle: { fontSize: 14, fontWeight: 'bold', color: COLORS.textDark, marginBottom: 6 },
  infoCardText: { fontSize: 13, color: COLORS.textLight, lineHeight: 19, marginBottom: 4 },
});