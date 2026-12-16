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
  PasswordStrength,
  Screen,
  SocialAuth,
  TermsNoticeModal,
} from '../../src/components';
import { requireSupabase } from '../../src/lib/supabase';
import { useMotionEnabled } from '../../src/hooks/useMotion';

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function Register() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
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
    if (!agreed) {
      setStatus('error');
      setError('Please agree to the Terms & Privacy Policy to continue.');
      setTimeout(() => setStatus('idle'), 2000);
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

      // Session issued immediately — profile row comes from the DB trigger.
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
        <AuthShell title="Sign up">
          <Animated.View entering={motionEnabled ? FadeInDown.duration(360) : undefined} style={styles.header}>
            <LinearGradient colors={[colors.accentFill, '#36A4D5']} style={styles.brandMark}>
              <Ionicons name="eye" size={25} color="#FFFFFF" />
            </LinearGradient>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>JOIN YOUR COMMUNITY</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Create account</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Join CivicEye AI and start making your city better.
            </Text>
          </Animated.View>

          <GlassCard style={styles.formCard} enterDelay={-1}>
          <Animated.View entering={motionEnabled ? FadeInDown.duration(360).delay(80) : undefined} style={styles.form}>
            <AuthField
              testID="register-name"
              icon="person-outline"
              accessibilityLabel="Display name"
              placeholder="e.g. Priya Sharma"
              autoComplete="name"
              autoCapitalize="words"
              value={name}
              onChangeText={setName}
              editable={status !== 'loading'}
            />

            <View style={styles.gap}>
              <AuthField
                testID="register-email"
                icon="mail-outline"
                accessibilityLabel="Email address"
                placeholder="you@example.com"
                keyboardType="email-address"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                editable={status !== 'loading'}
              />
            </View>

            <View style={styles.gap}>
              <AuthField
                testID="register-password"
                icon="lock-closed-outline"
                accessibilityLabel="Password"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                editable={status !== 'loading'}
                onSubmitEditing={register}
                returnKeyType="go"
              />
              <PasswordStrength password={password} />
            </View>

            {/* Terms row (reference design) — checkbox required, links open the notice. */}
            <Pressable
              testID="register-terms"
              onPress={() => setAgreed((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreed }}
              accessibilityLabel="I agree to the Terms and Privacy Policy"
              style={styles.termsRow}
              hitSlop={6}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: agreed ? colors.accentFill : 'transparent',
                    borderColor: agreed ? colors.accentFill : colors.btnBorder,
                  },
                ]}
              >
                {agreed ? <Ionicons name="checkmark" size={14} color="#FFF" /> : null}
              </View>
              <Text style={[styles.termsText, { color: colors.textSecondary }]}>
                I agree to the{' '}
                <Text
                  style={[styles.termsLink, { color: colors.accent }]}
                  onPress={() => setTermsOpen(true)}
                  accessibilityRole="link"
                >
                  Terms
                </Text>
                {' & '}
                <Text
                  style={[styles.termsLink, { color: colors.accent }]}
                  onPress={() => setTermsOpen(true)}
                  accessibilityRole="link"
                >
                  Privacy Policy
                </Text>
              </Text>
            </Pressable>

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
            {notice ? (
              <Animated.View
                entering={motionEnabled ? FadeInDown.duration(200) : undefined}
                style={styles.errorRow}
                accessibilityRole="alert"
              >
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={[styles.errorText, { color: colors.success }]}>{notice}</Text>
              </Animated.View>
            ) : null}

            <AnimatedButton
              testID="register-submit"
              label="Create account  →"
              loadingLabel="Creating account…"
              status={status}
              variant="primary"
              size="lg"
              onPress={register}
              style={styles.submit}
            />

            <SocialAuth />

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                Already have an account?{' '}
              </Text>
              <Pressable
                testID="register-go-login"
                onPress={() => router.back()}
                accessibilityRole="button"
                hitSlop={8}
              >
                <Text style={[styles.footerLink, { color: colors.accent }]}>Log in</Text>
              </Pressable>
            </View>
          </Animated.View>
          </GlassCard>
        </AuthShell>

        <TermsNoticeModal visible={termsOpen} onClose={() => setTermsOpen(false)} />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { alignItems: 'center', marginBottom: 18 },
  brandMark: { width: 54, height: 54, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginBottom: 11 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginBottom: 5 },
  title: { fontSize: 31, fontWeight: '800', letterSpacing: -0.8, textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 7, maxWidth: 320, lineHeight: 20 },
  formCard: { width: '100%' },
  form: { width: '100%' },
  gap: { marginTop: 14 },
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  termsText: { flex: 1, fontSize: 13.5, lineHeight: 19 },
  termsLink: { fontWeight: '700' },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 },
  errorText: { fontSize: 13, flex: 1, lineHeight: 18 },
  submit: { marginTop: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  footerText: { fontSize: 14 },
  footerLink: { fontSize: 14, fontWeight: '700' },
});
