import React, { useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

import { spacing, useTheme } from '../src/theme';
import { useMotionEnabled } from '../src/hooks/useMotion';
import { AnimatedButton } from '../src/components';
import { GlassCard } from '../src/components/glass';

interface Slide {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}

const SLIDES: Slide[] = [
  {
    key: 'capture',
    icon: 'camera',
    title: 'Capture a public problem',
    body: 'Spot a pothole, garbage pile, leak or broken streetlight? Take a photograph right where you see it.',
  },
  {
    key: 'analyze',
    icon: 'sparkles',
    title: 'AI analyzes the photograph',
    body: 'CivicEye AI classifies the issue, estimates severity and suggests a priority — in seconds.',
  },
  {
    key: 'report',
    icon: 'document-text',
    title: 'A structured report is created',
    body: 'Your photo becomes a trackable report with an ID, category, location and status history.',
  },
  {
    key: 'track',
    icon: 'trending-up',
    title: 'Track its resolution',
    body: 'Follow every update from submission to resolution, and earn contribution points along the way.',
  },
];

export default function Onboarding() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Slide>>(null);
  const [index, setIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const isLast = index === SLIDES.length - 1;

  const complete = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      await AsyncStorage.setItem('civiceye.onboarded', '1');
    } catch {
      // Non-fatal: user can still proceed this session.
    }
    router.replace('/(auth)/login');
  };

  const skip = async () => {
    if (motionEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    await complete();
  };

  const next = () => {
    if (motionEnabled) Haptics.selectionAsync().catch(() => undefined);
    if (isLast) {
      void complete();
      return;
    }
    listRef.current?.scrollToIndex({ index: index + 1, animated: motionEnabled });
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(i);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <LinearGradient
        colors={['#FFFFFF', '#F6FAFF', '#EAF4FF']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.topRow}>
        <Text style={[styles.brand, { color: colors.textMuted }]}>CIVICEYE AI</Text>
        <AnimatedButton label="Skip" variant="ghost" onPress={skip} testID="onboarding-skip" textStyle={{ color: colors.textSecondary, fontSize: 14 }} />
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={onMomentumEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => (
          <View style={[styles.slide, { width }]}>
            <Animated.View entering={motionEnabled ? FadeInUp.duration(400).delay(80) : undefined}>
              <GlassCard style={styles.iconCard} intensity={18}>
                <View style={[styles.iconCircle, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name={item.icon} size={56} color={colors.accent} />
                </View>
              </GlassCard>
            </Animated.View>
            <Animated.Text
              entering={motionEnabled ? FadeInDown.duration(400).delay(160) : undefined}
              style={[styles.title, { color: colors.textPrimary }]}
            >
              {item.title}
            </Animated.Text>
            <Animated.Text
              entering={motionEnabled ? FadeInDown.duration(400).delay(240) : undefined}
              style={[styles.body, { color: colors.textSecondary }]}
            >
              {item.body}
            </Animated.Text>
            <Text style={[styles.step, { color: colors.textMuted }]}>
              Step {i + 1} of {SLIDES.length}
            </Text>
          </View>
        )}
      />

      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View
            key={s.key}
            style={[
              styles.dot,
              {
                backgroundColor: i === index ? colors.accent : colors.border,
                width: i === index ? 24 : 8,
              },
            ]}
          />
        ))}
      </View>

      <AnimatedButton
        label={isLast ? 'Get Started' : 'Next'}
        onPress={next}
        testID="onboarding-next"
        style={styles.cta}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  brand: { fontSize: 12, fontWeight: '800', letterSpacing: 1.5 },
  slide: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, flex: 1 },
  iconCard: { padding: 28, borderRadius: 28 }, // sheet scale (was 32 — off-scale)
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    maxWidth: 500,
    alignSelf: 'center',
    fontSize: 28,
    lineHeight: 35,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 34,
    letterSpacing: -0.65,
  },
  body: { maxWidth: 460, alignSelf: 'center', fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 14 },
  step: { fontSize: 12, fontWeight: '600', marginTop: 24, letterSpacing: 0.5 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 24 },
  dot: { height: 8, borderRadius: 4 },
  cta: { marginHorizontal: spacing.lg, marginBottom: spacing.xl },
});
