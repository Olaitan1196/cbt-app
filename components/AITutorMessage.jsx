import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../constants/colors';

export default function AITutorMessage({ message, type = 'explanation', style }) {
  // type can be: 'explanation', 'hint', 'correction', 'encouragement'

  const getTypeStyles = () => {
    switch (type) {
      case 'hint':
        return { bg: '#e8f5e9', icon: '💡', borderColor: COLORS.success };
      case 'correction':
        return { bg: '#ffebee', icon: '❌', borderColor: COLORS.error };
      case 'encouragement':
        return { bg: '#f3e5f5', icon: '🎉', borderColor: COLORS.secondary };
      case 'explanation':
      default:
        return { bg: '#e3f2fd', icon: '🤖', borderColor: COLORS.primary };
    }
  };

  const typeStyles = getTypeStyles();

  return (
    <View style={[styles.container, { backgroundColor: typeStyles.bg, borderLeftColor: typeStyles.borderColor }, style]}>
      <Text style={styles.icon}>{typeStyles.icon}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderLeftWidth: 4,
    borderRadius: 8,
    padding: 12,
    marginVertical: 8,
    gap: 12,
    alignItems: 'flex-start',
  },
  icon: {
    fontSize: 18,
    marginTop: 2,
  },
  message: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textDark,
    lineHeight: 18,
    fontWeight: '500',
  },
});