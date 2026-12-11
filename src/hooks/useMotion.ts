import { useTheme } from '../theme';

/**
 * Returns true when motion is allowed (device reduced-motion is OFF).
 * All animated components must gate non-essential motion behind this flag.
 */
export function useMotionEnabled(): boolean {
  const { reducedMotion } = useTheme();
  return !reducedMotion;
}
