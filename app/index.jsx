import React, { useEffect } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { getCurrentProfileWithDeviceCheck } from "../services/authService";
import { hasCompletedOnboarding } from "../utils/onboarding";
import { COLORS } from "../constants/colors";

export default function SplashScreen({ navigation }) {
  useEffect(() => {
    const checkSession = async () => {
      try {
        // Ask Supabase: is anyone logged in right now, and is THIS
        // the authorized device for that account?
        const { profile, kickedOut } = await getCurrentProfileWithDeviceCheck();

        if (kickedOut) {
          // This account was logged in on a different device.
          // This phone has been signed out automatically.
          navigation.replace("Login", { kickedOut: true });
          return;
        }

        if (!profile) {
          // Nobody is logged in. Send them to the Login screen.
          navigation.replace("Login");
          return;
        }

        // Check if they have subscription (new feature)
        const isSubscribed = profile.subscription_tier && profile.subscription_tier !== 'FREE';
        
        // Check trial expiry
        if (!profile.is_paid && !isSubscribed) {
          const startDate = new Date(profile.trial_start_date);
          const today = new Date();
          const diffDays = Math.floor(
            (today - startDate) / (1000 * 60 * 60 * 24),
          );
          if (diffDays > 3) {
            navigation.replace("TrialExpired", { profile });
            return;
          }
        }

        // Check if they've met Master Ajasa yet
        if (!profile.has_met_master_ajasa) {
          navigation.replace("MasterAjasaWelcome");
          return;
        }

        // Check if they completed onboarding
        // Check if they completed onboarding
        const completed = await hasCompletedOnboarding(profile.id);
        console.log("🔍 Onboarding Check:", {
          userId: profile.id,
          completed: completed,
          timestamp: new Date().toISOString(),
        });

        if (!completed) {
          // First time user - send to onboarding
          console.log("✅ Showing onboarding screens");
          navigation.replace("OnboardingExamSelect");
          return;
        }

        console.log("⏭️ Skipping onboarding, going to dashboard");

        // Logged in, authorized device, has access, and completed onboarding
        navigation.replace("Dashboard", { profile });
      } catch (error) {
        console.log("Splash session check error:", error);
        navigation.replace("Login");
      }
    };

    checkSession();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>PassOnce CBT</Text>
      <ActivityIndicator
        size="large"
        color={COLORS.primary}
        style={styles.spinner}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  spinner: {
    marginTop: 20,
  },
});