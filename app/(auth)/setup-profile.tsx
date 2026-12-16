import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, LiquidGlassInput, Screen } from '../../src/components';
import { requireSupabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/stores/useAuth';
import { useMotionEnabled } from '../../src/hooks/useMotion';

type Status = 'idle' | 'loading' | 'success' | 'error';

/**
 * Post-registration profile setup: stores the public display name on the
 * Supabase user metadata (the profiles row is created by a DB trigger).
 */
export default function SetupProfile() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session } = useAuth();
  const [displayName, setDisplayName] = useState(
    String(session?.user?.user_metadata?.display_name ?? ''),
  );
  const [bio, setBio] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (status === 'loading') return;
    setError(null);
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      setStatus('error');
      setError('Display name must be at least 2 characters.');
      setTimeout(() => setStatus('idle'), 1500);
      return;
    }
    setStatus('loading');
    try {
      const client = requireSupabase();
      const { error: err } = await client.auth.updateUser({
        data: { display_name: trimmed, bio: bio.trim() },
      });
      if (err) throw err;
      setStatus('success');
      setTimeout(() => router.replace('/(tabs)'), 500);
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : 'Could not save profile. Retry.');
      setTimeout(() => setStatus('idle'), 2500);
    }
  };

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Animated.View entering={motionEnabled ? FadeInDown.duration(360) : undefined} style={styles.header}>
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="person" size={32} color={colors.accent} />
          </View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Set up your profile</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            This name is shown publicly on the leaderboard — never your email.
          </Text>
        </Animated.View>

        <GlassCard style={styles.form} enterDelay={motionEnabled ? 120 : -1}>
          <LiquidGlassInput
            testID="profile-name"
            label="DISPLAY NAME"
            accessibilityLabel="Display name"
            placeholder="e.g. Priya Sharma"
            value={displayName}
            onChangeText={setDisplayName}
            editable={status !== 'loading'}
          />
          <LiquidGlassInput
            testID="profile-bio"
            label="SHORT BIO (OPTIONAL)"
            accessibilityLabel="Short bio"
            placeholder="Helping keep my neighborhood clean"
            value={bio}
            onChangeText={setBio}
            multiline
            editable={status !== 'loading'}
            style={styles.bioField}
            inputStyle={styles.bioInput}
          />
          {error ? (
            <Animated.View entering={motionEnabled ? FadeInDown.duration(200) : undefined} style={styles.errorRow} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            </Animated.View>
          ) : null}
          <AnimatedButton
            testID="profile-save"
            label="Save & Continue"
            loadingLabel="Saving…"
            status={status}
            onPress={save}
            style={styles.submit}
          />
          <AnimatedButton
            testID="profile-skip"
            label="Skip for now"
            variant="ghost"
            onPress={() => router.replace('/(tabs)')}
            textStyle={{ color: colors.textSecondary, fontSize: 14 }}
          />
        </GlassCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  header: { alignItems: 'center', marginBottom: 24 },
  icon: { width: 68, height: 68, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '800', marginTop: 16, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 6, paddingHorizontal: 24 },
  form: { width: '100%' },
  bioField: { marginTop: 18 },
  bioInput: { minHeight: 98, textAlignVertical: 'top', paddingTop: 12 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  errorText: { fontSize: 13, flex: 1 },
  submit: { marginTop: 20 },
});
