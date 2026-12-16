/**
 * CivicEye AI design tokens.
 *
 * Minimalism + Glassmorphism: Deep Navy / Midnight base, Electric Blue accent,
 * Soft Cyan secondary — per REQ-UI-3.
 *
 * Color choices are research-backed and contrast-verified (WCAG 2.1):
 * - Text pairings meet 4.5:1 (normal) / 3:1 (large + UI graphics).
 * - Solid button fills carry white labels at ≥4.5:1:
 *     accentFill  #2563EB → white 5.17:1   (research: primary #2563EB / pressed #1D4ED8)
 *     dangerFill  #DC2626 → white 4.83:1   (muted 2026 red, not pure #FF0000)
 *     successFill #047857 → white 5.48:1
 * - `accent` (#3B82F6) stays for icons/indicators on dark (4.99:1 vs midnight)
 *   and never sits under white body text (3.68:1 — would fail).
 * - Dark-mode text is slightly dimmed (#E8EDF5, 15.6:1) to avoid halation;
 *   elevation is expressed via surface lightness, not heavier shadows.
 * - Glass fill/border opacity raised (0.10/0.18) so text keeps a contrast
 *   floor over blur (glassmorphism 2026 guidance: readability > aesthetics).
 */

export const palette = {
  // Core brand
  midnight: '#0A1428',
  deepNavy: '#0D1B33',
  navy: '#12223F',
  electricBlue: '#3B82F6',
  electricBlueBright: '#5B9CFF',
  softCyan: '#67E8F9',
  // Action fills (white-label safe — see header)
  blue600: '#2563EB',
  blue700: '#1D4ED8',
  red600: '#DC2626',
  emerald700: '#047857',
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
  /** Solid primary-action fill — white label ≥4.5:1. */
  accentFill: string;
  /** Darker end of the primary gradient / pressed state. */
  accentFillDeep: string;
  /** Solid destructive fill — white label ≥4.5:1 (use `danger` for text/icons). */
  dangerFill: string;
  /** Solid success fill (status surfaces, success buttons) — white ≥4.5:1. */
  successFill: string;
  /** Outline border for secondary buttons — ≥3:1 against background. */
  btnBorder: string;
  secondary: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  /** Vivid critical accent (icon fills only — never small text, <4.5:1). */
  critical: string;
  /** Translucent tint fills for glass badges/chips (spec accent colors). */
  successTint: string;
  warningTint: string;
  dangerTint: string;
  infoTint: string;
  border: string;
  overlay: string;
  tabBar: string;
  tabBarBorder: string;
  inputBg: string;
  skeleton: string;
}

export const darkColors: ThemeColors = {
  background: palette.midnight,
  // Deep diagonal wash — subtle substrate so glass has something to refract.
  backgroundGradient: ['#101C36', '#0A1428', '#070F20'],
  surface: palette.deepNavy,
  glass: 'rgba(255,255,255,0.10)',
  glassBorder: 'rgba(255,255,255,0.18)',
  glassHighlight: 'rgba(255,255,255,0.16)',
  glassShadow: 'rgba(0,0,0,0.35)',
  textPrimary: '#E8EDF5', // slightly dimmed per dark-mode research (15.6:1)
  textSecondary: palette.grey300,
  textMuted: palette.grey400,
  accent: palette.electricBlue, // icons/indicators on dark (4.99:1)
  accentSoft: 'rgba(59,130,246,0.18)',
  accentFill: palette.blue600, // white 5.17:1
  accentFillDeep: palette.blue700, // white 6.70:1
  dangerFill: palette.red600, // white 4.83:1
  successFill: palette.emerald700, // white 5.48:1
  btnBorder: palette.grey500, // 3.86:1 vs midnight
  secondary: palette.softCyan,
  success: palette.success,
  warning: palette.warning,
  danger: palette.danger,
  info: palette.info,
  critical: '#F04444',
  successTint: 'rgba(52,211,153,0.20)',
  warningTint: 'rgba(251,191,36,0.18)',
  dangerTint: 'rgba(248,113,113,0.18)',
  infoTint: 'rgba(96,165,250,0.18)',
  border: 'rgba(255,255,255,0.12)',
  overlay: 'rgba(2,6,23,0.65)',
  tabBar: 'rgba(13,27,51,0.94)',
  tabBarBorder: 'rgba(255,255,255,0.10)',
  inputBg: 'rgba(0,0,0,0.25)',
  skeleton: 'rgba(255,255,255,0.10)',
};

