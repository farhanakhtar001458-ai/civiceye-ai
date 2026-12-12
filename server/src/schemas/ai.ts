import { z } from 'zod';

/**
 * Strict schema for Gemini's structured JSON output (REQ-AI / REQ-SEC-5).
 * Anything malformed is rejected here — AI output never reaches the DB
 * unvalidated, and never executes queries or code.
 */
export const CATEGORIES = [
  'Pothole',
  'Garbage Accumulation',
  'Water Leakage',
  'Broken Streetlight',
  'Damaged Public Infrastructure',
  'Drainage Problem',
  'Road Damage',
  'Other Civic Issue',
] as const;

export const aiAnalysisSchema = z.object({
  category: z.enum(CATEGORIES),
  confidence: z.number().min(0).max(1),
  severity: z.enum(['Low', 'Medium', 'High', 'Critical']),
  /** Advisory only — never an official diagnosis or emergency declaration. */
  priority_score: z.number().int().min(0).max(100),
  description: z.string().min(1).max(300),
  suggested_action: z.string().min(1).max(300),
  requires_human_review: z.boolean(),
  /** Set true when the image is too unclear to classify confidently. */
  insufficient_evidence: z.boolean().optional().default(false),
});

export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;

/**
 * Validates a raw model response. Rejects on any parse error or constraint
 * violation — callers must fall back to a human-review analysis.
 */
export function parseAiAnalysis(raw: unknown): { ok: true; data: AiAnalysis } | { ok: false; error: string } {
  const json =
    typeof raw === 'string'
      ? (() => {
          try {
            return JSON.parse(raw) as unknown;
          } catch {
            return null;
          }
        })()
      : raw;

  if (json === null || typeof json !== 'object') {
    return { ok: false, error: 'AI response was not a JSON object' };
  }

  const result = aiAnalysisSchema.safeParse(json);
  if (!result.success) {
    return { ok: false, error: `AI response failed schema: ${result.error.issues[0]?.message ?? 'unknown'}` };
  }

  // Honesty guard: low confidence must demand human review.
  const data = result.data;
  if (data.confidence < 0.6 && !data.requires_human_review) {
    data.requires_human_review = true;
  }
  if (data.insufficient_evidence) {
    data.requires_human_review = true;
    data.confidence = Math.min(data.confidence, 0.5);
  }

  return { ok: true, data };
}

/** ---------------------------------------------------------------
 * Progress-photo comparison (AI auto status updates).
 * Two photos: A = existing issue, B = fresh photo from the area.
 * --------------------------------------------------------------- */
export const workCompareSchema = z.object({
  same_issue: z.boolean(),
  work_status: z.enum(['none', 'in_progress', 'resolved']),
  confidence: z.number().min(0).max(1),
  reason: z.string().min(1).max(300),
});

export type WorkCompare = z.infer<typeof workCompareSchema>;

/** Validates a raw work-comparison response — same strictness as analysis. */
export function parseWorkCompare(raw: unknown): { ok: true; data: WorkCompare } | { ok: false; error: string } {
  const json =
    typeof raw === 'string'
      ? (() => {
          try {
            return JSON.parse(raw) as unknown;
          } catch {
            return null;
          }
        })()
      : raw;

  if (json === null || typeof json !== 'object') {
    return { ok: false, error: 'AI response was not a JSON object' };
  }

  const result = workCompareSchema.safeParse(json);
  if (!result.success) {
    return { ok: false, error: `AI response failed schema: ${result.error.issues[0]?.message ?? 'unknown'}` };
  }
  return { ok: true, data: result.data };
}
