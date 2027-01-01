import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { updatePassword, verifyResetCode, logoutStudent } from '../services/authService';
import AppTextInput from '../components/AppTextInput';
import { COLORS } from '../constants/colors';

export default function ResetPasswordScreen({ navigation, route }) {
  const email = route.params?.email;
  const [code, setCode] = useState('');
  const verifiedRef = useRef(false);

  // If the student leaves after the code was accepted but before
  // the password changed, do not leave them signed in.
  useEffect(() => {
    return () => {
      if (verifiedRef.current) {
        logoutStudent().catch(() => {});
      }
    };
  }, []);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (code.trim().length !== 6 || !newPassword || !confirmPassword) {
      Alert.alert('Missing Info', 'Please enter the 6-digit code and fill in both password fields.');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Password Too Short', 'Your password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords Do Not Match', 'Please make sure both passwords match.');
      return;
    }

    setLoading(true);
    try {
      // A code works only once, so skip this on a second attempt
      if (!verifiedRef.current) {
        await verifyResetCode(email, code);
        verifiedRef.current = true;
      }
      await updatePassword(newPassword);
      verifiedRef.current = false;
      await logoutStudent().catch(() => {});
      Alert.alert(
        'Password Updated',
        'Your password has been changed successfully. Please log in with your new password.',
        [{ text: 'OK', onPress: () => navigation.replace('Login') }]
      );
    } catch (error) {
      Alert.alert(
        'Could Not Update Password',
        error.message || 'This code may have expired. Please request a new one.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Set New Password</Text>
      <Text style={styles.subtitle}>
        Enter a new password for your account.
      </Text>

      <Text style={styles.label}>6-Digit Code</Text>
      <View style={styles.passwordRow}>
        <AppTextInput
          style={styles.passwordInput}
          placeholder="Enter the code from your email"
          placeholderTextColor={COLORS.textLight}
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          maxLength={6}
        />
      </View>

      <Text style={styles.label}>New Password</Text>
      <View style={styles.passwordRow}>
        <AppTextInput
          style={styles.passwordInput}
          placeholder="Enter new password"
          placeholderTextColor={COLORS.textLight}
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry={!showPassword}
        />
        <TouchableOpacity
          style={styles.eyeButton}
          onPress={() => setShowPassword(!showPassword)}
        >
          <Ionicons
            name={showPassword ? 'eye-off' : 'eye'}
            size={20}
            color={COLORS.textLight}
          />
        </TouchableOpacity>
      </View>

      <Text style={styles.label}>Confirm New Password</Text>
      <View style={styles.passwordRow}>
        <AppTextInput
          style={styles.passwordInput}
          placeholder="Re-enter new password"
          placeholderTextColor={COLORS.textLight}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showConfirmPassword}
        />
        <TouchableOpacity
          style={styles.eyeButton}
          onPress={() => setShowConfirmPassword(!showConfirmPassword)}
        >
          <Ionicons
            name={showConfirmPassword ? 'eye-off' : 'eye'}
            size={20}
            color={COLORS.textLight}
          />
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.button} onPress={handleReset} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Update Password</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.replace('ForgotPassword')} disabled={loading}>
        <Text style={{ textAlign: 'center', color: COLORS.primary, marginTop: 20 }}>
          Request a new code
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 10,
    marginBottom: 30,
    lineHeight: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    color: '#333',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#fff',
    marginBottom: 10,
  },
  passwordInput: {
    flex: 1,
    padding: 12,
    fontSize: 15,
    color: COLORS.textDark,
  },
  eyeButton: {
    paddingHorizontal: 12,
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});