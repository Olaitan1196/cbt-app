import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { getSubjectsForExamBody, getExamBodyById } from '../utils/dynamicData';
import { saveStudentSelections, markOnboardingComplete } from '../utils/onboarding';
import { getSubjectRules, getSelectionError } from '../constants/subjectRules';
import { supabase } from '../lib/supabase';

export default function OnboardingSubjectSelectScreen({ navigation, route }) {
  const { selectedExam, mustReselect } = route.params;
  const rules = getSubjectRules(selectedExam.id);
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [user, setUser] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [examBody, setExamBody] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      // Get current user
      const { data } = await supabase.auth.getUser();
      setUser(data?.user);

      // Get exam body details
      const examData = await getExamBodyById(selectedExam.id);
      setExamBody(examData);

      // Get subjects for this exam body
      const subjectsData = await getSubjectsForExamBody(selectedExam.id);
      setSubjects(subjectsData);
      setSelectedSubjects(
        subjectsData
          .filter((s) => rules.compulsory.includes(s.name))
          .map((s) => s.id)
      );
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load subjects');
    } finally {
      setLoading(false);
    }
  };

  const toggleSubject = (subjectId) => {
    const subject = subjects.find((s) => s.id === subjectId);

    if (rules.compulsory.includes(subject?.name)) {
      Alert.alert('Compulsory Subject', `${subject.name} cannot be removed.`);
      return;
    }

    if (selectedSubjects.includes(subjectId)) {
      setSelectedSubjects(selectedSubjects.filter((id) => id !== subjectId));
      return;
    }

    if (selectedSubjects.length >= rules.max) {
      Alert.alert(
        'Limit Reached',
        `You can select only ${rules.max} subjects. Remove one first.`
      );
      return;
    }

    setSelectedSubjects([...selectedSubjects, subjectId]);
  };

  const selectionError = getSelectionError(
    selectedExam.id,
    subjects.filter((s) => selectedSubjects.includes(s.id)).map((s) => s.name)
  );

  const handleContinue = async () => {
    if (selectionError) {
      Alert.alert('Select Subjects', selectionError);
      return;
    }

    setSubmitting(true);
    try {
      if (user) {
        // Get the subject names from IDs
        const selectedSubjectNames = subjects
          .filter((s) => selectedSubjects.includes(s.id))
          .map((s) => s.name);

        // Save selections to database
        await saveStudentSelections(
          user.id,
          selectedExam.id,
          selectedSubjectNames
        );

        // Mark onboarding as complete
        await markOnboardingComplete(user.id);
      }

      // Navigate to dashboard
      navigation.replace('Dashboard', {
        fromOnboarding: true,
        selectedExam: selectedExam.id,
        selectedSubjects,
      });
    } catch (error) {
      console.error('Error saving selections:', error);
      Alert.alert('Error', error.message || 'Failed to save selections.');
    } finally {
      setSubmitting(false);
    }
  };

  const SubjectItem = ({ subject, isSelected }) => (
    <TouchableOpacity
      style={[
        styles.subjectChip,
        isSelected && styles.subjectChipSelected,
      ]}
      onPress={() => toggleSubject(subject.id)}
    >
      {isSelected && (
        <Ionicons
          name="checkmark"
          size={16}
          color={COLORS.secondary}
          style={styles.chipCheckmark}
        />
      )}
      <Text
        style={[
          styles.subjectText,
          isSelected && styles.subjectTextSelected,
        ]}
      >
        {subject.name}
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Select Your Subjects</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading subjects...</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        {!mustReselect && (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
          </TouchableOpacity>
        )}

        <Text style={styles.title}>Select Your Subjects</Text>
        <Text style={styles.subtitle}>
          {mustReselect
            ? 'The subject rules have changed. Please select your subjects again.'
            : `Choose subjects you want to study for ${examBody?.name || selectedExam.name}`}
        </Text>

        <View style={styles.progressBar}>
          <View style={[styles.progressSegment, styles.progressActive]} />
          <View style={[styles.progressSegment, styles.progressActive]} />
        </View>
      </View>

      {/* Selected Count */}
      <View style={styles.countBadge}>
        <Text style={styles.countText}>
          {selectedSubjects.length} of {rules.max === Infinity ? subjects.length : rules.max} subjects selected
        </Text>
      </View>

      {/* Subjects Grid */}
      <View style={styles.subjectsContainer}>
        {subjects.map((subject) => (
          <SubjectItem
            key={subject.id}
            subject={subject}
            isSelected={selectedSubjects.includes(subject.id)}
          />
        ))}
      </View>

      {/* Continue Button */}
      <TouchableOpacity
        style={[
          styles.button,
          selectionError && styles.buttonDisabled,
        ]}
        onPress={handleContinue}
        disabled={!!selectionError || submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Text style={styles.buttonText}>Start Learning</Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </>
        )}
      </TouchableOpacity>

      {/* Skip Option */}
      {!mustReselect && (
        <TouchableOpacity onPress={() => navigation.replace('Dashboard')}>
          <Text style={styles.skipLink}>Skip and choose later</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: COLORS.background,
  },
  header: {
    marginBottom: 30,
  },
  backButton: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 20,
  },
  progressBar: {
    flexDirection: 'row',
    gap: 8,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e0e0e0',
  },
  progressActive: {
    backgroundColor: COLORS.secondary,
  },
  countBadge: {
    backgroundColor: '#e8f5e9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  countText: {
    color: COLORS.success,
    fontWeight: '600',
    textAlign: 'center',
    fontSize: 14,
  },
  subjectsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 40,
  },
  subjectChip: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  subjectChipSelected: {
    borderColor: COLORS.secondary,
    backgroundColor: '#fff9f9',
  },
  chipCheckmark: {
    marginRight: 6,
  },
  subjectText: {
    fontSize: 13,
    color: COLORS.textDark,
    fontWeight: '500',
  },
  subjectTextSelected: {
    color: COLORS.secondary,
    fontWeight: '600',
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  skipLink: {
    textAlign: 'center',
    color: COLORS.textLight,
    fontSize: 14,
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textLight,
  },
});