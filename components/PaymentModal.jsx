import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';

const { width } = Dimensions.get('window');

export default function PaymentModal({
  visible,
  onClose,
  onSelectTier,
  loading = false,
}) {
  const tiers = [
    {
      id: 'premium',
      name: 'Premium',
      price: '₦2,000',
      period: '/month',
      features: [
        'Unlimited practice questions',
        'AI explanations for wrong answers',
        'Ad-free experience',
        'Study mode unlocked',
        'Performance analytics',
      ],
      icon: '⭐',
      recommended: true,
    },
    {
      id: 'lifetime',
      name: 'Lifetime',
      price: '₦10,000',
      period: 'one-time',
      features: [
        'All Premium features',
        'Lifetime access',
        'Priority support',
        'Exclusive study materials',
        'AI tutor unlimited',
      ],
      icon: '👑',
      recommended: false,
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Choose Your Plan</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={COLORS.textDark} />
            </TouchableOpacity>
          </View>

          {/* Tiers */}
          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {tiers.map((tier) => (
              <TouchableOpacity
                key={tier.id}
                style={[
                  styles.tierCard,
                  tier.recommended && styles.tierCardRecommended,
                ]}
                onPress={() => onSelectTier(tier.id)}
                disabled={loading}
              >
                {tier.recommended && (
                  <View style={styles.recommendedBadge}>
                    <Text style={styles.recommendedText}>Recommended</Text>
                  </View>
                )}

                <Text style={styles.tierIcon}>{tier.icon}</Text>
                <Text style={styles.tierName}>{tier.name}</Text>
                <Text style={styles.price}>{tier.price}</Text>
                <Text style={styles.period}>{tier.period}</Text>

                <View style={styles.featuresList}>
                  {tier.features.map((feature, idx) => (
                    <View key={idx} style={styles.featureItem}>
                      <Ionicons
                        name="checkmark-circle"
                        size={16}
                        color={COLORS.success}
                      />
                      <Text style={styles.featureText}>{feature}</Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  style={[
                    styles.selectButton,
                    tier.recommended && styles.selectButtonPrimary,
                  ]}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={COLORS.white} size="small" />
                  ) : (
                    <Text style={styles.selectButtonText}>Select Plan</Text>
                  )}
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.continueFreeTier}>Continue with Free Tier</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: 100,
    paddingTop: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  closeButton: {
    padding: 8,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  tierCard: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  tierCardRecommended: {
    borderColor: COLORS.secondary,
    backgroundColor: '#fff9f9',
  },
  recommendedBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
  },
  recommendedText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  tierIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  tierName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 4,
  },
  price: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.secondary,
  },
  period: {
    fontSize: 12,
    color: COLORS.textLight,
    marginBottom: 12,
  },
  featuresList: {
    gap: 8,
    marginBottom: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    fontSize: 12,
    color: COLORS.textDark,
  },
  selectButton: {
    backgroundColor: COLORS.border,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  selectButtonPrimary: {
    backgroundColor: COLORS.secondary,
  },
  selectButtonText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 14,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  continueFreeTier: {
    color: COLORS.textLight,
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '500',
  },
});