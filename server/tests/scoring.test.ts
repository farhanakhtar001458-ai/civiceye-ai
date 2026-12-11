import { describe, expect, it } from 'vitest';
import { categoryHasSafetyImpact, computePriorityScore } from '../src/services/scoring';

const base = {
  severity: 'Medium' as const,
  confidence: 0.8,
  independentReports: 1,
  ageHours: 0,
  humanVerified: false,
  safetyImpact: false,
};

describe('computePriorityScore', () => {
  it('returns a score within 0..100 and a valid level', () => {
    const r = computePriorityScore(base);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
    expect(['Critical', 'High', 'Medium', 'Low']).toContain(r.level);
  });

  it('is explainable — every result carries factor explanations', () => {
    const r = computePriorityScore(base);
    expect(r.explanation.length).toBeGreaterThanOrEqual(5);
    expect(r.explanation.map((e) => e.factor)).toContain('severity');
    expect(r.explanation.map((e) => e.factor)).toContain('confidence');
  });

  it('is deterministic for identical inputs', () => {
    expect(computePriorityScore(base)).toEqual(computePriorityScore(base));
  });

  it('scores High severity above Low severity, all else equal', () => {
    const low = computePriorityScore({ ...base, severity: 'Low' });
    const high = computePriorityScore({ ...base, severity: 'High' });
    expect(high.score).toBeGreaterThan(low.score);
  });

  it('corroboration from independent reports raises the score', () => {
    const one = computePriorityScore(base);
    const three = computePriorityScore({ ...base, independentReports: 3 });
    expect(three.score).toBeGreaterThan(one.score);
  });

  it('human verification raises the score', () => {
    const unverified = computePriorityScore(base);
    const verified = computePriorityScore({ ...base, humanVerified: true });
    expect(verified.score).toBeGreaterThan(unverified.score);
  });

  it('Critical level has an honesty guard — not granted from severity alone', () => {
    // Score reaches ≥85 (Critical band) but without verification,
    // corroboration, or ≥85% confidence — must be downgraded.
    const r = computePriorityScore({
      severity: 'Critical',
      confidence: 0.8,
      independentReports: 1,
      ageHours: 0,
      humanVerified: false,
      safetyImpact: false,
    });
    expect(r.score).toBeGreaterThanOrEqual(85); // inside the Critical band
    expect(r.level).not.toBe('Critical');
    expect(r.explanation.some((e) => e.factor === 'critical_guard')).toBe(true);
  });

  it('Critical IS reachable with human verification', () => {
    const r = computePriorityScore({
      severity: 'Critical',
      confidence: 0.9,
      independentReports: 3,
      ageHours: 48,
      humanVerified: true,
      safetyImpact: true,
    });
    expect(r.level).toBe('Critical');
  });

  it('age accumulates urgency up to the cap', () => {
    const fresh = computePriorityScore(base);
    const weekOld = computePriorityScore({ ...base, ageHours: 168 });
    expect(weekOld.score).toBeGreaterThan(fresh.score);
    const monthOld = computePriorityScore({ ...base, ageHours: 720 });
    expect(monthOld.score).toBeLessThanOrEqual(weekOld.score + 0); // capped at 168h
  });
});

describe('categoryHasSafetyImpact', () => {
  it('flags road/safety categories', () => {
    expect(categoryHasSafetyImpact('Pothole')).toBe(true);
    expect(categoryHasSafetyImpact('Broken Streetlight')).toBe(true);
  });
  it('does not flag cosmetic categories', () => {
    expect(categoryHasSafetyImpact('Garbage Accumulation')).toBe(false);
  });
});
