import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { radius, useTheme } from '../../theme';
import { requireSupabase } from '../../lib/supabase';

type Provider = 'google' | 'github';

const PROVIDER_LABEL: Record<Provider, string> = { google: 'Google', github: 'GitHub' };

/**
 * "or continue with" divider + Google/GitHub buttons (reference design).
 * Providers are wired to Supabase OAuth; until they are enabled in the
 * Supabase dashboard a tap shows an honest "not enabled yet" note — the
 * buttons never pretend to work.
 */
export function SocialAuth() {
  const { colors } = useTheme();
  const [busy, setBusy] = useState<Provider | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const start = async (provider: Provider) => {
    if (busy) return;
    setMessage(null);
    setBusy(provider);
    try {
      const client = requireSupabase();
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: {
          // Web: come back to the app root after the provider round-trip.
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });
      if (error) throw error;
      // Redirect handed off to the browser — no state to reset here.
    } catch {
      setMessage(`${PROVIDER_LABEL[provider]} sign-in isn't enabled yet — coming soon.`);
      setBusy(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.dividerRow}>
        <View style={[styles.line, { backgroundColor: colors.border }]} />
        <Text style={[styles.dividerText, { color: colors.textMuted }]}>or continue with</Text>
        <View style={[styles.line, { backgroundColor: colors.border }]} />
      </View>

      <View style={styles.row}>
        {(['google', 'github'] as Provider[]).map((provider) => (
          <Pressable
            key={provider}
            testID={`social-${provider}`}
            onPress={() => void start(provider)}
            disabled={busy !== null}
            accessibilityRole="button"
            accessibilityLabel={`Continue with ${PROVIDER_LABEL[provider]}`}
            accessibilityState={{ disabled: busy !== null, busy: busy === provider }}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.glass,
                borderColor: colors.glassBorder,
                opacity: busy !== null ? 0.55 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons
              name={provider === 'google' ? 'logo-google' : 'logo-github'}
              size={18}
              color={colors.textPrimary}
            />
            <Text style={[styles.buttonText, { color: colors.textPrimary }]}>
              {PROVIDER_LABEL[provider]}
            </Text>
          </Pressable>
        ))}
      </View>

      {message ? (
        <Text
          testID="social-message"
          accessibilityRole="alert"
          style={[styles.message, { color: colors.textSecondary }]}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 24 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1 },
  dividerText: { fontSize: 12.5, fontWeight: '500' },
  row: { flexDirection: 'row', gap: 12, marginTop: 16 },
  button: {
    flex: 1,
    height: 50,
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: { fontSize: 15, fontWeight: '600' },
  message: { fontSize: 12.5, textAlign: 'center', marginTop: 10, lineHeight: 17 },
});
