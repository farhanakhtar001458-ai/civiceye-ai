import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, Screen } from '../../src/components';
import { requireSupabase } from '../../src/lib/supabase';
import { useMotionEnabled } from '../../src/hooks/useMotion';

type Status = 'idle' | 'loading' | 'success' | 'error';

export default function ResetPassword() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | null>(null);

  const sendReset = async () => {
    if (status === 'loading') return;
    setMessage(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setStatus('error');
      setMessage('Enter a valid email address.');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }
    setStatus('loading');
    try {
      const client = requireSupabase();
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: 'civiceye://reset-password',
      });
      if (error) throw error;
      setStatus('success');
      setMessage('Reset link sent. Check your inbox.');
    } catch (e) {
      setStatus('error');
      setMessage(e instanceof Error ? e.message : 'Could not send reset link. Retry shortly.');
      setTimeout(() => setStatus('idle'), 2500);
    }
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Animated.View entering={motionEnabled ? FadeInDown.duration(360) : undefined} style={styles.header}>
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="key" size={27} color={colors.accent} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>ACCOUNT SECURITY</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Reset password</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              We’ll email you a secure link to set a new password.
            </Text>
          </View>
        </Animated.View>

        <GlassCard style={styles.form} enterDelay={motionEnabled ? 120 : -1}>
          <Text style={[styles.label, { color: colors.textMuted }]}>EMAIL</Text>
          <TextInput
            testID="reset-email"
            style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.border }]}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            placeholder="you@example.com"
            placeholderTextColor={colors.textMuted}
            value={email}
            onChangeText={setEmail}
            editable={status !== 'loading'}
            onSubmitEditing={sendReset}
          />
          {message ? (
            <Animated.View entering={motionEnabled ? FadeInDown.duration(200) : undefined} style={styles.messageRow} accessibilityRole="alert">
              <Ionicons
                name={status === 'success' ? 'checkmark-circle' : 'alert-circle'}
                size={16}
                color={status === 'success' ? colors.success : colors.danger}
              />
              <Text
                style={[
                  styles.messageText,
                  { color: status === 'success' ? colors.success : colors.danger },
                ]}
              >
                {message}
              </Text>
            </Animated.View>
          ) : null}
          <AnimatedButton
            testID="reset-submit"
            label="Send Reset Link"
            loadingLabel="Sending…"
            status={status}
            onPress={sendReset}
            style={styles.submit}
          />
          <AnimatedButton
            testID="reset-back"
            label="Back to sign in"
            variant="ghost"
            onPress={() => router.back()}
            textStyle={{ color: colors.accent, fontSize: 14 }}
          />
        </GlassCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { width: '100%', maxWidth: 520, alignSelf: 'center', flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22, width: '100%', maxWidth: 500, alignSelf: 'center' },
  icon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, minWidth: 0 },
  eyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 1.1, marginBottom: 4 },
  title: { fontSize: 24, lineHeight: 29, fontWeight: '800', letterSpacing: -0.55 },
  subtitle: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  form: { width: '100%' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 6 },
  input: { height: 54, borderRadius: 15, borderWidth: 1, paddingHorizontal: 15, fontSize: 15 },
  messageRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  messageText: { fontSize: 13, flex: 1 },
  submit: { marginTop: 20 },
});
