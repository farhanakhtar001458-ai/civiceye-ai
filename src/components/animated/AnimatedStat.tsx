import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { motion, useTheme } from '../../theme';
import { useMotionEnabled } from '../../hooks/useMotion';
import { GlassCard } from '../glass/GlassCard';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const CIRCUMFERENCE = 2 * Math.PI * 22;

interface AnimatedStatProps {
  label: string;
  value: number;
  /** Suffix appended after the number (e.g. '%'). */
  suffix?: string;
  icon?: React.ReactNode;
  /** Optional trend caption, e.g. "+3 this week". */
  trend?: string;
  trendTone?: 'success' | 'danger' | 'muted';
  /** 0..1 — renders the circular progress ring around the icon. */
  progress?: number;
  /** Stagger entrance delay (ms). 0 = no delay. */
  enterDelay?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Dashboard statistic with count-up number, optional ring and stagger entrance. */
export function AnimatedStat({
  label,
  value,
  suffix = '',
  icon,
  trend,
  trendTone = 'muted',
  progress,
  enterDelay = 0,
  style,
  testID,
}: AnimatedStatProps) {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();

  const count = useSharedValue(0);
  const ring = useSharedValue(0);

  useEffect(() => {
    if (!motionEnabled) {
      count.value = value;
      ring.value = progress ?? 0;
      return;
    }
    count.value = withDelay(enterDelay, withTiming(value, { duration: motion.slow }));
    ring.value = withDelay(enterDelay, withTiming(progress ?? 0, { duration: motion.slow }));
    return () => {
      cancelAnimation(count);
      cancelAnimation(ring);
    };
  }, [value, progress, enterDelay, motionEnabled, count, ring]);

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - ring.value),
  }));

  const trendColor =
    trendTone === 'success'
      ? colors.success
      : trendTone === 'danger'
        ? colors.danger
        : colors.textMuted;

  return (
    <GlassCard style={style} enterDelay={enterDelay} elevated>
      <View style={styles.row} testID={testID}>
        {progress !== undefined ? (
          <View style={styles.ringWrap}>
            <Svg width={52} height={52}>
              <Circle cx={26} cy={26} r={22} stroke={colors.skeleton} strokeWidth={5} fill="none" />
              <AnimatedCircle
                cx={26}
                cy={26}
                r={22}
                stroke={colors.accent}
                strokeWidth={5}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                animatedProps={ringProps}
                transform="rotate(-90 26 26)"
              />
            </Svg>
            <View style={styles.ringIcon} pointerEvents="none">
              {icon}
            </View>
          </View>
        ) : icon ? (
          <View style={styles.icon}>{icon}</View>
        ) : null}
        <View style={styles.textCol}>
          <AnimatedCounter value={value} suffix={suffix} shared={count} style={[styles.value, { color: colors.textPrimary }]} />
          <Text style={[styles.label, { color: colors.textSecondary }]} numberOfLines={1}>
            {label}
          </Text>
          {trend ? (
            <Text style={[styles.trend, { color: trendColor }]} numberOfLines={1}>
              {trend}
            </Text>
          ) : null}
        </View>
      </View>
    </GlassCard>
  );
}

/**
 * Samples the shared counter value on a light interval (60ms) so text updates
 * never re-render React on every animation frame.
 */
function AnimatedCounter({
  value,
  suffix,
  shared,
  style,
}: {
  value: number;
  suffix: string;
  shared: SharedValue<number>;
  style?: StyleProp<TextStyle>;
}) {
  const motionEnabled = useMotionEnabled();
  const [text, setText] = useState(() => `${motionEnabled ? 0 : value}${suffix}`);

  useEffect(() => {
    if (!motionEnabled) {
      setText(`${value}${suffix}`);
      return;
    }
    const id = setInterval(() => {
      const n = Math.round(shared.value);
      setText((prev) => {
        const next = `${n}${suffix}`;
        return prev === next ? prev : next;
      });
      if (n === value) clearInterval(id);
    }, 60);
    return () => clearInterval(id);
  }, [value, suffix, shared, motionEnabled]);

  return <Text style={style}>{text}</Text>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { marginRight: 12 },
  ringWrap: { width: 52, height: 52, marginRight: 12, alignItems: 'center', justifyContent: 'center' },
  ringIcon: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  textCol: { flex: 1 },
  value: { fontSize: 26, fontWeight: '700', letterSpacing: -0.5 },
  label: { fontSize: 13, fontWeight: '500', marginTop: 2 },
  trend: { fontSize: 12, fontWeight: '600', marginTop: 4 },
});
