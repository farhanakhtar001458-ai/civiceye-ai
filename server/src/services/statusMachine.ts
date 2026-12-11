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

export function isReportStatus(value: string): value is ReportStatus {
  return (REPORT_STATUSES as readonly string[]).includes(value);
}
