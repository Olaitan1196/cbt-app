import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  Alert,
  TextInput,
  RefreshControl,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../constants/colors";
import { supabase } from "../lib/supabase";
import SubscriptionBadge from "../components/SubscriptionBadge";
import TierFeatureComparison from "../components/TierFeatureComparison";

// Definition of purchasable plans
const AVAILABLE_PLANS = [
  {
    id: "standard_access",
    title: "Standard Access",
    price: "₦1,500",
    rawPrice: 1500,
    duration: "1 Year Access",
    description: "Full access to UTME/WAEC past questions & solutions.",
    tier: "STANDARD",
  },
  {
    id: "premium_access",
    title: "Premium Access",
    price: "₦3,000",
    rawPrice: 3000,
    duration: "Lifetime Access",
    description: "All features unlocked + CBT Simulations & Offline Access.",
    tier: "PREMIUM",
    isPopular: true,
  },
];

export default function SubscriptionScreen({ route }) {
  const navigation = useNavigation();
  const student = route?.params?.student || null;

  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState(false);
  const [activationCode, setActivationCode] = useState("");
  const [currentSubscription, setCurrentSubscription] = useState({
    tier: "FREE",
    subscriptionEnd: null,
  });
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchCurrentSubscription();
  }, []);

  const fetchCurrentSubscription = async () => {
    try {
      setLoading(true);
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        Alert.alert("Authentication Error", "Please log in to continue.");
        return;
      }

      // 1. Fetch tier from profiles table
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("subscription_tier")
        .eq("id", user.id)
        .single();

      if (profileError) {
        console.error("Error fetching profile:", profileError);
      }

      // 2. Fetch active subscription details
      const { data: subData } = await supabase
        .from("user_subscription")
        .select("tier, subscription_end, is_active")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      setCurrentSubscription({
        tier: profile?.subscription_tier || subData?.tier || "FREE",
        subscriptionEnd: subData?.subscription_end || null,
      });
    } catch (err) {
      console.error("Error fetching subscription:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSelectPlan = (plan) => {
    navigation.navigate("Payment", {
      student,
      plan,
    });
  };

  const handleRedeemCode = async () => {
    const cleanCode = activationCode.trim().toUpperCase();

    if (!cleanCode) {
      Alert.alert("Input Required", "Please enter an activation code.");
      return;
    }

    try {
      setRedeeming(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Error", "You must be logged in to redeem a code.");
        return;
      }

      const { data, error } = await supabase.functions.invoke(
        "validate-activation-code",
        {
          body: {
            code: cleanCode,
            userId: user.id,
          },
        }
      );

      if (error) {
        throw new Error(error.message || "Failed to validate activation code.");
      }

      if (data && !data.success) {
        Alert.alert("Activation Failed", data.error || "Invalid code.");
        return;
      }

      Alert.alert(
        "🎉 Success!",
        data?.message || "Your subscription has been activated successfully!",
        [
          {
            text: "OK",
            onPress: () => {
              setActivationCode("");
              fetchCurrentSubscription();
            },
          },
        ]
      );
    } catch (err) {
      Alert.alert(
        "Error",
        err.message || "An unexpected error occurred while redeeming."
      );
    } finally {
      setRedeeming(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "Never (Lifetime Access)";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-NG", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Subscription Plan</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchCurrentSubscription();
            }}
          />
        }
      >
        {/* Current Status Card */}
        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>CURRENT PLAN</Text>

          {loading ? (
            <ActivityIndicator
              size="small"
              color={COLORS.secondary}
              style={{ marginVertical: 10 }}
            />
          ) : (
            <View style={styles.tierContainer}>
              <Text style={styles.tierName}>{currentSubscription.tier}</Text>
              {SubscriptionBadge && (
                <SubscriptionBadge tier={currentSubscription.tier} />
              )}
            </View>
          )}

          {currentSubscription.tier !== "FREE" && (
            <View style={styles.expiryBox}>
              <Ionicons
                name="calendar-outline"
                size={16}
                color={COLORS.textLight}
              />
              <Text style={styles.expiryText}>
                {currentSubscription.tier === "LIFETIME" ||
                currentSubscription.tier === "PREMIUM"
                  ? "Lifetime Access • No Renewal Needed"
                  : `Renews/Expires: ${formatDate(
                      currentSubscription.subscriptionEnd
                    )}`}
              </Text>
            </View>
          )}
        </View>

        {/* Actionable Plan Selection Cards */}
        <View style={styles.sectionHeaderContainer}>
          <Text style={styles.sectionHeader}>Choose an Upgrade Plan</Text>
          <Text style={styles.sectionSubHeader}>
            Select a plan to unlock full CBT practice features
          </Text>
        </View>

        {AVAILABLE_PLANS.map((plan) => {
          const isCurrentPlan =
            currentSubscription.tier.toUpperCase() === plan.tier;

          return (
            <View
              key={plan.id}
              style={[
                styles.planCard,
                plan.isPopular && styles.popularPlanCard,
              ]}
            >
              {plan.isPopular && (
                <View style={styles.popularBadge}>
                  <Text style={styles.popularBadgeText}>MOST POPULAR</Text>
                </View>
              )}

              <View style={styles.planHeaderRow}>
                <View>
                  <Text style={styles.planTitle}>{plan.title}</Text>
                  <Text style={styles.planDuration}>{plan.duration}</Text>
                </View>
                <Text style={styles.planPrice}>{plan.price}</Text>
              </View>

              <Text style={styles.planDescription}>{plan.description}</Text>

              <TouchableOpacity
                style={[
                  styles.selectPlanButton,
                  isCurrentPlan && styles.activePlanButton,
                ]}
                disabled={isCurrentPlan}
                onPress={() => handleSelectPlan(plan)}
              >
                <Text
                  style={[
                    styles.selectPlanButtonText,
                    isCurrentPlan && styles.activePlanButtonText,
                  ]}
                >
                  {isCurrentPlan ? "Current Active Plan" : "Upgrade Now"}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}

        {/* Activation Code Box */}
        <View style={styles.activationCard}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="key-outline" size={22} color={COLORS.secondary} />
            <Text style={styles.activationTitle}>Redeem Activation Code</Text>
          </View>
          <Text style={styles.activationSubtitle}>
            Purchased an activation code via Bank Transfer or Paystack agent?
            Enter your code below to activate.
          </Text>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.codeInput}
              placeholder="e.g. PREM-892X-KEY9"
              placeholderTextColor={COLORS.textLight}
              value={activationCode}
              onChangeText={setActivationCode}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={[
                styles.redeemButton,
                redeeming && styles.disabledButton,
              ]}
              onPress={handleRedeemCode}
              disabled={redeeming}
            >
              {redeeming ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.redeemButtonText}>Activate</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Feature Comparison Table */}
        {TierFeatureComparison && (
          <View style={styles.comparisonContainer}>
            <Text style={styles.sectionHeader}>Feature Comparison</Text>
            <TierFeatureComparison
              currentTier={currentSubscription.tier}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.primary,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.white,
  },
  scrollContent: {
    padding: 16,
  },
  statusCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textLight,
    letterSpacing: 0.8,
  },
  tierContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 8,
  },
  tierName: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.textDark,
  },
  expiryBox: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    gap: 6,
  },
  expiryText: {
    fontSize: 13,
    color: COLORS.textLight,
  },
  sectionHeaderContainer: {
    marginBottom: 12,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textDark,
  },
  sectionSubHeader: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 2,
  },
  planCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    position: "relative",
  },
  popularPlanCard: {
    borderColor: COLORS.secondary,
    borderWidth: 2,
  },
  popularBadge: {
    position: "absolute",
    top: -12,
    right: 16,
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  popularBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "800",
  },
  planHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  planTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textDark,
  },
  planDuration: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 2,
  },
  planPrice: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.primary,
  },
  planDescription: {
    fontSize: 13,
    color: COLORS.textDark,
    lineHeight: 18,
    marginBottom: 16,
  },
  selectPlanButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  selectPlanButtonText: {
    color: COLORS.white,
    fontWeight: "700",
    fontSize: 14,
  },
  activePlanButton: {
    backgroundColor: COLORS.border,
  },
  activePlanButtonText: {
    color: COLORS.textLight,
  },
  activationCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  activationTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.textDark,
  },
  activationSubtitle: {
    fontSize: 13,
    color: COLORS.textLight,
    lineHeight: 18,
    marginBottom: 16,
  },
  inputContainer: {
    flexDirection: "row",
    gap: 10,
  },
  codeInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textDark,
    backgroundColor: COLORS.background,
  },
  redeemButton: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 20,
    height: 48,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  disabledButton: {
    opacity: 0.6,
  },
  redeemButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  comparisonContainer: {
    marginTop: 12,
    marginBottom: 20,
  },
});