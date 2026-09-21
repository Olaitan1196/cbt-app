import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { COLORS } from '../constants/colors';
import { getCurrentProfile, updateProfileFlag } from '../services/authService';

export default function MasterAjasaWelcomeScreen({ navigation }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const fadeAnim = useState(new Animated.Value(0))[0];

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const freshProfile = await getCurrentProfile();

      if (!freshProfile) {
        navigation.replace('Login');
        return;
      }

      setProfile(freshProfile);
      setLoading(false);

      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }).start();
    } catch (error) {
      console.log('Error loading profile for welcome screen:', error);
      navigation.replace('Login');
    }
  };

  const handleBegin = async () => {
    setSubmitting(true);
    try {
      await updateProfileFlag(profile.id, 'has_met_master_ajasa', true);

      if (profile.selected_exam_body) {
        // Already onboarded before this feature existed — skip straight to Dashboard
        navigation.replace('Dashboard');
      } else {
        navigation.replace('OnboardingExamSelect');
      }
    } catch (error) {
      console.log('Error setting has_met_master_ajasa:', error);
      // Even if the flag write fails, don't trap the student here
      navigation.replace(
        profile.selected_exam_body ? 'Dashboard' : 'OnboardingExamSelect'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={COLORS.white} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        <Text style={styles.icon}>🧙🏾‍♂️</Text>
        <Text style={styles.title}>MASTER AJASA</Text>
        <Text style={styles.subtitle}>The All-Knowing Teacher</Text>

        <View style={styles.speechBubble}>
          <Text style={styles.speechText}>
            Ehen! {profile?.full_name?.split(' ')[0] || 'my student'}, so you
            don finally show face for PassOnce CBT!{'\n\n'}
            I be Master Ajasa — the one wey don refine thousands of ordinary
            students into certified geniuses. Today, na your turn.{'\n\n'}
            Before I fit teach you anything, make we first sort out which
            exam you dey prepare for, and which subjects you wan face. E no
            go take time.{'\n\n'}
            After that, I go show you round your dashboard myself, so you no
            go dey confuse for this app. Ready?
          </Text>
        </View>

        <TouchableOpacity
          style={styles.button}
          onPress={handleBegin}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.buttonText}>Let's Begin</Text>
          )}
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.primary },
  centerLoading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  icon: { fontSize: 72, marginBottom: 12 },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.white,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.secondary,
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 24,
  },
  speechBubble: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 20,
    marginBottom: 30,
  },
  speechText: {
    fontSize: 14,
    color: COLORS.textDark,
    lineHeight: 21,
  },
  button: {
    backgroundColor: COLORS.secondary,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 48,
    alignItems: 'center',
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
});