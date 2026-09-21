import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';

const { width, height } = Dimensions.get('window');

export default function AdInterstitial({ visible, onClose }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.adContainer}>
          {/* Close Button */}
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close-circle" size={32} color={COLORS.textLight} />
          </TouchableOpacity>

          {/* Ad Content */}
          <View style={styles.content}>
            <Text style={styles.adIcon}>🎓</Text>
            <Text style={styles.adTitle}>Upgrade to Premium</Text>
            <Text style={styles.adDescription}>
              Remove ads and unlock unlimited study sessions with AI tutoring
            </Text>

            {/* CTA Button */}
            <TouchableOpacity style={styles.ctaButton}>
              <Text style={styles.ctaText}>Learn More</Text>
            </TouchableOpacity>

            {/* Skip Button */}
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.skipText}>Skip</Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  adContainer: {
    width: width * 0.85,
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  content: {
    alignItems: 'center',
    marginTop: 20,
  },
  adIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  adTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 8,
    textAlign: 'center',
  },
  adDescription: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  ctaButton: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
    width: '100%',
    alignItems: 'center',
  },
  ctaText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  skipText: {
    color: COLORS.textLight,
    fontSize: 14,
    fontWeight: '500',
  },
});