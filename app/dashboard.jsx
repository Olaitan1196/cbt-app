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
  Image,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../constants/colors";
import {
  getDb,
  getUnseenBroadcast,
  markBroadcastSeen,
} from "../database/localCache";
import { getRank } from "../utils/ranks";
import { getCurrentProfileWithDeviceCheck } from "../services/authService";
import { fetchActiveBroadcasts } from "../services/broadcastService";
import AdBanner from "../components/AdBanner";
import useInterstitialAd from "../hooks/useInterstitialAd";
import { PAYMENTS_ENABLED } from "../constants/featureFlags";
import { getSelectionError } from "../constants/subjectRules";

// JAMB is the only exam in this release.
const EXAM = { id: "jamb", name: "JAMB" };

// Quick check that the phone is really online (ads and competitions need data).
const hasInternet = async () => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch("https://clients3.google.com/generate_204", {
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.status === 204 || res.ok;
  } catch (e) {
    return false;
  }
};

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
  const [simStats, setSimStats] = useState({ total: 0, avg: 0 });

  const [showWelcome, setShowWelcome] = useState(false);
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const welcomeOpacity = useState(new Animated.Value(0))[0];
  const [activeBroadcast, setActiveBroadcast] = useState(null);
  const [broadcastModalVisible, setBroadcastModalVisible] = useState(false);

  const [hasSetup, setHasSetup] = useState(false);
  const [selectedSubjects, setSelectedSubjects] = useState([]);

  const { show: showNavInterstitial } = useInterstitialAd();

  // Anyone not on a paid tier sees ads (a missing tier counts as free).
  const isFree =
    !profile?.subscription_tier || profile.subscription_tier === "FREE";

  useEffect(() => {
    verifyAccessThenLoad();
  }, []);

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

      if (PAYMENTS_ENABLED && !freshProfile.is_paid) {
        const startDate = new Date(freshProfile.trial_start_date);
        const diffDays = Math.floor(
          (new Date() - startDate) / (1000 * 60 * 60 * 24),
        );
        if (diffDays > 3) {
          navigation.replace("TrialExpired", { profile: freshProfile });
          return;
        }
      }

      const subjects = freshProfile.selected_subjects || [];

      // Existing users whose saved subjects break the rules must re-select
      if (
        freshProfile.selected_exam_body &&
        getSelectionError(EXAM.id, subjects)
      ) {
        navigation.replace("OnboardingSubjectSelect", {
          selectedExam: EXAM,
          mustReselect: true,
        });
        return;
      }

      setCheckingAccess(false);
      setHasSetup(!!freshProfile.selected_exam_body);
      setSelectedSubjects(subjects);
      setLoading(false);

      loadStudentStats(freshProfile);
      checkForBroadcasts();
    } catch (error) {
      console.log("Dashboard access check error:", error);
      navigation.replace("Login");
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
      // Sessions are saved as "JAMB", the profile stores "jamb"
      const examBodyId = activeProfile.selected_exam_body?.toUpperCase();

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

      const sessions = db.getAllSync(
        `SELECT * FROM sessions
         WHERE ${whereClause}
         ORDER BY date_taken DESC
         LIMIT 3`,
        params,
      );
      setRecentSessions(sessions);

      const overall = db.getFirstSync(
        `SELECT COUNT(*) as total, AVG(score_percentage) as avg FROM sessions
         WHERE student_id = ? AND exam_body IN ('JAMB', 'JAMB_SIMULATION')`,
        [activeProfile.id],
      );
      setTotalAttempted(overall?.total || 0);

      const simulation = db.getFirstSync(
        `SELECT COUNT(*) as total, AVG(score_percentage) as avg FROM sessions
         WHERE student_id = ? AND exam_body = 'JAMB_SIMULATION'`,
        [activeProfile.id],
      );
      setSimStats({
        total: simulation?.total || 0,
        avg: Math.round(simulation?.avg || 0),
      });

      const avg = Math.round(overall?.avg || 0);
      setAverageScore(avg);

      const rank = getRank(avg);
      setCurrentRank(rank);

      if (rank.message) {
        setWelcomeMessage(rank.message(activeProfile.full_name));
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
    ]).start(() => setShowWelcome(false));
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  };

  const goToSubjectSetup = () =>
    navigation.navigate("OnboardingSubjectSelect", { selectedExam: EXAM });

  // Full-screen ad only at a natural break (when moving to another screen).
  const goWithAd = (go) => {
    if (isFree) {
      const adShown = showNavInterstitial(go);
      if (!adShown) go();
    } else {
      go();
    }
  };

  // Block the action when the phone is offline.
  const requireInternet = async (go) => {
    const online = await hasInternet();
    if (!online) {
      Alert.alert(
        "No Internet",
        "Please connect to the internet to continue.",
      );
      return;
    }
    go();
  };

  const openTopicFilter = (subject) =>
    navigation.navigate("TopicFilter", {
      student,
      examBody: EXAM.name.toUpperCase(),
      subject,
      institution: null,
    });

  const handleSubjectClick = (subject) =>
    requireInternet(() => openTopicFilter(subject));

  const handlePracticePress = () => {
    if (selectedSubjects.length === 0) {
      Alert.alert("Select Subjects", "Please select at least one subject first.");
      return;
    }
    requireInternet(() => goWithAd(() => openTopicFilter(selectedSubjects[0])));
  };

  const handleSimulationPress = () =>
    requireInternet(() =>
      goWithAd(() =>
        navigation.navigate("JambSimulation", {
          student,
          subjects: selectedSubjects,
        }),
      ),
    );

  const handleGeniusPress = () =>
    requireInternet(() =>
      goWithAd(() => navigation.navigate("GeniusCompetition", { student })),
    );

  if (checkingAccess || loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <ActivityIndicator size="large" color={COLORS.white} />
        <Text style={styles.loadingText}>Setting up your dashboard...</Text>
      </SafeAreaView>
    );
  }

  const Header = () => (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={styles.greeting}>{getGreeting()},</Text>
        <Text style={styles.studentName} numberOfLines={1}>
          {student?.name} 👋
        </Text>
        <Text style={styles.selectedExam}>🎓 {EXAM.name} Student</Text>
      </View>
      <View style={styles.logoBadge}>
        <Image
          source={require("../assets/icon.png")}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>
    </View>
  );

  const BottomNav = () => (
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
  );

  // First-time students who have not picked subjects yet
  if (!hasSetup) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
          <Header />
          <View style={styles.setupCard}>
            <Text style={styles.setupIcon}>📚</Text>
            <Text style={styles.setupTitle}>Complete Your Setup</Text>
            <Text style={styles.setupText}>
              Choose your subjects to get personalized practice questions and
              track your progress.
            </Text>
            <TouchableOpacity style={styles.setupButton} onPress={goToSubjectSetup}>
              <Text style={styles.setupButtonText}>Get Started</Text>
            </TouchableOpacity>
          </View>
          <BottomNav />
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

        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
          <Header />

          {/* STATS (overlap the header edge) */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{totalAttempted}</Text>
              <Text style={styles.statLabel}>Tests Taken</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{averageScore}%</Text>
              <Text style={styles.statLabel}>Average</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber} numberOfLines={1}>
                {currentRank?.name || "Novice"}
              </Text>
              <Text style={styles.statLabel}>Rank</Text>
            </View>
          </View>

          <View style={[styles.statsRow, { marginTop: 10 }]}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{simStats.total}</Text>
              <Text style={styles.statLabel}>Simulations Taken</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{simStats.avg}%</Text>
              <Text style={styles.statLabel}>Simulation Average</Text>
            </View>
          </View>

          {isFree && <AdBanner style={styles.adBanner} />}

          {/* PRACTICE */}
          <TouchableOpacity style={styles.practiceCard} onPress={handlePracticePress}>
            <Text style={styles.cardIcon}>📝</Text>
            <View style={styles.cardTextGroup}>
              <Text style={styles.practiceTitle}>Practice by Topic</Text>
              <Text style={styles.practiceSubtitle}>
                Past JAMB questions, filtered by topic
              </Text>
            </View>
            <Text style={styles.practiceArrow}>›</Text>
          </TouchableOpacity>

          {/* SIMULATION */}
          <TouchableOpacity style={styles.simulationCard} onPress={handleSimulationPress}>
            <Text style={styles.cardIcon}>🎯</Text>
            <View style={styles.cardTextGroup}>
              <Text style={styles.simulationTitle}>JAMB Simulation</Text>
              <Text style={styles.simulationSubtitle}>
                Full exam: 180 questions, 90 minutes
              </Text>
            </View>
            <Text style={styles.simulationArrow}>›</Text>
          </TouchableOpacity>

          {/* GENIUS COMPETITION (featured) */}
          <TouchableOpacity style={styles.geniusCard} onPress={handleGeniusPress}>
            <Text style={styles.geniusIcon}>🏆</Text>
            <View style={styles.cardTextGroup}>
              <View style={styles.featuredPill}>
                <Text style={styles.featuredPillText}>FEATURED</Text>
              </View>
              <Text style={styles.geniusTitle}>Genius Competition</Text>
              <Text style={styles.geniusSubtitle}>
                Compete with students nationwide and climb the tiers.
              </Text>
            </View>
            <Text style={styles.geniusArrow}>›</Text>
          </TouchableOpacity>

          {/* SUBJECTS */}
          <View style={styles.subjectsSection}>
            <View style={styles.subjectsHeader}>
              <Text style={styles.sectionTitleInline}>Your Subjects</Text>
              <TouchableOpacity onPress={goToSubjectSetup}>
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
                <Text style={styles.noSubjectsText}>No subjects selected yet</Text>
              )}
            </View>
            <TouchableOpacity style={styles.editSubjectsButton} onPress={goToSubjectSetup}>
              <Text style={styles.editSubjectsText}>Edit Subjects</Text>
            </TouchableOpacity>
          </View>

          {/* RECENT ACTIVITY */}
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
                  <Text style={styles.sessionDate}>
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

          <BottomNav />

          {isFree && <AdBanner style={styles.adBannerBottom} />}

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* BROADCAST MODAL */}
        <Modal
          visible={broadcastModalVisible}
          transparent={true}
          animationType="fade"
          onRequestClose={handleDismissBroadcast}
        >
          <View style={styles.broadcastOverlay}>
            <View style={styles.broadcastBox}>
              <Text style={styles.broadcastIcon}>📢</Text>
              <Text style={styles.broadcastTitle}>{activeBroadcast?.title}</Text>
              <Text style={styles.broadcastBody}>{activeBroadcast?.body}</Text>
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
    </>
  );
};

