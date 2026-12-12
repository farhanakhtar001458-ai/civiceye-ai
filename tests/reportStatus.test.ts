import {
  allowedTransitions,
  isReportStatus,
  nextActions,
  REPORT_STATUSES,
  statusToneKey,
} from '../src/lib/reportStatus';

describe('reportStatus state machine (client mirror)', () => {
  it('recognises every known status and rejects unknown ones', () => {
    for (const s of REPORT_STATUSES) expect(isReportStatus(s)).toBe(true);
    expect(isReportStatus('Closed')).toBe(false);
    expect(isReportStatus('')).toBe(false);
  });

  it('gives every status at least one action and at most one primary', () => {
    for (const s of REPORT_STATUSES) {
      const actions = nextActions(s);
      expect(actions.length).toBeGreaterThan(0);
      expect(actions.filter((a) => a.kind === 'primary').length).toBeLessThanOrEqual(1);
      // Every action must be a legal transition from this status.
      const allowed = allowedTransitions(s);
      for (const a of actions) expect(allowed).toContain(a.to);
    }
  });

  it('starts with Start Review and can Reject from Submitted', () => {
    const labels = nextActions('Submitted').map((a) => `${a.kind}:${a.label}`);
    expect(labels).toContain('primary:Start Review');
    expect(labels).toContain('danger:Reject');
  });

  it('does not allow Reject once work has started (In Progress)', () => {
    const actions = nextActions('In Progress');
    expect(actions.some((a) => a.to === 'Rejected')).toBe(false);
    expect(actions.some((a) => a.label === 'Mark Resolved')).toBe(true);
  });

  it('only offers Reopen from terminal states', () => {
    for (const s of ['Resolved', 'Rejected'] as const) {
      const actions = nextActions(s);
      expect(actions).toHaveLength(1);
      expect(actions[0].label).toBe('Reopen');
      expect(actions[0].to).toBe('Under Review');
    }
  });

  it('maps tones: Resolved→success, Rejected→danger, Accepted→accent, Submitted→warning', () => {
    expect(statusToneKey('Resolved')).toBe('success');
    expect(statusToneKey('Rejected')).toBe('danger');
    expect(statusToneKey('Needs More Information')).toBe('danger');
    expect(statusToneKey('Accepted')).toBe('accent');
    expect(statusToneKey('In Progress')).toBe('accent');
    expect(statusToneKey('Submitted')).toBe('warning');
    expect(statusToneKey('Under Review')).toBe('warning');
  });

  it('returns no transitions for unknown statuses', () => {
    expect(allowedTransitions('Bogus')).toEqual([]);
    expect(nextActions('Bogus')).toEqual([]);
  });
});
