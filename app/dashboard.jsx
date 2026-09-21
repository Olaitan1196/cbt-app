import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Animated,
  ActivityIndicator,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../constants/colors";
import { getDb } from "../database/localCache";
import { getRank } from "../utils/ranks";
import {
  getCurrentProfileWithDeviceCheck,
  updateProfileFlag,
} from "../services/authService";
import { fetchActiveBroadcasts } from "../services/broadcastService";
import { getUnseenBroadcast, markBroadcastSeen } from "../database/localCache";
import { getExamBodyById } from "../constants/examBodies";
import AdBanner from "../components/AdBanner";
import SubscriptionBadge from "../components/SubscriptionBadge";
import SpotlightCoachMark from "../components/SpotlightCoachMark";
import useInterstitialAd from "../hooks/useInterstitialAd";

const DashboardScreen = ({ route, navigation }) => {
  const [profile, setProfile] = useState(route.params?.profile || null);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [loading, setLoading] = useState(true);

  const student = profile
    ? {
        id: profile.id,
        name: profile.full_name,
        class_level: profile.class_level,
        is_paid: profile.is_paid,
        trial_start_date: profile.trial_start_date,
      }
    : null;

  const [recentSessions, setRecentSessions] = useState([]);
  const [totalAttempted, setTotalAttempted] = useState(0);
  const [averageScore, setAverageScore] = useState(0);
  const [currentRank, setCurrentRank] = useState(null);

  const [showWelcome, setShowWelcome] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const welcomeOpacity = useState(new Animated.Value(0))[0];
  const [activeBroadcast, setActiveBroadcast] = useState(null);
  const [broadcastModalVisible, setBroadcastModalVisible] = useState(false);

  // New state for dynamic data
  const [selectedExamBody, setSelectedExamBody] = useState(null);
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [examBodyDetails, setExamBodyDetails] = useState(null);

  // ── MASTER AJASA DASHBOARD TOUR ──
  const scrollViewRef = useRef(null);
  const headerRef = useRef(null);
  const statsRowRef = useRef(null);
  const subjectsSectionRef = useRef(null);
  const practiceSectionRef = useRef(null);
  const geniusCardRef = useRef(null);
  const bottomNavRef = useRef(null);
  const scrollOffsetRef = useRef(0);

  const [showTour, setShowTour] = useState(false);

  const { isLoaded: interstitialLoaded, show: showInterstitial } = useInterstitialAd();
  const { show: showNavInterstitial } = useInterstitialAd();
  const hasShownDashboardAd = useRef(false);

  useEffect(() => {
    verifyAccessThenLoad();
  }, []);

  useEffect(() => {
    if (
      !loading &&
      !checkingAccess &&
      profile?.subscription_tier === "FREE" &&
      interstitialLoaded &&
      !hasShownDashboardAd.current
    ) {
      hasShownDashboardAd.current = true;
      showInterstitial();
    }
  }, [loading, checkingAccess, profile, interstitialLoaded, showInterstitial]);

  useEffect(() => {
    if (!loading && !checkingAccess && selectedExamBody && profile) {
      if (!profile.has_seen_dashboard_tour) {
        // Small delay so the real dashboard has finished rendering/laying out
        const timer = setTimeout(() => setShowTour(true), 600);
        return () => clearTimeout(timer);
      }
    }
  }, [loading, checkingAccess, selectedExamBody, profile]);

  const verifyAccessThenLoad = async () => {
    try {
      const { profile: freshProfile, kickedOut } =
        await getCurrentProfileWithDeviceCheck();

      if (kickedOut) {
        navigation.replace("Login", { kickedOut: true });
        return;
      }

      if (!freshProfile) {
        navigation.replace("Login");
        return;
      }

      setProfile(freshProfile);

      if (!freshProfile.is_paid) {
        const startDate = new Date(freshProfile.trial_start_date);
        const today = new Date();
        const diffDays = Math.floor(
          (today - startDate) / (1000 * 60 * 60 * 24),
        );

        if (diffDays > 3) {
          navigation.replace("TrialExpired", { profile: freshProfile });
          return;
        }
      }

      setCheckingAccess(false);

      // Load user's selections
      await loadUserSelections(freshProfile);
      loadStudentStats(freshProfile);
      checkForBroadcasts();
    } catch (error) {
      console.log("Dashboard access check error:", error);
      navigation.replace("Login");
    }
  };

  const loadUserSelections = async (activeProfile) => {
    try {
      const examBodyId = activeProfile.selected_exam_body;
      const subjects = activeProfile.selected_subjects || [];

      if (examBodyId) {
        setSelectedExamBody(examBodyId);
        setSelectedSubjects(subjects);

        // Fetch exam body details
        const examDetails = getExamBodyById(examBodyId);
        setExamBodyDetails(examDetails);
      }
    } catch (error) {
      console.log("Error loading user selections:", error);
    } finally {
      setLoading(false);
    }
  };

  const checkForBroadcasts = async () => {
    try {
      const active = await fetchActiveBroadcasts();
      const unseen = await getUnseenBroadcast(active);

      if (unseen) {
        setActiveBroadcast(unseen);
        setBroadcastModalVisible(true);
      }
    } catch (error) {
      console.log("Broadcast check error:", error);
    }
  };

  const handleDismissBroadcast = async () => {
    if (activeBroadcast) {
      await markBroadcastSeen(activeBroadcast.id);
    }
    setBroadcastModalVisible(false);
    setActiveBroadcast(null);
  };

  const loadStudentStats = async (activeProfile) => {
    try {
      const db = await getDb();
      const examBodyId = activeProfile.selected_exam_body;

      // Build WHERE clause to filter by exam body and subjects
      let whereClause = "student_id = ?";
      let params = [activeProfile.id];

      if (examBodyId && selectedSubjects.length > 0) {
        const subjectPlaceholders = selectedSubjects.map(() => "?").join(",");
        whereClause += ` AND exam_body = ? AND subject IN (${subjectPlaceholders})`;
        params = [activeProfile.id, examBodyId, ...selectedSubjects];
      } else if (examBodyId) {
        whereClause += " AND exam_body = ?";
        params = [activeProfile.id, examBodyId];
      }

      // Get recent sessions (filtered)
      const sessions = db.getAllSync(
        `SELECT * FROM sessions
         WHERE ${whereClause}
         ORDER BY date_taken DESC
         LIMIT 3`,
        params,
      );
      setRecentSessions(sessions);

      // Get total attempted (filtered)
      const totalResult = db.getFirstSync(
        `SELECT COUNT(*) as total FROM sessions WHERE ${whereClause}`,
        params,
      );
      setTotalAttempted(totalResult?.total || 0);

      // Get average score (filtered)
      const avgResult = db.getFirstSync(
        `SELECT AVG(score_percentage) as avg FROM sessions WHERE ${whereClause}`,
        params,
      );

      const avg = Math.round(avgResult?.avg || 0);
      setAverageScore(avg);

      const rank = getRank(avg);
      setCurrentRank(rank);

      if (rank.message) {
        const message = rank.message(activeProfile.full_name);
        setWelcomeMessage(message);
        setShowWelcome(true);
        showWelcomeAnimation();
      }
    } catch (error) {
      console.log("Dashboard stats error:", error);
    }
  };

  const showWelcomeAnimation = () => {
    Animated.sequence([
      Animated.timing(welcomeOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.delay(3500),
      Animated.timing(welcomeOpacity, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowWelcome(false);
    });
  };

  const handleChangeExamBody = () => {
    navigation.navigate("OnboardingExamSelect");
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  };

  // Navigate to topic filter for a specific subject
  const handleSubjectClick = (subject) => {
    navigation.navigate("TopicFilter", {
      student,
      examBody: selectedExamBody.toUpperCase(), // UPPERCASE to match database
      subject,
      institution: null,
    });
  };

  // Handle practice button based on exam body
  const handlePracticePress = () => {
    if (selectedSubjects.length === 0) {
      alert("Please select at least one subject first");
      return;
    }
    // Navigate to topic filter with first subject selected (function already uppercases examBody)
    handleSubjectClick(selectedSubjects[0]);
  };

  // Handle simulation button (JAMB only)
  const handleSimulationPress = () => {
    navigation.navigate("JambSimulation", { student });
  };

  // ── MASTER AJASA TOUR: STEP DEFINITIONS ──
  const getTourSteps = () => {
    const steps = [
      {
        ref: headerRef,
        title: "Your Profile & Subscription",
        message:
          "This na your greeting and subscription badge. Tap the badge any time to see your tier or upgrade — no dulling yourself.",
      },
      {
        ref: statsRowRef,
        title: "Your Stats",
        message:
          "This row dey show how many tests you don take, your average score, and your current rank. Watch am grow as you practice.",
      },
      {
        ref: subjectsSectionRef,
        title: "Your Subjects",
        message:
          "These na the subjects you selected. Tap any one to jump straight into practice, or change your exam body from here.",
      },
    ];

    if (selectedExamBody !== "post_utme") {
      steps.push({
        ref: practiceSectionRef,
        title:
          selectedExamBody === "jamb"
            ? "Practice & Simulation"
            : "Practice Questions",
        message:
          selectedExamBody === "jamb"
            ? "Two doors here: Practice past questions by topic, or take the full JAMB Simulation — 180 questions, 90 minutes, real exam pressure."
            : "Tap here to practice past questions filtered by topic. Sharpen yourself small small.",
      });
    }

    steps.push(
      {
        ref: geniusCardRef,
        title: "Genius Competition",
        message:
          "This one na for the brave students. Compete with other students nationwide, climb the tiers, and prove say you be genius for real.",
      },
      {
        ref: bottomNavRef,
        title: "Quick Navigation",
        message:
          "Down here you go find me (Meet Ajasa), your Performance history, your Notebook of saved questions, and Settings. Everything you need, one tap away.\n\nNow go — I go dey wait for you for the study classroom!",
      },
    );

    return steps;
  };

  const handleTourFinish = async () => {
    setShowTour(false);
    try {
      await updateProfileFlag(profile.id, "has_seen_dashboard_tour", true);
    } catch (error) {
      console.log("Error saving tour completion:", error);
    }
    navigation.navigate("StudyHome", { student });
  };

  const handleTourSkip = async () => {
    setShowTour(false);
    try {
      await updateProfileFlag(profile.id, "has_seen_dashboard_tour", true);
    } catch (error) {
      console.log("Error saving tour skip:", error);
    }
  };

  if (checkingAccess) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <ActivityIndicator size="large" color={COLORS.white} />
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <ActivityIndicator size="large" color={COLORS.white} />
        <Text style={styles.loadingText}>Setting up your dashboard...</Text>
      </SafeAreaView>
    );
  }

  // Show onboarding prompt if user hasn't selected exam body
  if (!selectedExamBody) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.container}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.studentName}>{student?.name} 👋</Text>
          </View>

          <View style={styles.onboardingPromptCard}>
            <Text style={styles.onboardingIcon}>📚</Text>
            <Text style={styles.onboardingTitle}>Complete Your Setup</Text>
            <Text style={styles.onboardingText}>
              Choose your exam body and subjects to get personalized practice
              questions and track your progress.
            </Text>
            <TouchableOpacity
              style={styles.onboardingButton}
              onPress={handleChangeExamBody}
            >
              <Text style={styles.onboardingButtonText}>Get Started</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bottomNav}>
            <TouchableOpacity
              style={styles.navButton}
              onPress={() => navigation.navigate("Performance", { student })}
            >
              <Text style={styles.navIcon}>📊</Text>
              <Text style={styles.navLabel}>Performance</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navButton}
              onPress={() => navigation.navigate("Settings", { student })}
            >
              <Text style={styles.navIcon}>⚙️</Text>
              <Text style={styles.navLabel}>Settings</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <>
      <SafeAreaView style={styles.safeArea}>
        {showWelcome && (
          <Animated.View
            style={[
              styles.welcomeBanner,
              {
                opacity: welcomeOpacity,
                backgroundColor: currentRank?.color || COLORS.secondary,
              },
            ]}
          >
            <Text style={styles.welcomeBannerIcon}>{currentRank?.icon}</Text>
            <Text style={styles.welcomeBannerText}>{welcomeMessage}</Text>
          </Animated.View>
        )}

        <ScrollView
          ref={scrollViewRef}
          style={styles.container}
          showsVerticalScrollIndicator={false}
          onScroll={(e) => {
            scrollOffsetRef.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
        >
          {/* ── HEADER WITH EXAM BODY ── */}
          <View style={styles.header} ref={headerRef}>
            <View>
              <Text style={styles.greeting}>{getGreeting()},</Text>
              <Text style={styles.studentName}>{student?.name} 👋</Text>
              <Text style={styles.selectedExam}>
                {examBodyDetails?.icon} {examBodyDetails?.name} Student
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate("Subscription")}
              activeOpacity={0.8}
            >
              <SubscriptionBadge
                tier={profile?.subscription_tier || "FREE"}
                style={styles.headerBadge}
              />
            </TouchableOpacity>
          </View>

          {/* ── STATS ROW ── */}
          <View style={styles.statsRow} ref={statsRowRef}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{totalAttempted}</Text>
              <Text style={styles.statLabel}>Tests Taken</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{averageScore}%</Text>
              <Text style={styles.statLabel}>Average</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {currentRank?.name || "Novice"}
              </Text>
              <Text style={styles.statLabel}>Rank</Text>
            </View>
          </View>

          {/* ── AD BANNER (only for FREE tier) ── */}
          {profile?.subscription_tier === "FREE" && (
            <AdBanner style={styles.adBanner} />
          )}

          {/* ── YOUR SUBJECTS SECTION ── */}
          <View style={styles.subjectsSection} ref={subjectsSectionRef}>
            <View style={styles.subjectsSectionHeader}>
              <Text style={styles.sectionTitle}>Your Subjects</Text>
              <TouchableOpacity onPress={handleChangeExamBody}>
                <Ionicons name="pencil" size={18} color={COLORS.secondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.subjectsGrid}>
              {selectedSubjects.length > 0 ? (
                selectedSubjects.map((subject, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.subjectBadge}
                    onPress={() => handleSubjectClick(subject)}
                  >
                    <Text style={styles.subjectBadgeText}>{subject}</Text>
                    <Text style={styles.subjectBadgeArrow}>›</Text>
                  </TouchableOpacity>
                ))
              ) : (
                <Text style={styles.noSubjectsText}>
                  No subjects selected yet
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={styles.changeButton}
              onPress={handleChangeExamBody}
            >
              <Text style={styles.changeButtonText}>Change Exam Body</Text>
            </TouchableOpacity>
          </View>

          {/* ── DYNAMIC PRACTICE BUTTONS BASED ON EXAM BODY ── */}
          <View ref={practiceSectionRef}>
            {selectedExamBody === "jamb" && (
              <>
                {/* JAMB: Practice Button */}
                <TouchableOpacity
                  style={styles.practiceCard}
                  onPress={handlePracticePress}
                >
                  <Text style={styles.practiceIcon}>📝</Text>
                  <View style={styles.practiceTextGroup}>
                    <Text style={styles.practiceTitle}>
                      Practice Past JAMB Questions
                    </Text>
                    <Text style={styles.practiceSubtitle}>
                      Filter by topic and test yourself
                    </Text>
                  </View>
                  <Text style={styles.practiceArrow}>›</Text>
                </TouchableOpacity>

                {/* JAMB: Simulation Button */}
                <TouchableOpacity
                  style={styles.simulationCard}
                  onPress={handleSimulationPress}
                >
                  <Text style={styles.simulationIcon}>🎯</Text>
                  <View style={styles.practiceTextGroup}>
                    <Text style={styles.simulationTitle}>
                      JAMB Simulation Examination
                    </Text>
                    <Text style={styles.simulationSubtitle}>
                      Full exam experience - 180 questions - 90 mins
                    </Text>
                  </View>
                  <Text style={styles.practiceArrow}>›</Text>
                </TouchableOpacity>
              </>
            )}

            {selectedExamBody === "waec" && (
              <TouchableOpacity
                style={styles.practiceCard}
                onPress={handlePracticePress}
              >
                <Text style={styles.practiceIcon}>📚</Text>
                <View style={styles.practiceTextGroup}>
                  <Text style={styles.practiceTitle}>
                    Practice Past WAEC Questions
                  </Text>
                  <Text style={styles.practiceSubtitle}>
                    Filter by topic and test yourself
                  </Text>
                </View>
                <Text style={styles.practiceArrow}>›</Text>
              </TouchableOpacity>
            )}

            {selectedExamBody === "neco" && (
              <TouchableOpacity
                style={styles.practiceCard}
                onPress={handlePracticePress}
              >
                <Text style={styles.practiceIcon}>📖</Text>
                <View style={styles.practiceTextGroup}>
                  <Text style={styles.practiceTitle}>
                    Practice Past NECO Questions
                  </Text>
                  <Text style={styles.practiceSubtitle}>
                    Filter by topic and test yourself
                  </Text>
                </View>
                <Text style={styles.practiceArrow}>›</Text>
              </TouchableOpacity>
            )}

            {selectedExamBody === "nabteb" && (
              <TouchableOpacity
                style={styles.practiceCard}
                onPress={handlePracticePress}
              >
                <Text style={styles.practiceIcon}>🔧</Text>
                <View style={styles.practiceTextGroup}>
                  <Text style={styles.practiceTitle}>
                    Practice Past NABTEB Questions
                  </Text>
                  <Text style={styles.practiceSubtitle}>
                    Filter by topic and test yourself
                  </Text>
                </View>
                <Text style={styles.practiceArrow}>›</Text>
              </TouchableOpacity>
            )}

            {selectedExamBody === "post_utme" && (
              <View style={styles.comingSoonCard}>
                <Text style={styles.comingSoonIcon}>🚀</Text>
                <Text style={styles.comingSoonTitle}>Coming Soon</Text>
                <Text style={styles.comingSoonText}>
                  Post-UTME practice is being prepared for you. Check back soon!
                </Text>
              </View>
            )}
          </View>

          {/* ── GENIUS COMPETITION CARD (ALWAYS VISIBLE) ── */}
          <View ref={geniusCardRef}>
           <TouchableOpacity
              style={styles.geniusCompetitionCard}
              onPress={() => {
                const goToGeniusCompetition = () =>
                  navigation.navigate("GeniusCompetition", { student });
                if (profile?.subscription_tier === "FREE") {
                  const adShown = showNavInterstitial(goToGeniusCompetition);
                  if (!adShown) goToGeniusCompetition();
                } else {
                  goToGeniusCompetition();
                }
              }}
            >
              <Text style={styles.geniusCompetitionIcon}>🏆</Text>
              <View style={styles.geniusCompetitionTextGroup}>
                <Text style={styles.geniusCompetitionTitle}>
                  Genius Competition
                </Text>
                <Text style={styles.geniusCompetitionSubtitle}>
                  Compete with students nationwide.
                </Text>
              </View>
              <Text style={styles.geniusCompetitionArrow}>›</Text>
            </TouchableOpacity>
          </View>

          {/* ── RECENT ACTIVITY ── */}
          <Text style={styles.sectionTitle}>Recent Activity</Text>

          {recentSessions.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>📝</Text>
              <Text style={styles.emptyText}>No tests taken yet</Text>
              <Text style={styles.emptySubText}>
                Start practicing to improve your score.
              </Text>
            </View>
          ) : (
            recentSessions.map((session) => (
              <View key={session.id} style={styles.sessionCard}>
                <View>
                  <Text style={styles.sessionSubject}>{session.subject}</Text>
                  <Text style={styles.sessionExam}>
                    {session.date_taken?.slice(0, 10)}
                  </Text>
                </View>
                <View style={styles.sessionScore}>
                  <Text style={styles.sessionScoreText}>
                    {Math.round(session.score_percentage)}%
                  </Text>
                </View>
              </View>
            ))
          )}

          {/* ── BOTTOM NAVIGATION ── */}
          <View style={styles.bottomNav} ref={bottomNavRef}>
            <TouchableOpacity
              style={styles.navButton}
              onPress={() => {
                const goToStudyHome = () => navigation.navigate("StudyHome", { student });
                if (profile?.subscription_tier === "FREE") {
                  const adShown = showNavInterstitial(goToStudyHome);
                  if (!adShown) goToStudyHome();
                } else {
                  goToStudyHome();
                }
              }}
            >
              <Text style={styles.navIcon}>🎓</Text>
              <Text style={styles.navLabel}>Meet Ajasa</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navButton}
              onPress={() => navigation.navigate("Performance", { student })}
            >
              <Text style={styles.navIcon}>📊</Text>
              <Text style={styles.navLabel}>Performance</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navButton}
              onPress={() => navigation.navigate("Notebook", { student })}
            >
              <Text style={styles.navIcon}>📓</Text>
              <Text style={styles.navLabel}>Notebook</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navButton}
              onPress={() => navigation.navigate("Settings", { student })}
            >
              <Text style={styles.navIcon}>⚙️</Text>
              <Text style={styles.navLabel}>Settings</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* ── BROADCAST MODAL ── */}
        <Modal
          visible={broadcastModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={handleDismissBroadcast}
        >
          <View style={styles.broadcastOverlay}>
            <View style={styles.broadcastBox}>
              <Text style={styles.broadcastIcon}>📢</Text>
              <Text style={styles.broadcastTitle}>
                {activeBroadcast?.title}
              </Text>
              <Text style={styles.broadcastBody}>
                {activeBroadcast?.body}
              </Text>

              <TouchableOpacity
                style={styles.broadcastButton}
                onPress={handleDismissBroadcast}
              >
                <Text style={styles.broadcastButtonText}>Got It</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </SafeAreaView>

      {/* ── MASTER AJASA DASHBOARD TOUR ── */}
      <SpotlightCoachMark
        visible={showTour}
        steps={getTourSteps()}
        scrollViewRef={scrollViewRef}
        scrollOffsetRef={scrollOffsetRef}
        onFinish={handleTourFinish}
        onSkip={handleTourSkip}
      />
    </>
  );
};

