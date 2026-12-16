import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '../../theme';

interface LiquidGlassChipProps {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** Compact, accessible glass selector for filters and segmented choices. */
export function LiquidGlassChip({
  label,
  onPress,
  selected = false,
  disabled = false,
  size = 'sm',
  icon,
  accessibilityLabel,
  testID,
  style,
}: LiquidGlassChipProps) {
  const { colors } = useTheme();
  const color = selected ? '#F5F8FF' : colors.textSecondary;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.base,
        size === 'md' ? styles.medium : styles.small,
        {
          backgroundColor: selected ? colors.accentFill : colors.glass,
          borderColor: selected ? colors.accentFillDeep : colors.glassBorder,
          opacity: disabled ? 0.45 : pressed ? 0.84 : 1,
          transform: [{ scale: pressed && !disabled ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {selected ? (
        <LinearGradient
          colors={[colors.accentFill, colors.accentFillDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {icon ? <Ionicons name={icon} size={14} color={color} /> : null}
      <Text style={[styles.label, { color }]} numberOfLines={1}>
        {label}
      </Text>
      <View pointerEvents="none" style={styles.highlight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 40,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: 999,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  small: { minHeight: 40 },
  medium: { minHeight: 46, paddingHorizontal: 18 },
  label: { fontSize: 12.5, lineHeight: 18, fontWeight: '700' },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 12,
    right: 12,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});
