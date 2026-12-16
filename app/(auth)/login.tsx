import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../src/theme';
import {
  AnimatedButton,
  AuthField,
  AuthShell,
  GlassCard,
  Screen,
  SocialAuth,
} from '../../src/components';
import { requireSupabase } from '../../src/lib/supabase';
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
        <AuthShell title="Sign in">
          <Animated.View entering={motionEnabled ? FadeInDown.duration(360) : undefined} style={styles.header}>
            <LinearGradient colors={[colors.accentFill, '#36A4D5']} style={styles.brandMark}>
              <Ionicons name="eye" size={25} color="#FFFFFF" />
            </LinearGradient>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>CIVICEYE AI · COMMUNITY</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Sign in to continue reporting and tracking civic issues.
            </Text>
          </Animated.View>

          <GlassCard style={styles.formCard} enterDelay={-1}>
          <Animated.View entering={motionEnabled ? FadeInDown.duration(360).delay(80) : undefined} style={styles.form}>
            <AuthField
              testID="login-email"
              icon="mail-outline"
              accessibilityLabel="Email address"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
              editable={status !== 'loading'}
            />

            <View style={styles.passwordGap}>
              <AuthField
                testID="login-password"
                icon="lock-closed-outline"
                accessibilityLabel="Password"
                placeholder="••••••••"
                autoComplete="password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                editable={status !== 'loading'}
                onSubmitEditing={signIn}
                returnKeyType="go"
              />
              <Pressable
                testID="login-forgot"
                onPress={() => router.push('/(auth)/reset-password')}
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
                style={styles.forgot}
                hitSlop={8}
              >
                <Text style={[styles.forgotText, { color: colors.accent }]}>Forgot password?</Text>
              </Pressable>
            </View>

            {error ? (
              <Animated.View
                entering={motionEnabled ? FadeInDown.duration(200) : undefined}
                style={styles.errorRow}
                accessibilityRole="alert"
              >
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </Animated.View>
            ) : null}

            <AnimatedButton
              testID="login-submit"
              label="Sign In  →"
              loadingLabel="Signing in…"
              status={status}
              variant="primary"
              size="lg"
              onPress={signIn}
              style={styles.submit}
            />

            <SocialAuth />

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>No account yet? </Text>
              <Pressable
                testID="login-go-register"
                onPress={() => router.push('/(auth)/register')}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={[styles.footerLink, { color: colors.accent }]}>Create one</Text>
              </Pressable>
            </View>
          </Animated.View>
          </GlassCard>
        </AuthShell>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  configCard: { alignItems: 'center', maxWidth: 400 },
  configTitle: { fontSize: 18, fontWeight: '700', marginTop: 12 },
  configBody: { fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8 },
  header: { alignItems: 'center', marginBottom: 20 },
  brandMark: { width: 56, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.25, marginBottom: 5 },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.8, textAlign: 'center' },
  subtitle: { fontSize: 14.5, textAlign: 'center', marginTop: 8, maxWidth: 320, lineHeight: 21 },
  formCard: { width: '100%' },
  form: { width: '100%' },
  passwordGap: { marginTop: 14 },
  forgot: { alignSelf: 'flex-end', marginTop: 10, paddingVertical: 2 },
  forgotText: { fontSize: 13, fontWeight: '600' },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  errorText: { fontSize: 13, flex: 1, lineHeight: 18 },
  submit: { marginTop: 22 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  footerText: { fontSize: 14 },
  footerLink: { fontSize: 14, fontWeight: '700' },
});
