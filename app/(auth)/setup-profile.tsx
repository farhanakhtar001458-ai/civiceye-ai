import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../src/theme';
import { AnimatedButton, GlassCard, Screen } from '../../src/components';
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
            <Ionicons name="person" size={27} color={colors.accent} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>YOUR CIVICEYE PROFILE</Text>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Set up your profile</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Your display name is public on the leaderboard — your email is not.
            </Text>
          </View>
        </Animated.View>

        <GlassCard style={styles.form} enterDelay={motionEnabled ? 120 : -1}>
          <Text style={[styles.label, { color: colors.textMuted }]}>DISPLAY NAME</Text>
          <TextInput
            testID="profile-name"
            style={[styles.input, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.border }]}
            placeholder="e.g. Priya Sharma"
            placeholderTextColor={colors.textMuted}
            value={displayName}
            onChangeText={setDisplayName}
            editable={status !== 'loading'}
          />
          <Text style={[styles.label, { color: colors.textMuted, marginTop: 16 }]}>SHORT BIO (OPTIONAL)</Text>
          <TextInput
            testID="profile-bio"
            style={[styles.input, styles.bioInput, { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.border }]}
            placeholder="Helping keep my neighborhood clean"
            placeholderTextColor={colors.textMuted}
            value={bio}
            onChangeText={setBio}
            multiline
            editable={status !== 'loading'}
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
  bioInput: { height: 90, textAlignVertical: 'top', paddingTop: 12 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  errorText: { fontSize: 13, flex: 1 },
  submit: { marginTop: 20 },
});
