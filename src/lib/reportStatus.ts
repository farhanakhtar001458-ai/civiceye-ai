/**
 * Report status state machine — client mirror of
 * server/src/services/statusMachine.ts (and the SQL RPC).
 *
 * Used by the Admin panel to decide which inline actions to show.
 * The server still validates every transition (409 on invalid) — this
 * mirror only keeps the UI honest.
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

export function isReportStatus(value: string): value is ReportStatus {
  return (REPORT_STATUSES as readonly string[]).includes(value);
}

export function allowedTransitions(from: string): ReportStatus[] {
  return isReportStatus(from) ? [...TRANSITIONS[from]] : [];
}

export type ActionKind = 'primary' | 'secondary' | 'danger';

export interface StatusAction {
  to: ReportStatus;
  /** Verb-first label (research: verb-first, sentence case). */
  label: string;
  kind: ActionKind;
}

/**
 * Inline actions for a card. At most ONE primary per card (research:
 * a single prominent primary; secondaries outlined/ghost; destructive
 * as danger with confirmation).
 */
export function nextActions(from: string): StatusAction[] {
  if (!isReportStatus(from)) return [];
  switch (from) {
    case 'Submitted':
      return [
        { to: 'Under Review', label: 'Start Review', kind: 'primary' },
        { to: 'Needs More Information', label: 'Request Info', kind: 'secondary' },
        { to: 'Rejected', label: 'Reject', kind: 'danger' },
      ];
    case 'Under Review':
      return [
        { to: 'Accepted', label: 'Accept', kind: 'primary' },
        { to: 'Needs More Information', label: 'Request Info', kind: 'secondary' },
        { to: 'Rejected', label: 'Reject', kind: 'danger' },
      ];
    case 'Accepted':
      return [
        { to: 'In Progress', label: 'Start Work', kind: 'primary' },
        { to: 'Rejected', label: 'Reject', kind: 'danger' },
      ];
    case 'In Progress':
      return [
        { to: 'Resolved', label: 'Mark Resolved', kind: 'primary' },
        { to: 'Needs More Information', label: 'Request Info', kind: 'secondary' },
      ];
    case 'Needs More Information':
      return [
        { to: 'Under Review', label: 'Resume Review', kind: 'primary' },
        { to: 'Rejected', label: 'Reject', kind: 'danger' },
      ];
    case 'Resolved':
    case 'Rejected':
      return [{ to: 'Under Review', label: 'Reopen', kind: 'secondary' }];
    default:
      return [];
  }
}

/** Tone key for status chips — mapped to theme colors at render time. */
export function statusToneKey(status: string): 'success' | 'danger' | 'accent' | 'warning' {
  if (status === 'Resolved') return 'success';
  if (status === 'Rejected' || status === 'Needs More Information') return 'danger';
  if (status === 'Accepted' || status === 'In Progress') return 'accent';
  return 'warning';
}
