/**
 * Centralized Liquid Glass design tokens (spec §16 — no duplicated styling).
 *
 * Glass depth levels (spec §2):
 *  L1 background glass · L2 standard cards · L3 interactive buttons ·
 *  L4 floating navigation & overlays.
 * Blur range 14–24px (research: cards 12–20, headers 8–12, modals 20–30 —
 * above 30 adds cost, not quality). Radius step scale: inline 8 · control 12 ·
 * card 24 · nav 20 · sheet 28 · pill for tap-targets.
 *
 * Motion (spec §13): press 100–150ms · release 250–350ms · icon 200–400ms ·
 * card 250–400ms · page 300–450ms — expressed via reanimated springs/timings
 * (see `motion` in tokens.ts for spring configs).
 */
export const liquid = {
  blur: {
    level1: 10,
    level2: 12,
    level3: 16,
    level4: 20,
  },
  radius: {
    inline: 8, // chips, tags, nested thumbs (concentric in cards: 24−16)
    control: 12, // inputs, small controls
    card: 24, // major cards/surfaces (spec 24–32)
    cardLarge: 28, // sheets/hero
    nav: 20, // floating bars
    sheet: 28, // modal sheets
    pill: 999, // "tap me" capsules only
  },
  border: 'rgba(255,255,255,0.65)',
  /**
   * Glass edge (research: a lit top-left rim + faint bottom hairline reads
   * as a real pane; the bottom line must stay whisper-light — a dark
   * hairline on white looks like dirt at the corners).
   */
  edge: {
    light: {
      top: 'rgba(255,255,255,0.95)',
      left: 'rgba(255,255,255,0.85)',
      right: 'rgba(255,255,255,0.55)',
      bottom: 'rgba(23,23,23,0.06)',
    },
    dark: {
      top: 'rgba(255,255,255,0.18)',
      left: 'rgba(255,255,255,0.12)',
      right: 'rgba(255,255,255,0.07)',
      bottom: 'rgba(0,0,0,0.18)',
    },
  },
  /** Spec press curve: scale ~0.96, spring release. */
  pressScale: 0.96,
  timing: {
    press: 120,
    release: 300,
    icon: 280,
    card: 320,
    page: 380,
  },
} as const;

/** Map a glass depth level to its blur intensity. */
export function levelBlur(level: 1 | 2 | 3 | 4): number {
  return liquid.blur[`level${level}`];
}
