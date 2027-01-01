import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  Alert,
  TouchableOpacity,
  Linking,
} from "react-native";
import * as Application from "expo-application";
import { checkForUpdate } from "../utils/versionCheck";
import { getCurrentProfileWithDeviceCheck } from "../services/authService";
import { hasCompletedOnboarding } from "../utils/onboarding";
import { COLORS } from "../constants/colors";
import { PAYMENTS_ENABLED } from "../constants/featureFlags";

// Stops the optional prompt showing again after login in the same session
let optionalPromptShown = false;

const openPlayStore = async () => {
  const id = Application.applicationId;
  try {
    await Linking.openURL(`market://details?id=${id}`);
  } catch (error) {
    Linking.openURL(
      `https://play.google.com/store/apps/details?id=${id}`,
    ).catch(() => {});
  }
};

const askToUpdate = () =>
  new Promise((resolve) => {
    Alert.alert(
      "Update Available",
      "A new version of PassOnce is on the Play Store.",
      [
        { text: "Later", style: "cancel", onPress: resolve },
        {
          text: "Update",
          onPress: () => {
            openPlayStore();
            resolve();
          },
        },
      ],
    );
  });

export default function SplashScreen({ navigation }) {
  const [updateRequired, setUpdateRequired] = useState(false);
  useEffect(() => {
    const checkSession = async () => {
      try {
        const update = await checkForUpdate();

        if (update === "required") {
          setUpdateRequired(true);
          return;
        }

        if (update === "optional" && !optionalPromptShown) {
          optionalPromptShown = true;
          await askToUpdate();
        }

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
        if (PAYMENTS_ENABLED && !profile.is_paid && !isSubscribed) {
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
          navigation.replace("OnboardingSubjectSelect", {
            selectedExam: { id: "jamb", name: "JAMB" },
          });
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

  if (updateRequired) {
    return (
      <View style={styles.container}>
        <Text style={styles.updateTitle}>Update Required</Text>
        <Text style={styles.updateText}>
          Please update PassOnce from the Play Store to continue.
        </Text>
        <TouchableOpacity style={styles.updateButton} onPress={openPlayStore}>
          <Text style={styles.updateButtonText}>Update Now</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Image
        source={require("../assets/splash-logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <ActivityIndicator
        size="large"
        color={COLORS.secondary}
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
  logo: {
    width: "75%",
    height: 320,
  },
  spinner: {
    marginTop: 20,
  },
  updateTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  updateText: {
    fontSize: 15,
    color: "#666",
    textAlign: "center",
    marginTop: 12,
    paddingHorizontal: 30,
  },
  updateButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 40,
    marginTop: 24,
  },
  updateButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});