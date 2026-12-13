import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../theme';

export interface StrengthResult {
  /** 0 (empty/too short) … 4 (strong) — number of filled segments. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}

/**
 * Length-weighted, advisory strength score (research + NIST guidance):
 * only the 8-char minimum blocks submission — the meter guides, it doesn't
 * gate. Labels say HOW to improve, not just a verdict.
 */
export function scorePassword(password: string): StrengthResult {
  if (!password) return { score: 0, label: '' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-z]/.test(password) && /[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^\w\s]|[_]/.test(password)) score += 1;
  const capped = Math.min(4, score) as 0 | 1 | 2 | 3 | 4;
  const labels: Record<number, string> = {
    0: 'Too short — use 8+ characters',
    1: 'Weak — add numbers or symbols',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  };
  return { score: capped, label: labels[capped] };
}

/** 4-segment bar + right-side label (reference design). Renders nothing when empty. */
export function PasswordStrength({ password }: { password: string }) {
  const { colors } = useTheme();
  if (!password) return null;
  const { score, label } = scorePassword(password);
  const fill =
    score >= 4
      ? colors.success
      : score === 3
        ? colors.accent
        : score === 2
          ? colors.warning
          : colors.danger;

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 4, now: score }} accessibilityLabel={`Password strength: ${label}`}>
      <View style={styles.bar}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[styles.segment, { backgroundColor: i < score ? fill : colors.border }]}
          />
        ))}
      </View>
      <Text style={[styles.label, { color: fill }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  bar: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  label: { fontSize: 12, fontWeight: '700', maxWidth: 190, textAlign: 'right' },
});
