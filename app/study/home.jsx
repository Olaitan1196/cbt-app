import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { getWeakestArea, getPerformanceSummaryForGuidance } from '../../utils/studyMode';
import { getAIStudyGuidance } from '../../utils/geminiAPI';
import useIsFreeTier from '../../hooks/useIsFreeTier';
import useInterstitialAd from '../../hooks/useInterstitialAd';
import useRewardedAd from '../../hooks/useRewardedAd';

const LEGEND_TEXT = `Nobody knows where Master Ajasa came from. Some say he marked WAEC scripts before WAEC existed. Some say he once corrected a JAMB examiner mid-exam and the examiner resigned out of shame that same day.

What is certain is this: every student who has sat under Master Ajasa has emerged sharper, sharper than pencil wey dem just sharpen. Some say his eye can spot a wrong answer from across the room. Some say he dreams in past questions.

The rumors are many. The results are one: genius.`;

export default function StudyHomeScreen({ route, navigation }) {
  const { student } = route.params;
  const [legendVisible, setLegendVisible] = useState(false);
  const [checkingWeakness, setCheckingWeakness] = useState(false);

  const [guidance, setGuidance] = useState(null);
  const [guidanceLoading, setGuidanceLoading] = useState(true);
  const [guidanceAdGate, setGuidanceAdGate] = useState(false);

  const { isFreeTier } = useIsFreeTier(student.id);

  const { isLoaded: guidanceAdLoaded, show: showGuidanceAd } = useRewardedAd({
    studentId: student.id,
    onEarned: () => {
      loadGuidance();
    },
  });
  const { isLoaded: interstitialLoaded, show: showInterstitial } = useInterstitialAd();
  const hasShownAd = useRef(false);

  useEffect(() => {
    loadGuidance();
  }, []);

  useEffect(() => {
    if (isFreeTier && interstitialLoaded && !hasShownAd.current) {
      hasShownAd.current = true;
      showInterstitial();
    }
  }, [isFreeTier, interstitialLoaded, showInterstitial]);

  const loadGuidance = async () => {
    try {
      const performanceData = await getPerformanceSummaryForGuidance(student.id);
      if (performanceData.totalSessions === 0) {
        setGuidance(null); // brand new student — nothing to show, buttons still work fine
        return;
      }
      const result = await getAIStudyGuidance({
        studentPerformanceData: performanceData,
        examBody: student?.profile?.selected_exam_body || 'JAMB',
        studentId: student.id,
      });
      setGuidance(result);
    } catch (error) {
      console.error('Error loading study guidance:', error);
      if (error?.status === 429) {
        setGuidanceAdGate(true);
      } else {
        setGuidance(null); // fail silently — this is supplementary, shouldn't block the screen
      }
    } finally {
      setGuidanceLoading(false);
    }
  };

  const handleChooseOwnTopic = () => {
    navigation.navigate('StudyTopicSelect', { student });
  };

  const handleLetMasterAjasaChoose = async () => {
    setCheckingWeakness(true);
    try {
      const weakest = await getWeakestArea(student.id);

      if (!weakest) {
        Alert.alert(
          'Master Ajasa Is Puzzled',
          "I have not seen your work before, so I cannot yet tell your weakness. Choose a subject and topic yourself today — after that, I will know you well enough to guide you.",
          [{ text: 'Okay', onPress: handleChooseOwnTopic }]
        );
        return;
      }

      if (weakest.level === 'topic') {
        navigation.navigate('StudyTutorial', {
          student,
          subject: weakest.subject,
          topic: weakest.topic,
          autoSelected: true,
        });
      } else {
        // Subject-level only — not enough topic history yet.
        Alert.alert(
          'Master Ajasa Has Spoken',
          `I sense your weakness lies in ${weakest.subject}, but I do not yet know precisely which topic troubles you. Choose your battlefield, and I shall guide you from there.`,
          [
            {
              text: 'Continue',
              onPress: () => navigation.navigate('StudyTopicSelect', { student }),
            },
          ]
        );
      }
    } catch (error) {
      console.error('Error checking weakest area:', error);
      Alert.alert(
        'Network Wahala',
        'Master Ajasa could not check your records right now. Please try again.'
      );
    } finally {
      setCheckingWeakness(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>

        {/* ── HEADER ── */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Study With Master Ajasa</Text>
        </View>

        {/* ── HERO / PITCH ── */}
        <View style={styles.heroSection}>
          <Text style={styles.heroIcon}>🧙🏾‍♂️</Text>
          <Text style={styles.heroTitle}>MASTER AJASA</Text>
          <Text style={styles.heroSubtitle}>The All-Knowing Teacher</Text>
          <Text style={styles.heroPitch}>
            Somewhere between a genius and a legend stands one man — Master Ajasa.
            He has refined thousands of ordinary students into certified geniuses,
            and today, he has agreed — reluctantly, graciously — to refine YOU.
          </Text>
        </View>

        {/* ── CURIOSITY HOOK ── */}
        <TouchableOpacity
          style={styles.legendCard}
          onPress={() => setLegendVisible(true)}
        >
          <Text style={styles.legendIcon}>❓</Text>
          <View style={styles.legendTextGroup}>
            <Text style={styles.legendTitle}>Who exactly IS Master Ajasa?</Text>
            <Text style={styles.legendSubtitle}>
              Tap to hear the legend for yourself...
            </Text>
          </View>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>

        {!guidanceLoading && guidanceAdGate && (
          <View style={styles.guidanceCard}>
            <Text style={styles.guidanceIcon}>🎬</Text>
            <Text style={styles.guidanceText}>
              Watch a short ad to unlock Master Ajasa's guidance for you today.
            </Text>
            <TouchableOpacity
              style={[styles.primaryButton, !guidanceAdLoaded && { opacity: 0.5 }]}
              onPress={showGuidanceAd}
              disabled={!guidanceAdLoaded}
            >
              {guidanceAdLoaded ? (
                <Text style={styles.primaryButtonText}>Watch Ad to Unlock</Text>
              ) : (
                <ActivityIndicator size="small" color={COLORS.white} />
              )}
            </TouchableOpacity>
          </View>
        )}

        {!guidanceLoading && !guidanceAdGate && guidance && guidance.main_recommendation && (
          <View style={styles.guidanceCard}>
            <Text style={styles.guidanceIcon}>🧠</Text>
            <Text style={styles.guidanceText}>{guidance.main_recommendation}</Text>

            {guidance.resurface_topics?.length > 0 && (
              <Text style={styles.guidanceStale}>
                ⏰ You haven't touched {guidance.resurface_topics[0].topic} in{' '}
                {guidance.resurface_topics[0].daysSincePracticed} days — don't forget it.
              </Text>
            )}

            {guidance.study_tips?.length > 0 && (
              <View style={styles.guidanceTips}>
                {guidance.study_tips.map((tip, idx) => (
                  <Text key={idx} style={styles.guidanceTipText}>• {tip}</Text>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ── ACTION: LET HIM CHOOSE ── */}
        <View style={styles.actionCard}>
          <Text style={styles.actionCardTitle}>🎯 Let Master Ajasa Choose</Text>
          <Text style={styles.actionCardText}>
            Master Ajasa will study your past performance, sniff out your
            weakest subject and topic, and drag you there himself. No mercy,
            only results.
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleLetMasterAjasaChoose}
            disabled={checkingWeakness}
          >
            {checkingWeakness ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>Refine Me, Master!</Text>
                <Ionicons name="flash" size={18} color={COLORS.white} />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── ACTION: CHOOSE OWN TOPIC ── */}
        <View style={styles.actionCardSecondary}>
          <Text style={styles.actionCardTitle}>📚 Choose My Own Battle</Text>
          <Text style={styles.actionCardText}>
            Prefer to pick your own subject and topic? Master Ajasa respects
            confidence. Choose wisely.
          </Text>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleChooseOwnTopic}
          >
            <Text style={styles.secondaryButtonText}>Choose Subject & Topic</Text>
            <Ionicons name="arrow-forward" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        {/* ── ACTION: PREDICT MY SCORE ── */}
        <View style={styles.actionCardSecondary}>
          <Text style={styles.actionCardTitle}>🔮 Predict My Score</Text>
          <Text style={styles.actionCardText}>
            See what Master Ajasa thinks you would score today, based on
            your recent practice.
          </Text>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('StudyPredictScore', { student })}
          >
            <Text style={styles.secondaryButtonText}>Predict My Score</Text>
            <Ionicons name="sparkles" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        {/* ── ACTION: STUDY SCHEDULE ── */}
        <View style={styles.actionCardSecondary}>
          <Text style={styles.actionCardTitle}>🗓️ Study Schedule</Text>
          <Text style={styles.actionCardText}>
            Get a week-by-week study plan built around your downloaded
            subjects and weak areas.
          </Text>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('StudySchedule', { student })}
          >
            <Text style={styles.secondaryButtonText}>Build My Schedule</Text>
            <Ionicons name="calendar" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ── LEGEND MODAL ── */}
      <Modal
        visible={legendVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLegendVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalIcon}>🧙🏾‍♂️</Text>
            <Text style={styles.modalTitle}>The Legend of Master Ajasa</Text>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.modalText}>{LEGEND_TEXT}</Text>
            </ScrollView>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setLegendVisible(false)}
            >
              <Text style={styles.modalCloseButtonText}>I Am Ready To Learn</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1 },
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

  heroSection: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 36,
    alignItems: 'center',
  },
  heroIcon: { fontSize: 64, marginBottom: 10 },
  heroTitle: { fontSize: 26, fontWeight: 'bold', color: COLORS.white, letterSpacing: 1 },
  heroSubtitle: { fontSize: 13, color: COLORS.secondary, fontWeight: '700', marginTop: 4, marginBottom: 14 },
  heroPitch: { fontSize: 13, color: COLORS.textLight, textAlign: 'center', lineHeight: 20 },

  legendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 14,
    padding: 16,
    gap: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
  },
  legendIcon: { fontSize: 26 },
  legendTextGroup: { flex: 1 },
  legendTitle: { fontSize: 14, fontWeight: 'bold', color: COLORS.textDark },
  legendSubtitle: { fontSize: 12, color: COLORS.textLight, marginTop: 2 },
  arrow: { fontSize: 22, color: COLORS.textLight },

  actionCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 16,
    padding: 18,
  },
  actionCardSecondary: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 16,
    padding: 18,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  actionCardTitle: { fontSize: 16, fontWeight: 'bold', color: COLORS.textDark, marginBottom: 8 },
  actionCardText: { fontSize: 13, color: COLORS.textLight, lineHeight: 19, marginBottom: 16 },

  primaryButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: { color: COLORS.white, fontSize: 15, fontWeight: 'bold' },

  secondaryButton: {
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryButtonText: { color: COLORS.primary, fontSize: 15, fontWeight: 'bold' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalBox: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxHeight: '75%',
    alignItems: 'center',
  },
  modalIcon: { fontSize: 44, marginBottom: 8 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.textDark, marginBottom: 14, textAlign: 'center' },
  modalScroll: { marginBottom: 18 },
  modalText: { fontSize: 14, color: COLORS.textDark, lineHeight: 22 },
  modalCloseButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 28,
  },
  modalCloseButtonText: { color: COLORS.white, fontWeight: 'bold', fontSize: 14 },

  guidanceCard: {
  backgroundColor: COLORS.white,
  marginHorizontal: 16,
  marginTop: 16,
  borderRadius: 14,
  padding: 16,
  borderLeftWidth: 4,
  borderLeftColor: COLORS.secondary,
},
guidanceIcon: { fontSize: 22, marginBottom: 6 },
guidanceText: { fontSize: 13, color: COLORS.textDark, lineHeight: 19 },
guidanceStale: { fontSize: 12, color: COLORS.textLight, marginTop: 8, fontStyle: 'italic' },
guidanceTips: { marginTop: 10, gap: 4 },
guidanceTipText: { fontSize: 12, color: COLORS.textDark, lineHeight: 17 },
});