import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '../../theme';

interface LiquidGlassButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  circular?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  haptic?: boolean;
}

/** Frosted, clipped button fallback for the web platform. */
export function LiquidGlassButton({
  onPress,
  children,
  disabled = false,
  circular = false,
  size,
  style,
  testID,
  accessibilityLabel,
}: LiquidGlassButtonProps) {
  const { colors, resolved } = useTheme();
  const dimension = circular && size ? { width: size, height: size, borderRadius: size / 2 } : undefined;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.base,
        circular ? styles.circular : styles.pill,
        dimension,
        {
          backgroundColor: colors.glass,
          borderColor: colors.glassBorder,
          opacity: disabled ? 0.45 : pressed ? 0.86 : 1,
          transform: [{ scale: pressed && !disabled ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      <BlurView
        intensity={16}
        tint={resolved === 'dark' ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[colors.glassHighlight, 'transparent']}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.78, y: 0.78 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.content}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pill: { borderRadius: 999, paddingHorizontal: 18 },
  circular: { paddingHorizontal: 0, borderRadius: 999 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
