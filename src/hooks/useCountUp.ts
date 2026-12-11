import { useEffect } from 'react';
import {
  cancelAnimation,
  useAnimatedReaction,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { motion } from '../theme';
import { useMotionEnabled } from './useMotion';

interface UseCountUpOptions {
  /** Total duration of the count animation in ms. */
  duration?: number;
  /** Stagger delay before starting (for staggered dashboard cards). */
  delay?: number;
}

/**
 * Animates a numeric value from 0 (or its previous value) to `target`.
 * Honors reduced-motion by snapping straight to the target.
 * Cancels any in-flight animation on unmount.
 */
export function useCountUp(
  target: number,
  { duration = motion.slow, delay = 0 }: UseCountUpOptions = {},
): SharedValue<number> {
  const value = useSharedValue(0);
  const motionEnabled = useMotionEnabled();

  useEffect(() => {
    if (!motionEnabled) {
      value.value = target;
      return;
    }
    value.value = withDelay(delay, withTiming(target, { duration }));
    return () => cancelAnimation(value);
  }, [target, duration, delay, motionEnabled, value]);

  return value;
}

/**
 * Re-runs the count animation whenever `target` changes (e.g. live stats refresh).
 */
export function useRecountOn(target: number, options?: UseCountUpOptions): SharedValue<number> {
  const value = useCountUp(target, options);
  useAnimatedReaction(
    () => target,
    (next) => {
      // kept for clarity; useCountUp already reacts to target changes
      void next;
    },
  );
  return value;
}