/**
 * Light theme — white-first civic blue glass. Cool-tinted surfaces, a restrained
 * blue wash and defined rims keep the UI crisp on mobile and desktop. Primary,
 * secondary and muted text stay comfortably legible on white; solid action fills
 * retain white-label contrast and status colours are never used without labels.
 */
export const lightColors: ThemeColors = {
  background: '#FFFFFF',
  // A quiet cool-blue wash keeps the canvas white while giving glass a little depth.
  backgroundGradient: ['#FFFFFF', '#F9FBFF', '#F1F6FF'],
  surface: '#F7FAFF',
  glass: 'rgba(255,255,255,0.84)',
  glassBorder: 'rgba(255,255,255,0.96)',
  glassHighlight: 'rgba(255,255,255,0.98)',
  glassShadow: 'rgba(24,67,124,0.12)',
  textPrimary: '#142943',
  textSecondary: '#50657E',
  textMuted: '#60748D',
  accent: '#1768C8',
  accentSoft: 'rgba(23,104,200,0.10)',
  accentFill: '#1768C8',
  accentFillDeep: '#104F9D',
  dangerFill: palette.red600,
  successFill: palette.emerald700,
  btnBorder: '#71849B',
  secondary: '#506A88',
  success: '#176B46',
  warning: '#945400',
  danger: '#B42336',
  info: '#1768C8',
  critical: '#D9364F',
  successTint: 'rgba(26,139,91,0.12)',
  warningTint: 'rgba(220,145,38,0.14)',
  dangerTint: 'rgba(217,54,79,0.12)',
  infoTint: 'rgba(23,104,200,0.12)',
  border: 'rgba(32,75,129,0.12)',
  overlay: 'rgba(11,31,57,0.44)',
  tabBar: 'rgba(255,255,255,0.92)',
  tabBarBorder: 'rgba(32,75,129,0.10)',
  inputBg: '#F6F9FE',
  skeleton: 'rgba(38,91,157,0.09)',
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

/**
 * Corner radius step scale (research: radius must be a function of size —
 * inline 8 · controls/inputs 12 · cards 24 (spec) · sheets 28 · pill only
 * for "tap me" controls). Concentricity rule: an element nested in a card
 * with padding p gets radius = card − p (24 − 16 padding = 8).
 */
export const radius = {
  sm: 8, // inline: checkboxes, nested images/thumbs (concentric in cards)
  md: 12, // controls: inputs, rows, small boxes
  lg: 16, // medium standalone containers
  xl: 24, // dialogs / large nested (== card scale)
  xxl: 28, // sheets (modal sheet top)
  /** Major cards & surfaces (spec §2: 24–32; concentric inner = 8 @ pad 16). */
  card: 24,
  full: 999,
} as const;

/**
 * Button sizing system (research: HIG 44pt / Material 48dp targets,
 * 44–48 standard, 52–56 hero, sm for dense rows, ≥8px between targets).
 */
export const buttonSizes = {
  sm: { minHeight: 40, paddingHorizontal: 14, fontSize: 14 },
  md: { minHeight: 48, paddingHorizontal: 20, fontSize: 16 },
  lg: { minHeight: 54, paddingHorizontal: 24, fontSize: 17 },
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

/**
 * Shadows tuned for the white glass theme (research: on light backgrounds
 * the shadow — not the blur — does the lifting; keep 0.10–0.14, spread wide).
 */
export const shadows = {
  soft: {
    shadowColor: '#1B2A4A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 3,
  },
  card: {
    shadowColor: '#1B2A4A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 6,
  },
  /** Colored elevation for solid action buttons (dark-mode depth). */
  actionBlue: {
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  actionRed: {
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
} as const;
