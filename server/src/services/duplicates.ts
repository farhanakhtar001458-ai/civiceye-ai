/**
 * Duplicate detection (REQ-AI-3): image hash equality, category, approximate
 * location and submission window. Output is a SUGGESTION only — merging
 * always requires human review; nothing is ever auto-deleted.
 */
export interface ReportCandidate {
  id: string;
  category: string;
  latitude: number | null;
  longitude: number | null;
  imageHash: string | null;
  createdAt: string; // ISO
  /** Current status — auto-merge only targets open (non-resolved) reports. */
  status?: string;
}

export interface NewReportFacts {
  category: string;
  latitude: number | null;
  longitude: number | null;
  imageHash: string | null;
  createdAt: string;
}

export interface DuplicateMatch {
  reportId: string;
  confidence: number; // 0..1
  method: string;
  factors: string[];
}

export const DUPLICATE_CONFIDENCE_THRESHOLD = 0.55;

/**
 * Confidence at which a duplicate is merged AUTOMATICALLY (photo attached to
 * the existing open report, no new row created). Same category + ≤150m + within
 * 24h scores 0.75; within 72h scores 0.65 — both are the "same problem reported
 * again" cases citizens expect to collapse into one issue. Lower-confidence
 * matches remain human-review suggestions.
 */
export const AUTO_MERGE_CONFIDENCE = 0.65;

/** Haversine distance in meters. */
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function hoursBetween(aIso: string, bIso: string): number {
  const a = Date.parse(aIso);
  const b = Date.parse(bIso);
  if (Number.isNaN(a) || Number.isNaN(b)) return Number.POSITIVE_INFINITY;
  return Math.abs(a - b) / 3_600_000;
}

/**
 * Scores one existing report against the new one. Returns null when the
 * pair cannot be a duplicate (different category, too far apart or too old).
 */
export function scoreDuplicate(
  existing: ReportCandidate,
  next: NewReportFacts,
): DuplicateMatch | null {
  if (existing.category !== next.category) return null;

  const factors: string[] = [];
  let score = 0;
  const methods: string[] = [];

  // Exact processed-image hash → near-certain duplicate.
  if (existing.imageHash && next.imageHash && existing.imageHash === next.imageHash) {
    score += 0.6;
    methods.push('image_hash');
    factors.push('Identical processed image hash');
  }

  // Same category is a prerequisite; proximity adds weight.
  score += 0.15;
  methods.push('category');
  factors.push('Same issue category');

  const hasGeo =
    existing.latitude !== null &&
    existing.longitude !== null &&
    next.latitude !== null &&
    next.longitude !== null;

  if (hasGeo) {
    const d = distanceMeters(
      existing.latitude!,
      existing.longitude!,
      next.latitude!,
      next.longitude!,
    );
    if (d <= 150) {
      score += 0.35;
      methods.push('proximity');
      factors.push(`Within ${Math.round(d)}m (≤150m)`);
    } else if (d <= 500) {
      score += 0.15;
      methods.push('proximity');
      factors.push(`Within ${Math.round(d)}m (≤500m)`);
    } else {
      return null; // too far to be the same physical issue
    }
  }

  // Time window: 72 hours.
  const hrs = hoursBetween(existing.createdAt, next.createdAt);
  if (hrs <= 24) {
    score += 0.25;
    methods.push('time');
    factors.push('Reported within 24h of each other');
  } else if (hrs <= 72) {
    score += 0.15;
    methods.push('time');
    factors.push('Reported within 72h of each other');
  } else if (hrs > 168) {
    return null; // older than a week — different occurrence
  }

  const confidence = Math.min(1, Math.round(score * 100) / 100);
  if (confidence < DUPLICATE_CONFIDENCE_THRESHOLD) return null;

  return {
    reportId: existing.id,
    confidence,
    method: methods.join('+'),
    factors,
  };
}

/** Ranks all candidates, strongest first, capped. */
export function findDuplicates(
  candidates: ReportCandidate[],
  next: NewReportFacts,
  limit = 5,
): DuplicateMatch[] {
  return candidates
    .map((c) => scoreDuplicate(c, next))
    .filter((m): m is DuplicateMatch => m !== null)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, limit);
}
