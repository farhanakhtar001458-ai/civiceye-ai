import { describe, expect, it } from 'vitest';
import {
  distanceMeters,
  findDuplicates,
  scoreDuplicate,
  type NewReportFacts,
  type ReportCandidate,
} from '../src/services/duplicates';

const now = '2026-12-11T12:00:00.000Z';

const existing = (over: Partial<ReportCandidate> = {}): ReportCandidate => ({
  id: '11111111-1111-1111-1111-111111111111',
  category: 'Pothole',
  latitude: 23.2599,
  longitude: 77.4126,
  imageHash: 'abc123',
  createdAt: now,
  ...over,
});

const next = (over: Partial<NewReportFacts> = {}): NewReportFacts => ({
  category: 'Pothole',
  latitude: 23.2601,
  longitude: 77.4128,
  imageHash: 'abc123',
  createdAt: now,
  ...over,
});

describe('distanceMeters', () => {
  it('returns ~0 for identical points', () => {
    expect(distanceMeters(23.2599, 77.4126, 23.2599, 77.4126)).toBeLessThan(1);
  });
  it('computes a sane distance for nearby points', () => {
    const d = distanceMeters(23.2599, 77.4126, 23.2699, 77.4126); // ~1.1km north
    expect(d).toBeGreaterThan(1000);
    expect(d).toBeLessThan(1200);
  });
});

describe('scoreDuplicate', () => {
  it('flags identical image hash + close geo + same time as high confidence', () => {
    const m = scoreDuplicate(existing(), next());
    expect(m).not.toBeNull();
    expect(m!.confidence).toBeGreaterThanOrEqual(0.8);
    expect(m!.method).toContain('image_hash');
  });

  it('rejects different categories outright', () => {
    expect(scoreDuplicate(existing({ category: 'Garbage Accumulation' }), next())).toBeNull();
  });

  it('rejects pairs too far apart', () => {
    const far = next({ latitude: 23.5, longitude: 77.9 }); // tens of km away
    expect(scoreDuplicate(existing(), far)).toBeNull();
  });

  it('rejects reports older than a week apart', () => {
    const old = existing({ createdAt: '2026-11-01T12:00:00.000Z' });
    expect(scoreDuplicate(old, next())).toBeNull();
  });

  it('does not require image hash (geo+category+time still matches)', () => {
    const m = scoreDuplicate(existing({ imageHash: null }), next({ imageHash: null }));
    expect(m).not.toBeNull();
    expect(m!.confidence).toBeGreaterThanOrEqual(0.55);
    expect(m!.method).not.toContain('image_hash');
  });

  it('nearby but 2 days apart still matches below the hash score', () => {
    const m = scoreDuplicate(
      existing({ imageHash: null, createdAt: '2026-12-09T12:00:00.000Z' }),
      next({ imageHash: null }),
    );
    expect(m).not.toBeNull();
    expect(m!.confidence).toBeLessThan(0.9);
  });
});

describe('findDuplicates', () => {
  it('sorts strongest first and caps the limit', () => {
    const candidates = [
      existing({ id: 'weak', imageHash: null, createdAt: '2026-12-09T12:00:00.000Z' }),
      existing({ id: 'strong' }),
      existing({ id: 'other', category: 'Water Leakage' }),
      existing({ id: 'far', latitude: 10.0, longitude: 10.0 }),
    ];
    const matches = findDuplicates(candidates, next(), 5);
    expect(matches.length).toBe(2);
    expect(matches[0].reportId).toBe('strong');
    expect(matches[0].confidence).toBeGreaterThanOrEqual(matches[1].confidence);
  });
});
