import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';

import { darkColors, lightColors, type ThemeColors } from './tokens';

export type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: 'dark' | 'light';
  colors: ThemeColors;
  reducedMotion: boolean;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggle: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // The dark Liquid Glass palette is the intentional product default. Keep
  // the mode API theme-aware so a future appearance control can opt into
  // light or system colors without changing any screen components.
  const [mode, setModeState] = useState<ThemeMode>('dark');
  const systemScheme = useColorScheme();
  const [reducedMotion, setReducedMotion] = useState(false);

  // Track the OS reduced-motion setting.
  useEffect(() => {
    let mounted = true;
    const sync = (value: boolean) => mounted && setReducedMotion(value);
    AccessibilityInfo.isReduceMotionEnabled().then(sync).catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', sync);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const resolved: 'dark' | 'light' =
    mode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : mode;
  const colors: ThemeColors = resolved === 'dark' ? darkColors : lightColors;

  // Keep Tailwind's explicit `dark:` variant and browser-native controls in
  // sync with the palette selected by this provider (not just the OS theme).
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.style.colorScheme = resolved;
    root.style.backgroundColor = colors.background;
    if (document.body) document.body.style.backgroundColor = colors.background;
  }, [colors.background, resolved]);

  const setMode = useCallback(async (next: ThemeMode) => {
    setModeState(next);
  }, []);

  const toggle = useCallback(async () => {
    setModeState((current) => {
      const active = current === 'system' ? resolved : current;
      return active === 'dark' ? 'light' : 'dark';
    });
  }, [resolved]);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, resolved, colors, reducedMotion, setMode, toggle }),
    [mode, resolved, colors, reducedMotion, setMode, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within <ThemeProvider>');
  return ctx;
}
