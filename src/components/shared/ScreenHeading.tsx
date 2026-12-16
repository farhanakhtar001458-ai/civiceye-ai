import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { spacing, useTheme } from '../../theme';

interface ScreenHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}

/** Consistent editorial hierarchy for full-screen routes and section intros. */
export function ScreenHeading({
  eyebrow,
  title,
  description,
  action,
  compact = false,
}: ScreenHeadingProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.row, compact && styles.compactRow]}>
      <View style={styles.copy}>
        <Text style={[styles.eyebrow, { color: colors.accent }]} numberOfLines={1}>
          {eyebrow}
        </Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }, compact && styles.compactTitle]}>
          {title}
        </Text>
        {description ? (
          <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
        ) : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  compactRow: { alignItems: 'center', marginBottom: spacing.md },
  copy: { flex: 1, minWidth: 0 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.25, marginBottom: 5 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.8 },
  compactTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.45 },
  description: { fontSize: 14, lineHeight: 20, marginTop: 6, maxWidth: 520 },
  action: { alignItems: 'flex-end', justifyContent: 'center' },
});
