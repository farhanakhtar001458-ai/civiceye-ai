import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useTheme } from '../src/theme';
import { useMotionEnabled } from '../src/hooks/useMotion';
import { useAuth } from '../src/stores/useAuth';

const ONBOARDED_KEY = 'civiceye.onboarded';

/**
 * Splash: logo reveal (scale spring + ring draw feel via opacity/scale),
 * then routes to onboarding (first run), auth, or the dashboard.
 */
export default function Splash() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session, loading } = useAuth();
  const { width } = useWindowDimensions();

  const scale = useSharedValue(motionEnabled ? 0.6 : 1);
  const ring = useSharedValue(motionEnabled ? 0 : 1);

  useEffect(() => {
    if (motionEnabled) {
      scale.value = withSequence(
        withSpring(1.06, { damping: 12, stiffness: 180 }),
        withSpring(1, { damping: 16, stiffness: 200 }),
      );
      ring.value = withDelay(150, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    }
  }, [motionEnabled, scale, ring]);

  // Navigation decision — only after session state is known.
  useEffect(() => {
    if (loading) return;
    const t = setTimeout(async () => {
      try {
        const onboarded = await AsyncStorage.getItem(ONBOARDED_KEY);
        if (!onboarded) {
          router.replace('/onboarding');
        } else if (session) {
          router.replace('/(tabs)');
        } else {
          router.replace('/(auth)/login');
        }
      } catch {
        router.replace('/(auth)/login');
      }
    }, 1600);
    return () => clearTimeout(t);
  }, [loading, session]);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: ring.value,
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.8 + ring.value * 0.45 }],
    opacity: ring.value * 0.5,
  }));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={colors.backgroundGradient}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Animated.View style={[styles.ring, { borderColor: colors.secondary }, ringStyle]} />
      <Animated.View style={[styles.logoWrap, logoStyle]}>
        <View style={[styles.logoBadge, { backgroundColor: colors.accent }]}>
          <Ionicons name="eye" size={width * 0.14} color="#FFFFFF" />
        </View>
        <Animated.Text entering={FadeIn.delay(400).duration(500)} style={[styles.title, { color: colors.textPrimary }]}>
          CivicEye AI
        </Animated.Text>
        <Animated.Text entering={FadeIn.delay(650).duration(500)} style={[styles.subtitle, { color: colors.textMuted }]}>
          See a problem. Report it. Watch it resolved.
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1.5,
  },
  logoWrap: { alignItems: 'center' },
  logoBadge: {
    width: 104,
    height: 104,
    borderRadius: 28, // hero scale (was 30 — off-scale)
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  title: { fontSize: 30, fontWeight: '800', marginTop: 22, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, marginTop: 8, textAlign: 'center', paddingHorizontal: 40 },
});