export default DashboardScreen;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  centerLoading: {
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.white,
  },
  welcomeBanner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
    padding: 20,
    paddingTop: 50,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  welcomeBannerIcon: { fontSize: 30 },
  welcomeBannerText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "600",
  },
  header: {
    backgroundColor: COLORS.primary,
    padding: 24,
    paddingTop: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  headerBadge: {
    marginTop: 4,
  },
  greeting: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  studentName: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.white,
    marginTop: 2,
  },
  selectedExam: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 4,
    fontWeight: "600",
  },
  statsRow: {
    flexDirection: "row",
    padding: 16,
    gap: 10,
    backgroundColor: COLORS.primary,
    paddingBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: COLORS.white,
  },
  statLabel: {
    fontSize: 10,
    color: COLORS.textLight,
    marginTop: 4,
    textAlign: "center",
  },
  adBanner: {
    marginHorizontal: 16,
    marginTop: 16,
  },
  subjectsSection: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 20,
    borderRadius: 12,
    padding: 16,
  },
  subjectsSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: COLORS.textDark,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 4,
  },
  subjectsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  subjectBadge: {
    backgroundColor: "#e3f2fd",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  subjectBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primary,
  },
  subjectBadgeArrow: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: "bold",
  },
  noSubjectsText: {
    fontSize: 13,
    color: COLORS.textLight,
    fontStyle: "italic",
  },
  changeButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 12,
  },
  changeButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "600",
  },
  practiceCard: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    elevation: 3,
  },
  practiceIcon: {
    fontSize: 28,
    marginRight: 14,
  },
  practiceTextGroup: {
    flex: 1,
  },
  practiceTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: COLORS.white,
  },
  practiceSubtitle: {
    fontSize: 11,
    color: "rgba(255,255,255,0.7)",
    marginTop: 3,
  },
  practiceArrow: {
    fontSize: 24,
    color: "rgba(255,255,255,0.6)",
  },
  simulationCard: {
    backgroundColor: COLORS.secondary,
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    elevation: 3,
  },
  simulationIcon: {
    fontSize: 28,
    marginRight: 14,
  },
  simulationTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: COLORS.white,
  },
  simulationSubtitle: {
    fontSize: 11,
    color: "rgba(255,255,255,0.7)",
    marginTop: 3,
  },
  comingSoonCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginVertical: 20,
    borderRadius: 16,
    padding: 30,
    alignItems: "center",
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: "dashed",
  },
  comingSoonIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  comingSoonTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.primary,
    marginBottom: 8,
  },
  comingSoonText: {
    fontSize: 13,
    color: COLORS.textLight,
    textAlign: "center",
    lineHeight: 20,
  },
  geniusCompetitionCard: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    marginVertical: 20,
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    elevation: 3,
  },
  geniusCompetitionIcon: {
    fontSize: 32,
    marginRight: 14,
  },
  geniusCompetitionTextGroup: {
    flex: 1,
  },
  geniusCompetitionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: COLORS.white,
  },
  geniusCompetitionSubtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.7)",
    marginTop: 3,
  },
  geniusCompetitionArrow: {
    fontSize: 26,
    color: "rgba(255,255,255,0.6)",
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    margin: 16,
    borderRadius: 14,
    padding: 30,
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 15,
    color: COLORS.textDark,
    fontWeight: "600",
    textAlign: "center",
  },
  emptySubText: {
    fontSize: 12,
    color: COLORS.textLight,
    textAlign: "center",
    marginTop: 6,
  },
  sessionCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderLeftWidth: 4,
    borderLeftColor: COLORS.secondary,
  },
  sessionSubject: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textDark,
  },
  sessionExam: {
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 3,
  },
  sessionScore: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    padding: 8,
    minWidth: 50,
    alignItems: "center",
  },
  sessionScoreText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 14,
  },
  bottomNav: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 24,
    borderRadius: 14,
    padding: 12,
    justifyContent: "space-around",
    elevation: 2,
  },
  navButton: {
    alignItems: "center",
    padding: 8,
  },
  navIcon: {
    fontSize: 24,
  },
  navLabel: {
    fontSize: 11,
    color: COLORS.textDark,
    marginTop: 4,
    fontWeight: "600",
  },
  broadcastOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  broadcastBox: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 26,
    width: "100%",
    alignItems: "center",
  },
  broadcastIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  broadcastTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.textDark,
    textAlign: "center",
    marginBottom: 10,
  },
  broadcastBody: {
    fontSize: 14,
    color: COLORS.textDark,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 22,
  },
  broadcastButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 40,
  },
  broadcastButtonText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 15,
  },
  onboardingPromptCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
  },
  onboardingIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  onboardingTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.primary,
    marginBottom: 8,
  },
  onboardingText: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  onboardingButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  onboardingButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "bold",
  },
});