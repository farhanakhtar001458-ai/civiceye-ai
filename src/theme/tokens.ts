/**
 * CivicEye AI Liquid Glass design tokens.
 *
 * The default product appearance uses midnight navy, restrained cyan/blue
 * accents, translucent panes and high-contrast text. Solid action fills remain
 * deep enough to keep white labels readable; accent cyan is used for small
 * icons, progress and active states rather than body copy.
 */

export const palette = {
  // Core brand — CivicEye Liquid Glass
  midnight: '#07111F',
  deepNavy: '#0B1728',
  navy: '#101F33',
  electricBlue: '#56A8FF',
  electricBlueBright: '#78BAFF',
  softCyan: '#57D7FF',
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
  // Quiet midnight-to-slate atmosphere gives the glass a restrained substrate.
  backgroundGradient: ['#07111F', '#0B1728', '#101F33'],
  surface: palette.deepNavy,
  glass: 'rgba(255,255,255,0.06)',
  glassBorder: 'rgba(255,255,255,0.13)',
  glassHighlight: 'rgba(255,255,255,0.10)',
  glassShadow: 'rgba(0,0,0,0.42)',
  textPrimary: '#F5F8FF',
  textSecondary: '#A9B7CA',
  textMuted: '#8191A8',
  accent: palette.softCyan,
  accentSoft: 'rgba(87,215,255,0.14)',
  // Solid primary fills keep white labels comfortably legible; the brighter
  // cyan accent is reserved for icons, progress and small active indicators.
  accentFill: palette.blue600,
  accentFillDeep: palette.blue700,
  dangerFill: palette.red600,
  successFill: palette.emerald700,
  btnBorder: 'rgba(255,255,255,0.28)',
  secondary: '#8B9CFF',
  success: '#53D6A1',
  warning: '#F4C46B',
  danger: '#FF858A',
  info: '#75B9FF',
  critical: '#FF626B',
  successTint: 'rgba(83,214,161,0.15)',
  warningTint: 'rgba(244,196,107,0.15)',
  dangerTint: 'rgba(255,133,138,0.15)',
  infoTint: 'rgba(117,185,255,0.15)',
  border: 'rgba(255,255,255,0.11)',
  overlay: 'rgba(2,6,23,0.74)',
  tabBar: 'rgba(7,17,31,0.84)',
  tabBarBorder: 'rgba(255,255,255,0.12)',
  inputBg: 'rgba(4,12,23,0.72)',
  skeleton: 'rgba(255,255,255,0.09)',
};

/** Optional light-compatible palette used by the shared theme provider. */
export const lightColors: ThemeColors = {
  background: '#FFFFFF', // optional light-mode canvas
  // Near-white diagonal with the faintest cool tint — enough substrate for
  // blur/refraction while the screen still reads pure white.
  backgroundGradient: ['#FFFFFF', '#FAFBFF', '#F3F6FE'],
  surface: '#F6F8FC',
  glass: 'rgba(255,255,255,0.72)', // white glass 72% — pane over white
  glassBorder: 'rgba(255,255,255,0.95)', // lit rim (definition = shadow)
  glassHighlight: 'rgba(255,255,255,0.98)',
  glassShadow: 'rgba(23,23,23,0.12)',
  textPrimary: '#171717',
  textSecondary: '#77746F', // 4.6:1 on white
  textMuted: '#8A867F', // 3.4:1 — captions/placeholders (was 2.4)
  accent: '#2E5FB0', // 5.4:1 on white
  accentSoft: 'rgba(46,95,176,0.10)',
  accentFill: '#2E5FB0', // white 5.9:1
  accentFillDeep: '#234B8A',
  dangerFill: palette.red600, // white 4.83:1
  successFill: palette.emerald700, // white 5.48:1
  btnBorder: '#77746F', // 4.6:1 on white (UI ≥3:1)
  secondary: '#77746F',
  success: '#1B6E3F', // 5.4:1
  warning: '#92400E', // 6.0:1
  danger: '#B91C1C', // 5.6:1
  info: '#2E5FB0',
  critical: '#F04444', // icon fills only
  successTint: '#B8E8C5',
  warningTint: '#F3CB8D',
  dangerTint: 'rgba(240,68,68,0.16)',
  infoTint: '#8FAFD9',
  border: 'rgba(23,23,23,0.08)', // hairline — the definition line on white
  overlay: 'rgba(23,23,23,0.45)',
  tabBar: 'rgba(255,255,255,0.82)', // research: floating header white 70–90%
  tabBarBorder: 'rgba(23,23,23,0.06)',
  inputBg: 'rgba(255,255,255,0.85)', // denser than cards (0.72) → fields read solid-enough
  skeleton: 'rgba(23,23,23,0.08)',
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

/** Restrained elevation tokens; surfaces prefer lightness and rim over heavy shadow. */
export const shadows = {
  soft: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 4,
  },
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.32,
    shadowRadius: 24,
    elevation: 7,
  },
  /** Restrained colored elevation for solid action buttons. */
  actionBlue: {
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 15,
    elevation: 5,
  },
  actionRed: {
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.26,
    shadowRadius: 15,
    elevation: 5,
  },
} as const;
