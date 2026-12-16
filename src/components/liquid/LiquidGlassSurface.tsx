import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

import { shadows, useTheme } from '../../theme';
import { levelBlur, liquid } from '../../theme/liquid';

type GlassLevel = 1 | 2 | 3 | 4;

interface LiquidGlassSurfaceProps {
  /** Depth level: 1 background · 2 cards · 3 controls · 4 floating/overlays. */
  level?: GlassLevel;
  /** Corner radius — defaults per level (cards 24, controls pill). */
  radius?: number;
  /** Override blur intensity (spec range 18–28). */
  intensity?: number;
  /** Top white sheen (inner highlight). */
  sheen?: boolean;
  /** Bottom edge reflection (light diffusing through the glass edge). */
  reflection?: boolean;
  /** Stronger ambient shadow (floating elements). */
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  testID?: string;
}

/**
 * The Liquid Glass engine (spec §11/§12): backdrop blur + translucent white
 * fill + a crisp rim + inner sheen + edge reflection + soft ambient shadow.
 * Android uses a lightweight tinted-surface fallback instead of stacking blur
 * views; iOS/web keep a single static blur per surface (never animated).
 */
export function LiquidGlassSurface({
  level = 2,
  radius = level === 4 ? liquid.radius.nav : level === 3 ? liquid.radius.pill : liquid.radius.card,
  intensity,
  sheen = true,
  reflection = true,
  elevated = false,
  style,
  children,
  testID,
}: LiquidGlassSurfaceProps) {
  const { colors, resolved } = useTheme();
  const blur = intensity ?? levelBlur(level);
  const shadow = elevated || level >= 4 ? shadows.card : level >= 2 ? shadows.soft : undefined;
  // Neumorphic edge lighting: bright top-left rim, dark bottom-right hairline.
  const edge = resolved === 'dark' ? liquid.edge.dark : liquid.edge.light;

  return (
    <View
      testID={testID}
      style={[
        styles.surface,
        {
          borderRadius: radius,
          backgroundColor: colors.glass,
          borderTopColor: edge.top,
          borderLeftColor: edge.left,
          borderRightColor: edge.right,
          borderBottomColor: edge.bottom,
        },
        shadow,
        style,
      ]}
    >
      {Platform.OS !== 'android' ? (
        <BlurView
          intensity={resolved === 'dark' ? blur : blur + 8}
          tint={resolved === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {Platform.OS === 'android' ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(244,249,255,0.58)' }]}
        />
      ) : null}
      {sheen ? (
        <LinearGradient
          colors={[colors.glassHighlight, 'transparent']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.6, y: 0.55 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {reflection ? (
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.28)']}
          start={{ x: 0.5, y: 0.65 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderWidth: StyleSheet.hairlineWidth * 2, // ~1px spec border
    overflow: 'hidden',
  },
});

