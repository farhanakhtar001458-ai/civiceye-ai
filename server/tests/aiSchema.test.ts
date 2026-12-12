import { describe, expect, it } from 'vitest';
import { parseAiAnalysis, parseWorkCompare } from '../src/schemas/ai';

const valid = {
  category: 'Pothole',
  confidence: 0.94,
  severity: 'High',
  priority_score: 82,
  description: 'Road surface damage detected',
  suggested_action: 'Inspection recommended',
  requires_human_review: true,
};

describe('parseAiAnalysis (strict AI output schema)', () => {
  it('accepts a valid analysis object', () => {
    const r = parseAiAnalysis(valid);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.category).toBe('Pothole');
  });

  it('accepts a JSON string (as returned by the model)', () => {
    const r = parseAiAnalysis(JSON.stringify(valid));
    expect(r.ok).toBe(true);
  });

  it('rejects malformed JSON strings', () => {
    expect(parseAiAnalysis('{not json').ok).toBe(false);
  });

  it('rejects unknown categories', () => {
    const r = parseAiAnalysis({ ...valid, category: 'Alien Invasion' });
    expect(r.ok).toBe(false);
  });

  it('rejects out-of-range confidence', () => {
    expect(parseAiAnalysis({ ...valid, confidence: 1.5 }).ok).toBe(false);
    expect(parseAiAnalysis({ ...valid, confidence: -0.2 }).ok).toBe(false);
  });

  it('rejects out-of-range priority_score', () => {
    expect(parseAiAnalysis({ ...valid, priority_score: 140 }).ok).toBe(false);
    expect(parseAiAnalysis({ ...valid, priority_score: -5 }).ok).toBe(false);
  });

  it('rejects non-integer priority_score', () => {
    expect(parseAiAnalysis({ ...valid, priority_score: 82.5 }).ok).toBe(false);
  });

  it('rejects missing fields', () => {
    const { suggested_action: _omitted, ...incomplete } = valid;
    expect(parseAiAnalysis(incomplete).ok).toBe(false);
  });

  it('forces human review when confidence is low', () => {
    const r = parseAiAnalysis({ ...valid, confidence: 0.42, requires_human_review: false });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.requires_human_review).toBe(true);
  });

  it('forces human review + caps confidence on insufficient evidence', () => {
    const r = parseAiAnalysis({ ...valid, insufficient_evidence: true, confidence: 0.9, requires_human_review: false });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.requires_human_review).toBe(true);
      expect(r.data.confidence).toBeLessThanOrEqual(0.5);
    }
  });

  it('rejects arrays and primitives', () => {
    expect(parseAiAnalysis([valid]).ok).toBe(false);
    expect(parseAiAnalysis('Pothole').ok).toBe(false);
    expect(parseAiAnalysis(null).ok).toBe(false);
  });
});

describe('parseWorkCompare (progress photos)', () => {
  const valid = {
    same_issue: true,
    work_status: 'in_progress',
    confidence: 0.82,
    reason: 'Same junction, fresh asphalt work visible.',
  };

  it('accepts a valid comparison', () => {
    const r = parseWorkCompare(valid);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.work_status).toBe('in_progress');
  });

  it('rejects unknown work_status values', () => {
    expect(parseWorkCompare({ ...valid, work_status: 'finished' }).ok).toBe(false);
  });

  it('rejects out-of-range confidence', () => {
    expect(parseWorkCompare({ ...valid, confidence: 1.4 }).ok).toBe(false);
  });

  it('rejects non-objects', () => {
    expect(parseWorkCompare('resolved').ok).toBe(false);
    expect(parseWorkCompare(null).ok).toBe(false);
  });
});
