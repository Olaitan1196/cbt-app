// This is the JAMB Simulation Screen.
// It simulates the real JAMB exam experience.
// English Language is automatically included and cannot be removed.
// The student must select exactly 3 more subjects to make 4 total.
// Time is fixed at 90 minutes. No topic filter. No year range. No question count choice.
// English gets 60 questions. Other 3 subjects get 40 questions each.
// Total = 180 questions. Score is out of 400.

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { COLORS } from '../constants/colors';
import { getDb, downloadAndCacheQuestions } from '../database/localCache';
import { pickQuestions } from '../utils/pickQuestions';
const ENGLISH = 'English Language';
const getLimit = (subject) => (subject === ENGLISH ? 60 : 40);

const JambSimulationScreen = ({ route, navigation }) => {
  const { student, subjects = [] } = route.params;
  // English always comes first
  const examSubjects = [ENGLISH, ...subjects.filter((s) => s !== ENGLISH)];
  const [progress, setProgress] = useState('');

  const handleContinue = async () => {
    try {
      const db = await getDb();
      let allQuestions = [];
      const shortages = [];

      for (const subject of examSubjects) {
        setProgress(`Preparing ${subject}...`);
        await downloadAndCacheQuestions('JAMB', subject);

        const limit = getLimit(subject);
        const rows = db.getAllSync(
          `SELECT * FROM questions
           WHERE exam_body = 'JAMB' AND subject = ?
           ORDER BY remote_id`,
          [subject]
        );
        const questions = pickQuestions(rows, limit);

        if (questions.length < limit) {
          shortages.push(`${subject}: ${questions.length} of ${limit}`);
        }

        allQuestions = allQuestions.concat(
          questions.map((q) => ({ ...q, simulation_subject: subject }))
        );
      }

      // The student left this screen while we were downloading
      if (!navigation.isFocused()) return;

      if (allQuestions.length === 0) {
        Alert.alert('No Questions Found', 'No questions are available for your subjects yet.');
        return;
      }

      navigation.navigate('SimulationLobby', {
        student,
        subjects: examSubjects,
        allQuestions,
        answers: {},
        timeLeft: 90 * 60,
        timerMinutes: 90,
      });

      if (shortages.length > 0) {
        Alert.alert(
          'Please Note',
          `Some subjects have fewer questions than a full exam:\n\n${shortages.join('\n')}`
        );
      }
    } catch (error) {
      console.log('Simulation load error:', error);
      Alert.alert('Error', 'Could not download questions. Check your internet and try again.');
    } finally {
      setProgress('');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>JAMB Simulation</Text>
          <Text style={styles.headerSubtitle}>180 questions, 90 minutes</Text>
        </View>

        <View style={styles.rulesCard}>
          <Text style={styles.rulesTitle}>Exam Rules</Text>
          <Text style={styles.ruleItem}>English Language: 60 questions</Text>
          <Text style={styles.ruleItem}>Other subjects: 40 questions each</Text>
          <Text style={styles.ruleItem}>Score: out of 400</Text>
          <Text style={styles.ruleItem}>The timer starts when you tap Start Exam</Text>
        </View>

        <Text style={styles.sectionTitle}>Your Subjects</Text>

        {examSubjects.map((subject) => (
          <View key={subject} style={styles.lockedSubject}>
            <View style={styles.lockedLeft}>
              <View>
                <Text style={styles.lockedName}>{subject}</Text>
                <Text style={styles.lockedNote}>{getLimit(subject)} questions</Text>
              </View>
            </View>
          </View>
        ))}

        <View style={styles.proceedContainer}>
          <TouchableOpacity
            style={[styles.proceedButton, !!progress && styles.proceedButtonDisabled]}
            onPress={handleContinue}
            disabled={!!progress}
          >
            {progress ? (
              <>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={[styles.proceedButtonText, { color: COLORS.primary }]}>
                  {progress}
                </Text>
              </>
            ) : (
              <Text style={styles.proceedButtonText}>Continue</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

export default JambSimulationScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: COLORS.primary,
    padding: 20,
    paddingTop: 40,
  },
  backButton: { marginBottom: 10 },
  backText: { color: COLORS.textLight, fontSize: 14 },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 4,
  },
  rulesCard: {
    backgroundColor: COLORS.primary,
    margin: 16,
    borderRadius: 14,
    padding: 16,
    gap: 6,
  },
  rulesTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.white,
    marginBottom: 8,
  },
  ruleItem: {
    fontSize: 13,
    color: COLORS.textLight,
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textDark,
    paddingHorizontal: 16,
    marginBottom: 10,
    marginTop: 8,
  },
  lockedSubject: {
    backgroundColor: '#e8f5e9',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
  },
  lockedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  lockedIcon: { fontSize: 20 },
  lockedName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
  lockedNote: {
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 2,
  },
  lockedBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  lockedBadgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  selectedSubjectRow: {
    backgroundColor: '#e3f2fd',
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  removeText: {
    color: COLORS.error,
    fontSize: 16,
    fontWeight: 'bold',
  },
  slotsRemaining: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: '#fff3e0',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  slotsText: {
    color: COLORS.warning,
    fontWeight: '600',
    fontSize: 13,
  },
  subjectOption: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  subjectOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#eef0ff',
  },
  subjectOptionText: {
    fontSize: 14,
    color: COLORS.textDark,
    fontWeight: '500',
  },
  subjectOptionTextSelected: {
    color: COLORS.primary,
    fontWeight: 'bold',
  },
  checkmark: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: 'bold',
  },
  proceedContainer: {
    padding: 16,
    marginTop: 8,
  },
  proceedButton: {
    backgroundColor: COLORS.secondary,
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  proceedButtonDisabled: {
    backgroundColor: COLORS.border,
  },
  proceedButtonText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textDark,
    textAlign: 'center',
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 13,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalSubjectList: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  modalSubjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalSubjectNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    color: COLORS.white,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 12,
    fontWeight: 'bold',
    overflow: 'hidden',
  },
  modalSubjectName: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textDark,
    fontWeight: '500',
  },
  modalSubjectQuestions: {
    fontSize: 12,
    color: COLORS.textLight,
    fontWeight: '600',
  },
  modalDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 12,
  },
  modalSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalSummaryLabel: {
    fontSize: 13,
    color: COLORS.textLight,
  },
  modalSummaryValue: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.textDark,
  },
  modalWarning: {
    fontSize: 12,
    color: COLORS.warning,
    textAlign: 'center',
    marginVertical: 16,
    lineHeight: 18,
  },
  startButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 10,
  },
  startButtonText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 15,
  },
  cancelButton: {
    padding: 12,
    alignItems: 'center',
  },
  cancelText: {
    color: COLORS.textLight,
    fontSize: 14,
  },
});