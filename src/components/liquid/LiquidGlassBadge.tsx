import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../../theme';

export type GlassBadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

interface LiquidGlassBadgeProps {
  label: string;
  tone?: GlassBadgeTone;
  icon?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Translucent tint pill for statuses (spec §8): pastel glass background from
 * the spec accents, dark tone text (all pairings ≥4.5:1 — verified in
 * tokens.ts), white 0.65 border. Never color-alone: the label carries state.
 */
export function LiquidGlassBadge({ label, tone = 'neutral', icon = false, style, testID }: LiquidGlassBadgeProps) {
  const { colors } = useTheme();

  const bg =
    tone === 'success'
      ? colors.successTint
      : tone === 'warning'
        ? colors.warningTint
        : tone === 'danger'
          ? colors.dangerTint
          : tone === 'info'
            ? colors.infoTint
            : colors.glass;
  const fg =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
        ? colors.warning
        : tone === 'danger'
          ? colors.danger
          : tone === 'info'
            ? colors.textPrimary
            : colors.textSecondary;
  const dot =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
        ? colors.warning
        : tone === 'danger'
          ? colors.critical
          : tone === 'info'
            ? colors.info
            : colors.textMuted;

  return (
    <View
      testID={testID}
      style={[styles.badge, { backgroundColor: bg, borderColor: colors.glassBorder }, style]}
      accessibilityRole="text"
    >
      {icon ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Map a report status string to a badge tone (shared by home + lists). */
export function statusTone(status: string): GlassBadgeTone {
  const s = status.toLowerCase();
  if (s === 'resolved') return 'success';
  if (s === 'rejected') return 'danger';
  if (s === 'in progress' || s === 'under review') return 'info';
  if (s === 'accepted' || s === 'submitted') return 'neutral';
  return 'warning';
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
});
