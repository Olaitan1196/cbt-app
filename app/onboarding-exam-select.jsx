import React, { useEffect, useState } from 'react';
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
import { getExamBodies } from '../utils/dynamicData';

export default function OnboardingExamSelectScreen({ navigation }) {
  const [selectedExam, setSelectedExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [examBodies, setExamBodies] = useState([]);

  useEffect(() => {
    loadExamBodies();
  }, []);

  const loadExamBodies = async () => {
    try {
      setLoading(true);
      const data = await getExamBodies();
      setExamBodies(data);
    } catch (error) {
      console.error('Error loading exam bodies:', error);
      Alert.alert('Error', 'Failed to load exam bodies');
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    if (!selectedExam) {
      Alert.alert('Select an Exam', 'Please select an exam body to continue.');
      return;
    }

    // Pass selected exam to next screen
    navigation.navigate('OnboardingSubjectSelect', { selectedExam });
  };

  if (loading) {
    return (
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Welcome to PassOnce</Text>
          <Text style={styles.subtitle}>Which exam are you preparing for?</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading exam bodies...</Text>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Welcome to PassOnce</Text>
        <Text style={styles.subtitle}>Which exam are you preparing for?</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressSegment, styles.progressActive]} />
          <View style={styles.progressSegment} />
        </View>
      </View>

      {/* Exam Options */}
      <View style={styles.optionsContainer}>
        {examBodies.map((exam) => (
          <TouchableOpacity
            key={exam.id}
            style={[
              styles.examCard,
              selectedExam?.id === exam.id && styles.examCardSelected,
            ]}
            onPress={() => setSelectedExam(exam)}
          >
            {selectedExam?.id === exam.id && (
              <Ionicons
                name="checkmark-circle"
                size={24}
                color={COLORS.secondary}
                style={styles.checkmark}
              />
            )}

            <Text style={styles.examIcon}>{exam.icon}</Text>
            <Text style={styles.examName}>{exam.name}</Text>
            <Text style={styles.examDescription}>{exam.description}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Continue Button */}
      <TouchableOpacity
        style={[styles.button, !selectedExam && styles.buttonDisabled]}
        onPress={handleContinue}
        disabled={!selectedExam}
      >
        <>
          <Text style={styles.buttonText}>Continue</Text>
          <Ionicons name="arrow-forward" size={20} color="#fff" />
        </>
      </TouchableOpacity>

      {/* Skip Option */}
      <TouchableOpacity onPress={() => navigation.replace('Dashboard')}>
        <Text style={styles.skipLink}>Skip for now</Text>
      </TouchableOpacity>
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
    marginTop: 20,
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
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
  optionsContainer: {
    gap: 16,
    marginBottom: 40,
  },
  examCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  examCardSelected: {
    borderColor: COLORS.secondary,
    backgroundColor: '#fff9f9',
  },
  checkmark: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  examIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  examName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textDark,
    marginBottom: 4,
  },
  examDescription: {
    fontSize: 13,
    color: COLORS.textLight,
    textAlign: 'center',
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