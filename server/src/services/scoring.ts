/**
 * Explainable advisory priority scoring (REQ-AI-2).
 * Pure, deterministic, unit-testable. Combines AI severity/confidence with
 * corroboration, age, safety impact and human verification.
 *
 * IMPORTANT: this is advisory. It never labels anything an emergency on its
 * own — Critical requires either human verification or strong corroboration.
 */
export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';
export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export interface ScoreInput {
  severity: Severity;
  /** AI image confidence 0..1 */
  confidence: number;
  /** Number of independent reports of the same issue (incl. this one). */
  independentReports: number;
  /** Age of the oldest related report in hours. */
  ageHours: number;
  /** Human reviewer confirmed the classification. */
  humanVerified: boolean;
  /** Potential public-safety impact flag (derived from category/severity). */
  safetyImpact: boolean;
}

export interface ScoreResult {
  score: number; // 0..100
  level: PriorityLevel;
  explanation: { factor: string; contribution: number; detail: string }[];
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const SEVERITY_BASE: Record<Severity, number> = {
  Low: 25,
  Medium: 45,
  High: 65,
  Critical: 80,
};

export function computePriorityScore(input: ScoreInput): ScoreResult {
  const explanation: ScoreResult['explanation'] = [];
  let score = SEVERITY_BASE[input.severity];
  explanation.push({
    factor: 'severity',
    contribution: SEVERITY_BASE[input.severity],
    detail: `Base weight for estimated severity "${input.severity}"`,
  });

  // Confidence scales the severity claim: unsure evidence counts less.
  const confFactor = clamp(input.confidence, 0, 1);
  const confAdj = Math.round((confFactor - 0.5) * 20); // -10..+10
  score += confAdj;
  explanation.push({
    factor: 'confidence',
    contribution: confAdj,
    detail: `AI confidence ${Math.round(confFactor * 100)}% ${confAdj >= 0 ? 'strengthens' : 'weakens'} the estimate`,
  });

  // Corroboration: independent reports of the same problem.
  const corroboration = Math.min(15, (Math.max(1, input.independentReports) - 1) * 5);
  score += corroboration;
  explanation.push({
    factor: 'corroboration',
    contribution: corroboration,
    detail: `${input.independentReports} independent report(s) of this issue`,
  });

  // Age: unresolved problems gain urgency over time (max +10 over 7 days).
  const ageAdj = Math.min(10, Math.round((clamp(input.ageHours, 0, 168) / 168) * 10));
  score += ageAdj;
  explanation.push({
    factor: 'age',
    contribution: ageAdj,
    detail: `Oldest related report is ${Math.round(input.ageHours)}h old`,
  });

  // Safety impact (e.g. road damage, dark streets) nudges upward.
  const safetyAdj = input.safetyImpact ? 8 : 0;
  score += safetyAdj;
  explanation.push({
    factor: 'safety_impact',
    contribution: safetyAdj,
    detail: input.safetyImpact ? 'Category has potential public-safety implications' : 'No safety flag',
  });

  // Human verification is the strongest signal.
  const humanAdj = input.humanVerified ? 7 : 0;
  score += humanAdj;
  explanation.push({
    factor: 'human_verification',
    contribution: humanAdj,
    detail: input.humanVerified ? 'Confirmed by a human reviewer' : 'Awaiting human review',
  });

  score = clamp(Math.round(score), 0, 100);

  // Level mapping with honesty guard: Critical needs corroboration,
  // verification or high confidence — never from severity alone.
  let level: PriorityLevel;
  if (score >= 85) {
    level = 'Critical';
  } else if (score >= 65) {
    level = 'High';
  } else if (score >= 40) {
    level = 'Medium';
  } else {
    level = 'Low';
  }

  if (
    level === 'Critical' &&
    !input.humanVerified &&
    input.independentReports < 3 &&
    input.confidence < 0.85
  ) {
    level = 'High';
    explanation.push({
      factor: 'critical_guard',
      contribution: -1,
      detail: 'Downgraded to High: Critical requires human verification, 3+ reports, or ≥85% confidence',
    });
  }

  return { score, level, explanation };
}

/** Categories where an issue threatens physical safety. */
const SAFETY_CATEGORIES = new Set([
  'Pothole',
  'Broken Streetlight',
  'Road Damage',
  'Damaged Public Infrastructure',
  'Drainage Problem',
]);

export function categoryHasSafetyImpact(category: string): boolean {
  return SAFETY_CATEGORIES.has(category);
}
