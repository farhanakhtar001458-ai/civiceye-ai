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
  const layerStyle = [StyleSheet.absoluteFill, { borderRadius: radius }];

  return (
    <View
      testID={testID}
      style={[
        styles.surface,
        {
          borderRadius: radius,
          backgroundColor: colors.glass,
          borderColor: colors.glassBorder,
        },
        shadow,
        style,
      ]}
    >
      {Platform.OS !== 'android' ? (
        <BlurView
          intensity={resolved === 'dark' ? blur : Math.min(28, blur + 4)}
          tint={resolved === 'dark' ? 'dark' : 'light'}
          style={layerStyle}
          pointerEvents="none"
        />
      ) : null}
      {sheen ? (
        <LinearGradient
          colors={['rgba(255,255,255,0.20)', 'transparent']}
          start={{ x: 0.08, y: 0 }}
          end={{ x: 0.62, y: 0.5 }}
          style={layerStyle}
          pointerEvents="none"
        />
      ) : null}
      {reflection ? (
        <LinearGradient
          colors={['transparent', 'rgba(23,104,200,0.04)']}
          start={{ x: 0.5, y: 0.65 }}
          end={{ x: 0.5, y: 1 }}
          style={layerStyle}
          pointerEvents="none"
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderWidth: StyleSheet.hairlineWidth,
    position: 'relative',
    overflow: 'hidden',
  },
});

