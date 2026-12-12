import { describe, expect, it } from 'vitest';
import {
  REPORT_STATUSES,
  allowedTransitions,
  isReportStatus,
  isValidTransition,
  shortestPath,
} from '../src/services/statusMachine';

describe('status machine', () => {
  it('knows all 7 statuses', () => {
    expect(REPORT_STATUSES).toHaveLength(7);
    expect(isReportStatus('Under Review')).toBe(true);
    expect(isReportStatus('Done')).toBe(false);
  });

  it('allows the happy path Submitted → Resolved', () => {
    expect(isValidTransition('Submitted', 'Under Review')).toBe(true);
    expect(isValidTransition('Under Review', 'Accepted')).toBe(true);
    expect(isValidTransition('Accepted', 'In Progress')).toBe(true);
    expect(isValidTransition('In Progress', 'Resolved')).toBe(true);
  });

  it('rejects skipping stages', () => {
    expect(isValidTransition('Submitted', 'Resolved')).toBe(false);
    expect(isValidTransition('Submitted', 'Accepted')).toBe(false);
    expect(isValidTransition('Under Review', 'In Progress')).toBe(false);
  });

  it('allows rejection only from review-like stages', () => {
    expect(isValidTransition('Submitted', 'Rejected')).toBe(true);
    expect(isValidTransition('Accepted', 'Rejected')).toBe(true);
    expect(isValidTransition('Resolved', 'Rejected')).toBe(false);
  });

  it('allows admin reopen from terminal states', () => {
    expect(isValidTransition('Resolved', 'Under Review')).toBe(true);
    expect(isValidTransition('Rejected', 'Under Review')).toBe(true);
  });

  it('treats same-state transitions as no-ops (allowed)', () => {
    for (const s of REPORT_STATUSES) {
      expect(isValidTransition(s, s)).toBe(true);
    }
  });

  it('every status has a transition list', () => {
    for (const s of REPORT_STATUSES) {
      expect(Array.isArray(allowedTransitions(s))).toBe(true);
    }
    expect(allowedTransitions('Submitted')).toContain('Under Review');
  });
});

describe('shortestPath', () => {
  it('walks Submitted → In Progress in three steps', () => {
    expect(shortestPath('Submitted', 'In Progress')).toEqual([
      'Under Review',
      'Accepted',
      'In Progress',
    ]);
  });

  it('walks Submitted → Accepted in two steps (auto-approve)', () => {
    expect(shortestPath('Submitted', 'Accepted')).toEqual(['Under Review', 'Accepted']);
  });

  it('walks Accepted → Resolved in two steps', () => {
    expect(shortestPath('Accepted', 'Resolved')).toEqual(['In Progress', 'Resolved']);
  });

  it('returns [] for same status and null when unreachable', () => {
    expect(shortestPath('Resolved', 'Resolved')).toEqual([]);
    // Nothing ever transitions back into Submitted — the only dead end.
    expect(shortestPath('Rejected', 'Submitted')).toBeNull();
    expect(shortestPath('Resolved', 'Submitted')).toBeNull();
  });
});
