import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../constants/colors';

export default function SubscriptionBadge({ tier = 'FREE', style }) {
  const getTierColors = () => {
    switch (tier) {
      case 'PREMIUM':
        return { bg: '#e3f2fd', text: '#1976d2', icon: '⭐' };
      case 'LIFETIME':
        return { bg: '#f3e5f5', text: '#7b1fa2', icon: '👑' };
      default:
        return { bg: '#f5f5f5', text: COLORS.textLight, icon: '🎯' };
    }
  };

  const colors = getTierColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }, style]}>
      <Text style={styles.icon}>{colors.icon}</Text>
      <Text style={[styles.text, { color: colors.text }]}>
        {tier}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  icon: {
    fontSize: 14,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});