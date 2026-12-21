import { describe, it, expect } from 'vitest';
import { pickNextWaiting, consultUrl } from './nextPatient';

const apt = (id: string, status: string, token?: number, startAt = '2026-12-21T10:00:00') =>
  ({ appointmentId: id, finalStatusCode: status, startAt, tokenDetails: token ? { tokenNumber: token } : undefined });

describe('pickNextWaiting', () => {
  it('returns the lowest token among READY visits, not the current one', () => {
    const items = [apt('a', 'READY', 3), apt('b', 'READY', 2), apt('c', 'COMPLETED', 1), apt('d', 'UNDER_CONSULT', 4)];
    expect(pickNextWaiting(items, 'b')?.appointmentId).toBe('a');
    expect(pickNextWaiting(items)?.appointmentId).toBe('b');
  });
  it('returns null when nobody is waiting', () => {
    expect(pickNextWaiting([apt('a', 'COMPLETED'), apt('b', 'VITALS_REQUIRED')], 'x')).toBeNull();
  });
});

describe('consultUrl', () => {
  it('matches the board link', () => {
    expect(consultUrl({ patientId: 'P 1', appointmentId: 'A1', startAt: '2026-12-21T10:00:00' }))
      .toBe('/patient/new?patientId=P%201&appointmentId=A1&appointmentDate=2026-12-21T10%3A00%3A00');
  });
});
