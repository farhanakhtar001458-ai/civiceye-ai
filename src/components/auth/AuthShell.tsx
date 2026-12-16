import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../theme';

interface AuthShellProps {
  /** Centered top-bar title (reference design: back arrow · title · slot). */
  title: string;
  children: React.ReactNode;
}

/**
 * Shared chrome for login/signup (reference: modern light auth screen).
 * - Soft pastel aurora gradient at the bottom (pink → violet → blue).
 * - Top bar: back arrow (when the stack allows), centered title.
 * - Scroll container with keyboard-safe taps.
 * Theme-aware: glows dim on dark, text uses theme tokens.
 */
export function AuthShell({ title, children }: AuthShellProps) {
  const { colors, resolved } = useTheme();
  const canGoBack = router.canGoBack();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Neumorphic painted base — same diagonal as every Screen. */}
      <LinearGradient
        colors={colors.backgroundGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {/* Aurora glows — signature of the reference design. */}
      <LinearGradient
        pointerEvents="none"
        locations={[0, 0.5, 0.78, 1]}
        colors={
          resolved === 'light'
            ? [
                // Cool white-blue diffusion — glass substrate on white.
                'rgba(46,95,176,0)',
                'rgba(46,95,176,0.04)',
                'rgba(147,197,253,0.10)',
                'rgba(219,234,254,0.40)',
              ]
            : [
                'rgba(10,20,40,0)',
                'rgba(255,255,255,0.05)',
                'rgba(167,139,250,0.10)',
                'rgba(96,165,250,0.14)',
              ]
        }
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.topBar}>
        {canGoBack ? (
          <Pressable
            testID="auth-back"
            onPress={() => router.back()}
            style={styles.topSlot}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
          >
            <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
          </Pressable>
        ) : (
          <View style={styles.topSlot} />
        )}
        {/* Absolutely centered so back/right slots never shift it. */}
        <View pointerEvents="none" style={styles.topTitleWrap}>
          <Text style={[styles.topTitle, { color: colors.textSecondary }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.topSlot} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brand}>
          <View style={[styles.brandMark, { backgroundColor: colors.accentSoft, borderColor: colors.glassBorder }]}>
            <Ionicons name="eye-outline" size={21} color={colors.accent} />
          </View>
          <Text style={[styles.brandName, { color: colors.textPrimary }]}>
            CIVICEYE <Text style={{ color: colors.accent }}>AI</Text>
          </Text>
          <Text style={[styles.brandCaption, { color: colors.textMuted }]}>A clearer view of your city</Text>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  brand: { alignItems: 'center', marginBottom: spacing.xl, marginTop: spacing.sm },
  brandMark: { width: 48, height: 48, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  brandName: { fontSize: 16, fontWeight: '900', letterSpacing: 1.5 },
  brandCaption: { fontSize: 11, fontWeight: '600', letterSpacing: 0.25, marginTop: 4 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: spacing.sm,
    marginTop: spacing.sm,
  },
  topSlot: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  topTitleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontSize: 15, fontWeight: '600', letterSpacing: 0.2 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingBottom: spacing.xxl,
  },
});
