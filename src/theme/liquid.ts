/**
 * Centralized Liquid Glass design tokens (spec §16 — no duplicated styling).
 *
 * Glass depth levels (spec §2):
 *  L1 background glass · L2 standard cards · L3 interactive buttons ·
 *  L4 floating navigation & overlays.
 * Blur range 18–28px, border 1px rgba(255,255,255,0.65), white fill 42–60%
 * (light theme fill lives in tokens.ts `glass`), card radius 24–32,
 * button radius 40–60 (pill = radius.full).
 *
 * Motion (spec §13): press 100–150ms · release 250–350ms · icon 200–400ms ·
 * card 250–400ms · page 300–450ms — expressed via reanimated springs/timings
 * (see `motion` in tokens.ts for spring configs).
 */
export const liquid = {
  blur: {
    level1: 18,
    level2: 22,
    level3: 26,
    level4: 28,
  },
  radius: {
    card: 28, // spec 24–32 — softer neumorphic corners
    cardLarge: 32,
    control: 999,
    nav: 28,
  },
  border: 'rgba(255,255,255,0.65)',
  /**
   * Neumorphic edge lighting (spec §1 "Soft Neumorphism"): bright top-left
   * rim + darker bottom-right hairline on the same 1px border, layered over
   * the ambient shadow → an embossed "pressed-out" card.
   */
  edge: {
    light: {
      top: 'rgba(255,255,255,0.95)',
      left: 'rgba(255,255,255,0.85)',
      right: 'rgba(255,255,255,0.50)',
      bottom: 'rgba(23,23,23,0.10)',
    },
    dark: {
      top: 'rgba(255,255,255,0.22)',
      left: 'rgba(255,255,255,0.16)',
      right: 'rgba(255,255,255,0.08)',
      bottom: 'rgba(0,0,0,0.45)',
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
