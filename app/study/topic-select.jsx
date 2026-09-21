import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { getDb } from '../../database/localCache';

const StudyTopicSelectScreen = ({ route, navigation }) => {
  const { student } = route.params;
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState(null);

  const [topics, setTopics] = useState([]);
  const [checkingTopic, setCheckingTopic] = useState(null); // topic currently being verified

  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    try {
      setLoading(true);
      const db = await getDb();

      const userExamBody = student?.profile?.selected_exam_body || 'JAMB';

      const results = db.getAllSync(
        `SELECT DISTINCT subject FROM questions WHERE exam_body = ? ORDER BY subject ASC`,
        [userExamBody]
      );

      setSubjects(results.map((r) => r.subject));
    } catch (error) {
      console.log('Subject load error:', error);
      Alert.alert('Error', 'Failed to load subjects');
    } finally {
      setLoading(false);
    }
  };

  const handleSubjectSelect = async (subject) => {
    try {
      setSelectedSubject(subject);
      const db = await getDb();
      const userExamBody = student?.profile?.selected_exam_body || 'JAMB';

      const topicResults = db.getAllSync(
        `SELECT DISTINCT topic FROM questions 
         WHERE exam_body = ? AND subject = ? AND topic IS NOT NULL AND topic != ''
         ORDER BY topic ASC`,
        [userExamBody, subject]
      );

      setTopics(topicResults.map((t) => t.topic));
    } catch (error) {
      console.log('Topic load error:', error);
      Alert.alert('Error', 'Failed to load topics');
    }
  };

  const getAvailableCount = async (topic, subject) => {
    try {
      const db = await getDb();
      const userExamBody = student?.profile?.selected_exam_body || 'JAMB';

      const result = db.getFirstSync(
        `SELECT COUNT(*) as count FROM questions 
         WHERE exam_body = ? AND subject = ? AND topic = ?`,
        [userExamBody, subject, topic]
      );

      return result?.count || 0;
    } catch (error) {
      return 0;
    }
  };

  const handleTopicTap = async (topic) => {
    try {
      setCheckingTopic(topic);
      const count = await getAvailableCount(topic, selectedSubject);

      if (count === 0) {
        Alert.alert('No Questions', 'No questions available for this topic yet.');
        return;
      }

      navigation.navigate('StudyTutorial', {
        student,
        subject: selectedSubject,
        topic,
      });
    } catch (error) {
      console.log('Error handling topic tap:', error);
      Alert.alert('Error', 'Failed to open this topic');
    } finally {
      setCheckingTopic(null);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centerLoading]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading subjects...</Text>
      </SafeAreaView>
    );
  }

  // Subject selection view
  if (!selectedSubject) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Choose Subject</Text>
        </View>

        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>Select a Subject</Text>
          <Text style={styles.sectionSubtitle}>
            Pick a subject to start learning with Master Ajasa
          </Text>

          {subjects.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📂</Text>
              <Text style={styles.emptyText}>No subjects downloaded yet</Text>
              <Text style={styles.emptySubText}>
                Download study materials to get started!
              </Text>

              <TouchableOpacity
                style={styles.downloadNavButton}
                onPress={() =>
                  navigation.navigate('SubjectSelect', {
                    student: student,
                    examBody: student?.profile?.selected_exam_body || 'JAMB',
                    institution: null,
                  })
                }
              >
                <Text style={styles.downloadNavButtonText}>Go to Downloads</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.subjectsList}>
              {subjects.map((subject, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.subjectCard}
                  onPress={() => handleSubjectSelect(subject)}
                >
                  <Text style={styles.subjectCardEmoji}>📚</Text>
                  <Text style={styles.subjectCardName}>{subject}</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color={COLORS.secondary}
                  />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Topic selection view
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setSelectedSubject(null)}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>{selectedSubject}</Text>
          <Text style={styles.headerSubtitle}>Pick a topic to enter the classroom</Text>
        </View>
      </View>

      {topics.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📂</Text>
          <Text style={styles.emptyText}>No topics found for this subject</Text>
          <Text style={styles.emptySubText}>
            Try downloading more questions, or pick another subject.
          </Text>
        </View>
      ) : (
        <FlatList
          data={topics}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.topicCard}
              onPress={() => handleTopicTap(item)}
              disabled={checkingTopic === item}
            >
              <Text style={styles.topicBullet}>📌</Text>
              <Text style={styles.topicName}>{item}</Text>
              {checkingTopic === item ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Text style={styles.arrow}>›</Text>
              )}
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
};

export default StudyTopicSelectScreen;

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
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textLight,
    fontSize: 14,
  },
  header: {
    backgroundColor: COLORS.primary,
    padding: 20,
    paddingTop: 40,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  backButton: {
    marginTop: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 2,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: COLORS.textDark,
    paddingHorizontal: 16,
    paddingTop: 20,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: COLORS.textLight,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  subjectsList: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 10,
  },
  subjectCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    elevation: 1,
  },
  subjectCardEmoji: {
    fontSize: 24,
  },
  subjectCardName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textDark,
  },
  arrow: {
    fontSize: 22,
    color: COLORS.textLight,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 30,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textDark,
    textAlign: 'center',
  },
  emptySubText: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 30,
  },
  topicCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 1,
  },
  topicBullet: {
    fontSize: 16,
    marginRight: 12,
  },
  topicName: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textDark,
    fontWeight: '500',
  },
  downloadNavButton: {
    backgroundColor: COLORS.secondary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    elevation: 2,
  },
  downloadNavButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: 'bold',
  },
});