/**
 * Report status state machine — single source of truth for valid
 * transitions (also mirrored in the SQL RPC for defense in depth).
 */
export const REPORT_STATUSES = [
  'Submitted',
  'Under Review',
  'Accepted',
  'In Progress',
  'Resolved',
  'Rejected',
  'Needs More Information',
] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

const TRANSITIONS: Record<ReportStatus, ReportStatus[]> = {
  Submitted: ['Under Review', 'Rejected', 'Needs More Information'],
  'Under Review': ['Accepted', 'Rejected', 'Needs More Information'],
  Accepted: ['In Progress', 'Rejected'],
  'In Progress': ['Resolved', 'Needs More Information'],
  'Needs More Information': ['Under Review', 'Rejected'],
  Resolved: ['Under Review'], // admin reopen
  Rejected: ['Under Review'], // admin appeal/reopen
};

export function isValidTransition(from: ReportStatus, to: ReportStatus): boolean {
  if (from === to) return true;
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function allowedTransitions(from: ReportStatus): ReportStatus[] {
  return TRANSITIONS[from] ?? [];
}

/**
 * Shortest valid transition path (BFS) from → to, inclusive of `to`.
 * Returns [] when from === to, null when unreachable.
 * Used by AI auto-approve (Submitted → … → Accepted) and progress-photo
 * updates (e.g. Submitted → … → In Progress).
 */
export function shortestPath(from: ReportStatus, to: ReportStatus): ReportStatus[] | null {
  if (from === to) return [];
  const queue: Array<{ at: ReportStatus; path: ReportStatus[] }> = [{ at: from, path: [] }];
  const seen = new Set<ReportStatus>([from]);
  while (queue.length > 0) {
    const { at, path } = queue.shift()!;
    for (const next of TRANSITIONS[at] ?? []) {
      if (seen.has(next)) continue;
      const nextPath = [...path, next];
      if (next === to) return nextPath;
      seen.add(next);
      queue.push({ at: next, path: nextPath });
    }
  }
  return null;
}

export function isReportStatus(value: string): value is ReportStatus {
  return (REPORT_STATUSES as readonly string[]).includes(value);
}
