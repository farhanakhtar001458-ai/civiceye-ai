import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '../../theme';
import { levelBlur, liquid } from '../../theme/liquid';

type GlassLevel = 1 | 2 | 3 | 4;

interface LiquidGlassSurfaceProps {
  /** Depth level: 1 background · 2 cards · 3 controls · 4 floating/overlays. */
  level?: GlassLevel;
  /** Corner radius — defaults per level (cards 24, controls pill). */
  radius?: number;
  /** Override blur intensity. Supplying this also opts the surface into blur. */
  intensity?: number;
  /** Top light sheen. */
  sheen?: boolean;
  /** Optional bottom edge reflection; off by default to prevent visual artifacts. */
  reflection?: boolean;
  /** Stronger ambient shadow (floating elements). */
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  testID?: string;
}

/**
 * Shared Liquid Glass material: restrained translucent fill, a fine lit rim,
 * one optional backdrop blur and a clipped highlight. Card surfaces avoid
 * blur by default for list performance; controls/overlays opt in. Android
 * uses the same layered fill and rim as a graceful no-blur fallback.
 */
export function LiquidGlassSurface({
  level = 2,
  radius = level === 4 ? liquid.radius.nav : level === 3 ? liquid.radius.pill : liquid.radius.card,
  intensity,
  sheen = true,
  reflection = false,
  elevated = false,
  style,
  children,
  testID,
}: LiquidGlassSurfaceProps) {
  const { colors, resolved } = useTheme();
  const blur = Math.min(28, Math.max(8, intensity ?? levelBlur(level)));
  const shouldBlur = Platform.OS !== 'android' && (level >= 3 || intensity !== undefined);
  const isRaised = elevated || level >= 4;
  const shadow: ViewStyle | undefined = level < 2
    ? undefined
    : {
        shadowColor: resolved === 'dark' ? '#000000' : '#1B2A4A',
        shadowOffset: { width: 0, height: isRaised ? 8 : 4 },
        shadowOpacity: resolved === 'dark' ? (isRaised ? 0.3 : 0.2) : (isRaised ? 0.12 : 0.08),
        shadowRadius: isRaised ? 22 : 14,
        elevation: isRaised ? 6 : 3,
      };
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
      {shouldBlur ? (
        <BlurView
          intensity={resolved === 'dark' ? blur : blur + 8}
          tint={resolved === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {sheen ? (
        <LinearGradient
          colors={[colors.glassHighlight, 'transparent']}
          start={{ x: 0.08, y: 0 }}
          end={{ x: 0.74, y: 0.72 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      {reflection ? (
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.10)']}
          start={{ x: 0.5, y: 0.72 }}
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
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
  },
});