export default DashboardScreen;

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.primary },
  centerLoading: { justifyContent: "center", alignItems: "center" },
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingText: { marginTop: 12, fontSize: 14, color: COLORS.white },

  welcomeBanner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
    padding: 20,
    paddingTop: 50,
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
    paddingHorizontal: 22,
    paddingTop: 36,
    paddingBottom: 56,
    flexDirection: "row",
    alignItems: "center",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  greeting: { fontSize: 14, color: "rgba(255,255,255,0.7)" },
  studentName: {
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.white,
    marginTop: 2,
  },
  selectedExam: {
    fontSize: 12,
    color: "#7FD487",
    marginTop: 4,
    fontWeight: "700",
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  logoImage: { width: 52, height: 52 },

  statsRow: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 16,
    marginTop: -34,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    elevation: 3,
  },
  statNumber: { fontSize: 19, fontWeight: "bold", color: COLORS.primary },
  statLabel: { fontSize: 10, color: COLORS.textLight, marginTop: 4 },

  adBanner: { marginHorizontal: 16, marginTop: 16 },
  adBannerBottom: { marginHorizontal: 16, marginTop: 20 },

  cardIcon: { fontSize: 28, marginRight: 14 },
  cardTextGroup: { flex: 1 },

  practiceCard: {
    backgroundColor: COLORS.secondary,
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    elevation: 3,
  },
  practiceTitle: { fontSize: 16, fontWeight: "bold", color: COLORS.white },
  practiceSubtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    marginTop: 3,
  },
  practiceArrow: { fontSize: 26, color: "rgba(255,255,255,0.8)" },

  simulationCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 2,
    borderColor: COLORS.secondary,
    elevation: 2,
  },
  simulationTitle: { fontSize: 16, fontWeight: "bold", color: COLORS.primary },
  simulationSubtitle: { fontSize: 12, color: COLORS.textLight, marginTop: 3 },
  simulationArrow: { fontSize: 26, color: COLORS.secondary },

  geniusCard: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 18,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    elevation: 4,
  },
  geniusIcon: { fontSize: 36, marginRight: 14 },
  featuredPill: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.secondary,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 6,
  },
  featuredPillText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  geniusTitle: { fontSize: 18, fontWeight: "bold", color: COLORS.white },
  geniusSubtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
    marginTop: 3,
    lineHeight: 17,
  },
  geniusArrow: { fontSize: 28, color: "rgba(255,255,255,0.7)" },

  subjectsSection: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 16,
    padding: 16,
    elevation: 1,
  },
  subjectsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitleInline: { fontSize: 16, fontWeight: "bold", color: COLORS.textDark },
  subjectsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  subjectBadge: {
    backgroundColor: COLORS.secondaryLight,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  subjectBadgeText: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
  subjectBadgeArrow: { fontSize: 14, color: COLORS.secondary, fontWeight: "bold" },
  noSubjectsText: { fontSize: 13, color: COLORS.textLight, fontStyle: "italic" },
  editSubjectsButton: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 14,
  },
  editSubjectsText: { color: COLORS.primary, fontSize: 13, fontWeight: "700" },

  sectionTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: COLORS.textDark,
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 4,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    margin: 16,
    borderRadius: 14,
    padding: 28,
    alignItems: "center",
  },
  emptyIcon: { fontSize: 38, marginBottom: 10 },
  emptyText: { fontSize: 15, color: COLORS.textDark, fontWeight: "600" },
  emptySubText: {
    fontSize: 12,
    color: COLORS.textLight,
    textAlign: "center",
    marginTop: 6,
  },
  sessionCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 12,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderLeftWidth: 4,
    borderLeftColor: COLORS.secondary,
  },
  sessionSubject: { fontSize: 14, fontWeight: "600", color: COLORS.textDark },
  sessionDate: { fontSize: 11, color: COLORS.textLight, marginTop: 3 },
  sessionScore: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    padding: 8,
    minWidth: 50,
    alignItems: "center",
  },
  sessionScoreText: { color: COLORS.white, fontWeight: "bold", fontSize: 14 },

  bottomNav: {
    flexDirection: "row",
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: 24,
    borderRadius: 16,
    padding: 12,
    justifyContent: "space-around",
    elevation: 2,
  },
  navButton: { alignItems: "center", padding: 8 },
  navIcon: { fontSize: 24 },
  navLabel: {
    fontSize: 11,
    color: COLORS.textDark,
    marginTop: 4,
    fontWeight: "600",
  },

  setupCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    marginTop: -30,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    elevation: 3,
  },
  setupIcon: { fontSize: 48, marginBottom: 12 },
  setupTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.primary,
    marginBottom: 8,
  },
  setupText: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  setupButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 10,
    paddingVertical: 14,
    width: "100%",
    alignItems: "center",
  },
  setupButtonText: { color: COLORS.white, fontSize: 15, fontWeight: "bold" },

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
  broadcastIcon: { fontSize: 40, marginBottom: 10 },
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
  broadcastButtonText: { color: COLORS.white, fontWeight: "bold", fontSize: 15 },
});