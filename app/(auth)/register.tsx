import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, Screen } from '../../src/components';
import { requireSupabase } from '../../src/lib/supabase';
import { useMotionEnabled } from '../../src/hooks/useMotion';

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function Register() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const register = async () => {
    if (status === 'loading') return;
    setError(null);
    setNotice(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (trimmedName.length < 2) {
      setStatus('error');
      setError('Enter your display name (at least 2 characters).');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatus('error');
      setError('Enter a valid email address.');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }
    if (password.length < 8) {
      setStatus('error');
      setError('Password must be at least 8 characters.');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }

    setStatus('loading');
    try {
      const client = requireSupabase();
      const { data, error: err } = await client.auth.signUp({
        email: trimmedEmail,
        password,
        options: { data: { display_name: trimmedName } },
      });
      if (err) throw err;

      if (!data.session) {
        // Email confirmation enabled on the project.
        setStatus('success');
        setNotice('Account created. Check your inbox to confirm your email, then sign in.');
        setTimeout(() => router.replace('/(auth)/login'), 2200);
        return;
      }

      // Session issued immediately — create the profile row via RPC-free upsert
      // is handled by the DB trigger; proceed to profile setup.
      setStatus('success');
      setTimeout(() => router.replace('/(auth)/setup-profile'), 600);
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : 'Registration failed. Retry shortly.');
      setTimeout(() => setStatus('idle'), 2500);
    }
  };

  return (
    <Screen padded={false}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Animated.View entering={motionEnabled ? FadeInDown.duration(360) : undefined} style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Create your account</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Join CivicEye AI and start making your city better.
            </Text>
          </Animated.View>

          <GlassCard style={styles.form} enterDelay={motionEnabled ? 120 : -1}>
            <Text style={[styles.label, { color: colors.textMuted }]}>DISPLAY NAME</Text>
            <TextInput
              testID="register-name"
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.border }]}
              placeholder="e.g. Priya Sharma"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={setName}
              editable={status !== 'loading'}
            />

            <Text style={[styles.label, { color: colors.textMuted, marginTop: 16 }]}>EMAIL</Text>
            <TextInput
              testID="register-email"
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.border }]}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              editable={status !== 'loading'}
            />

            <Text style={[styles.label, { color: colors.textMuted, marginTop: 16 }]}>PASSWORD</Text>
            <TextInput
              testID="register-password"
              style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.border }]}
              secureTextEntry
              placeholder="At least 8 characters"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              editable={status !== 'loading'}
              onSubmitEditing={register}
            />

            {error ? (
              <Animated.View entering={motionEnabled ? FadeInDown.duration(200) : undefined} style={styles.errorRow} accessibilityRole="alert">
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </Animated.View>
            ) : null}
            {notice ? (
              <Animated.View entering={motionEnabled ? FadeInDown.duration(200) : undefined} style={styles.errorRow} accessibilityRole="alert">
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={[styles.errorText, { color: colors.success }]}>{notice}</Text>
              </Animated.View>
            ) : null}

            <AnimatedButton
              testID="register-submit"
              label="Create Account"
              loadingLabel="Creating account…"
              status={status}
              onPress={register}
              style={styles.submit}
            />
          </GlassCard>

          <View style={styles.footer}>
            <Text style={{ color: colors.textSecondary }}>Already registered? </Text>
            <AnimatedButton
              testID="register-go-login"
              label="Sign in"
              variant="ghost"
              onPress={() => router.back()}
              textStyle={{ color: colors.accent, fontSize: 14, fontWeight: '700' }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xl },
  header: { alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 6, paddingHorizontal: 24 },
  form: { width: '100%' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  input: { height: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  errorText: { fontSize: 13, flex: 1 },
  submit: { marginTop: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
