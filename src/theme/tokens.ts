/**
 * CivicEye AI design tokens.
 * Minimalism + Glassmorphism: Deep Navy / Midnight base, Electric Blue accent,
 * Soft Cyan secondary. All contrast pairs checked for accessible text.
 */

export const palette = {
  // Core brand
  midnight: '#0A1428',
  deepNavy: '#0D1B33',
  navy: '#12223F',
  electricBlue: '#3B82F6',
  electricBlueBright: '#5B9CFF',
  softCyan: '#67E8F9',
  // Semantic
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
  info: '#60A5FA',
  // Neutrals
  white: '#FFFFFF',
  grey50: '#F8FAFC',
  grey100: '#F1F5F9',
  grey300: '#CBD5E1',
  grey400: '#94A3B8',
  grey500: '#64748B',
  grey700: '#334155',
  grey800: '#1E293B',
  grey900: '#0F172A',
  black: '#020617',
} as const;

export interface ThemeColors {
  background: string;
  backgroundGradient: readonly [string, string, string];
  surface: string;
  glass: string;
  glassBorder: string;
  glassHighlight: string;
  glassShadow: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  secondary: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  border: string;
  overlay: string;
  tabBar: string;
  inputBg: string;
  skeleton: string;
}

export const darkColors: ThemeColors = {
  background: palette.midnight,
  backgroundGradient: ['#0A1428', '#0D1B33', '#12223F'],
  surface: palette.deepNavy,
  glass: 'rgba(255,255,255,0.07)',
  glassBorder: 'rgba(255,255,255,0.14)',
  glassHighlight: 'rgba(255,255,255,0.22)',
  glassShadow: 'rgba(0,0,0,0.35)',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  accent: palette.electricBlue,
  accentSoft: 'rgba(59,130,246,0.18)',
  secondary: palette.softCyan,
  success: palette.success,
  warning: palette.warning,
  danger: palette.danger,
  info: palette.info,
  border: 'rgba(255,255,255,0.10)',
  overlay: 'rgba(2,6,23,0.65)',
  tabBar: 'rgba(13,27,51,0.92)',
  inputBg: 'rgba(255,255,255,0.06)',
  skeleton: 'rgba(255,255,255,0.08)',
};

export const lightColors: ThemeColors = {
  background: '#F4F7FB',
  backgroundGradient: ['#EEF4FB', '#F4F7FB', '#E8EEF8'],
  surface: '#FFFFFF',
  glass: 'rgba(255,255,255,0.65)',
  glassBorder: 'rgba(255,255,255,0.9)',
  glassHighlight: 'rgba(255,255,255,1)',
  glassShadow: 'rgba(15,23,42,0.12)',
  textPrimary: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  accent: '#2563EB',
  accentSoft: 'rgba(37,99,235,0.12)',
  secondary: '#0891B2',
  success: '#059669',
  warning: '#D97706',
  danger: '#DC2626',
  info: '#2563EB',
  border: 'rgba(15,23,42,0.08)',
  overlay: 'rgba(15,23,42,0.4)',
  tabBar: 'rgba(255,255,255,0.92)',
  inputBg: 'rgba(15,23,42,0.05)',
  skeleton: 'rgba(15,23,42,0.08)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  full: 999,
} as const;

export const typography = {
  hero: { fontSize: 32, lineHeight: 40, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' as const, letterSpacing: -0.3 },
  heading: { fontSize: 18, lineHeight: 26, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  overline: { fontSize: 11, lineHeight: 16, fontWeight: '700' as const, letterSpacing: 1.1 },
  stat: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.5 },
} as const;

export const motion = {
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  springGentle: { damping: 24, stiffness: 160, mass: 1 },
  springSnappy: { damping: 14, stiffness: 300, mass: 0.8 },
  quick: 160,
  standard: 260,
  slow: 420,
  stagger: 70,
} as const;

export const shadows = {
  soft: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 4,
  },
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 8,
  },
} as const;
