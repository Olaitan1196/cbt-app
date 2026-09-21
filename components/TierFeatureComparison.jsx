import React from 'react';
import { View, Text, ScrollView, StyleSheet, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';

const { width } = Dimensions.get('window');

export default function TierFeatureComparison({ style }) {
  const features = [
    { name: 'Practice Questions', free: '✓', premium: '✓', lifetime: '✓' },
    { name: 'Basic Topics', free: '✓', premium: '✓', lifetime: '✓' },
    { name: 'Ads', free: '✓', premium: '✗', lifetime: '✗' },
    { name: 'AI Explanations', free: '✗', premium: '✓', lifetime: '✓' },
    { name: 'Study Mode', free: '✗', premium: '✓', lifetime: '✓' },
    { name: 'Performance Analytics', free: '✗', premium: '✓', lifetime: '✓' },
    { name: 'Study Schedule', free: '✗', premium: '✓', lifetime: '✓' },
    { name: 'Lifetime Access', free: '✗', premium: '✗', lifetime: '✓' },
    { name: 'Priority Support', free: '✗', premium: '✗', lifetime: '✓' },
  ];

  return (
    <ScrollView style={[styles.container, style]} horizontal showsHorizontalScrollIndicator={false}>
      <View style={styles.table}>
        {/* Header Row */}
        <View style={styles.headerRow}>
          <View style={styles.featureNameColumn}>
            <Text style={styles.headerText}>Feature</Text>
          </View>
          <View style={styles.tierColumn}>
            <Text style={styles.headerText}>Free</Text>
          </View>
          <View style={styles.tierColumn}>
            <Text style={[styles.headerText, { color: '#1976d2' }]}>Premium</Text>
          </View>
          <View style={styles.tierColumn}>
            <Text style={[styles.headerText, { color: '#7b1fa2' }]}>Lifetime</Text>
          </View>
        </View>

        {/* Feature Rows */}
        {features.map((feature, idx) => (
          <View
            key={idx}
            style={[styles.row, idx % 2 === 0 && styles.rowAlt]}
          >
            <View style={styles.featureNameColumn}>
              <Text style={styles.featureName}>{feature.name}</Text>
            </View>
            <View style={styles.tierColumn}>
              <Text style={styles.cellValue(feature.free)}>
                {feature.free}
              </Text>
            </View>
            <View style={styles.tierColumn}>
              <Text style={styles.cellValue(feature.premium)}>
                {feature.premium}
              </Text>
            </View>
            <View style={styles.tierColumn}>
              <Text style={styles.cellValue(feature.lifetime)}>
                {feature.lifetime}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
  },
  row: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  rowAlt: {
    backgroundColor: '#fafafa',
  },
  featureNameColumn: {
    width: 150,
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  tierColumn: {
    width: 90,
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
  },
  headerText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.white,
    textAlign: 'center',
  },
  featureName: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textDark,
  },
  cellValue: (value) => ({
    fontSize: 14,
    fontWeight: '600',
    color: value === '✓' ? COLORS.success : COLORS.error,
  }),
});