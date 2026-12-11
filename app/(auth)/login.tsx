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
import { requireSupabase, supabase } from '../../src/lib/supabase';
import { isSupabaseConfigured } from '../../src/lib/env';
import { useMotionEnabled } from '../../src/hooks/useMotion';

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function Login() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const signIn = async () => {
    if (status === 'loading') return;
    setError(null);

    if (!email.trim() || !password) {
      setStatus('error');
      setError('Enter your email and password.');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus('error');
      setError('Enter a valid email address.');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }

    setStatus('loading');
    try {
      const client = requireSupabase();
      const { data, error: err } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) throw err;
      if (!data.session) throw new Error('No session returned. Try again.');
      setStatus('success');
      setTimeout(() => router.replace('/(tabs)'), 600);
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : 'Sign in failed. Check your connection and retry.');
      setTimeout(() => setStatus('idle'), 2500);
    }
  };

  if (!isSupabaseConfigured()) {
    return (
      <Screen>
        <View style={styles.center}>
          <GlassCard style={styles.configCard}>
            <Ionicons name="cloud-offline" size={44} color={colors.warning} />
            <Text style={[styles.configTitle, { color: colors.textPrimary }]}>Configuration needed</Text>
            <Text style={[styles.configBody, { color: colors.textSecondary }]}>
              Supabase is not configured. Copy .env.example to .env and set
              EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart
              the development server.
            </Text>
          </GlassCard>
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Animated.View entering={motionEnabled ? FadeInDown.duration(360) : undefined} style={styles.header}>
            <View style={[styles.logo, { backgroundColor: colors.accent }]}>
              <Ionicons name="eye" size={30} color="#FFF" />
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Sign in to continue reporting and tracking civic issues.
            </Text>
          </Animated.View>

          <GlassCard style={styles.form} enterDelay={motionEnabled ? 120 : -1}>
            <Text style={[styles.label, { color: colors.textMuted }]}>EMAIL</Text>
            <TextInput
              testID="login-email"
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
            <View style={[styles.passwordRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <TextInput
                testID="login-password"
                style={[styles.passwordInput, { color: colors.textPrimary }]}
                secureTextEntry={!showPassword}
                autoComplete="password"
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                editable={status !== 'loading'}
                onSubmitEditing={signIn}
              />
              <Ionicons
                name={showPassword ? 'eye-off' : 'eye'}
                size={20}
                color={colors.textMuted}
                onPress={() => setShowPassword((v) => !v)}
                suppressHighlighting
              />
            </View>

            {error ? (
              <Animated.View entering={motionEnabled ? FadeInDown.duration(200) : undefined} style={styles.errorRow} accessibilityRole="alert">
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </Animated.View>
            ) : null}

            <AnimatedButton
              testID="login-submit"
              label="Sign In"
              loadingLabel="Signing in…"
              status={status}
              onPress={signIn}
              style={styles.submit}
            />

            <AnimatedButton
              testID="login-forgot"
              label="Forgot password?"
              variant="ghost"
              onPress={() => router.push('/(auth)/reset-password')}
              textStyle={{ color: colors.secondary, fontSize: 14 }}
            />
          </GlassCard>

          <View style={styles.footer}>
            <Text style={{ color: colors.textSecondary }}>No account yet? </Text>
            <AnimatedButton
              testID="login-go-register"
              label="Create one"
              variant="ghost"
              onPress={() => router.push('/(auth)/register')}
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  configCard: { alignItems: 'center', maxWidth: 400 },
  configTitle: { fontSize: 18, fontWeight: '700', marginTop: 12 },
  configBody: { fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  header: { alignItems: 'center', marginBottom: 28 },
  logo: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '800', marginTop: 16, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 6, paddingHorizontal: 24, lineHeight: 20 },
  form: { width: '100%' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  input: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  passwordRow: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  passwordInput: { flex: 1, fontSize: 15, height: '100%' },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  errorText: { fontSize: 13, flex: 1 },
  submit: { marginTop: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
