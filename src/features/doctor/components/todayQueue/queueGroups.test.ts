import { describe, expect, it } from 'vitest';
import type { PatientAppointment } from '../DocBoard';
import { buildQueue, compareQueue, consultMinutes, groupOf, matchesQuery, minutesSince } from './queueGroups';

let n = 0;
const apt = (status: PatientAppointment['finalStatusCode'], over: Partial<PatientAppointment> = {}): PatientAppointment => {
  n += 1;
  return {
    appointmentId: `a${n}`,
    patientFullName: `Patient ${n}`,
    patientId: `PTID${n}`,
    doctorName: 'Dr',
    tokenDetails: { tokenNumber: n },
    startAt: new Date(2026, 11, 21, 9, n).toISOString(),
    endAt: new Date(2026, 11, 21, 9, n + 10).toISOString(),
    finalStatusCode: status,
    appointmentType: 'New',
    ...over,
  };
};

describe('groupOf', () => {
  it('maps the existing status values to the doctor groups', () => {
    expect(groupOf(apt('READY'))).toBe('waiting');
    expect(groupOf(apt('UNDER_CONSULT'))).toBe('consult');
    expect(groupOf(apt('LAB_REQUIRED'))).toBe('lab');
    expect(groupOf(apt('AWAITING_RECONSULT'))).toBe('lab');
    expect(groupOf(apt('VITALS_REQUIRED'))).toBe('reception');
    expect(groupOf(apt('SCHEDULED'))).toBe('reception');
    expect(groupOf(apt('PRE_APPOINTMENT'))).toBe('reception');
    expect(groupOf(apt('COMPLETED'))).toBe('done');
  });

  it('leaves cancelled visits off the board', () => {
    expect(groupOf(apt('CANCELLED'))).toBeNull();
  });

  it('treats a visit the doctor pressed Start on as In consult (mock only)', () => {
    const a = apt('READY');
    expect(groupOf(a, new Set([a.appointmentId]))).toBe('consult');
    const done = apt('COMPLETED');
    expect(groupOf(done, new Set([done.appointmentId]))).toBe('done');
  });
});

describe('buildQueue', () => {
  it('counts every group, hides cancelled and picks the first waiting patient as Next', () => {
    const w1 = apt('READY');
    const w2 = apt('READY');
    const list = [w2, apt('UNDER_CONSULT'), w1, apt('LAB_REQUIRED'), apt('VITALS_REQUIRED'), apt('COMPLETED'), apt('CANCELLED')];
    // w1 was created first, so it has the lower token.
    const q = buildQueue(list, '');
    expect(q.counts).toEqual({ all: 6, consult: 1, waiting: 2, lab: 1, reception: 1, done: 1 });
    expect(q.cancelled).toBe(1);
    expect(q.next?.appointmentId).toBe(w1.appointmentId);
    // D26: every waiting patient is listed, the Next one included.
    expect(q.groups.waiting.map((a) => a.appointmentId)).toEqual([w1.appointmentId, w2.appointmentId]);
  });

  it('keeps the chip counts when a search narrows the rows', () => {
    const target = apt('READY', { patientFullName: 'Rohit Sharma' });
    const q = buildQueue([target, apt('READY'), apt('COMPLETED')], 'rohit');
    expect(q.counts.all).toBe(3);
    expect(q.groups.waiting).toHaveLength(1);
    expect(q.groups.done).toHaveLength(0);
  });
});

describe('matchesQuery', () => {
  it('searches name, patient ID and phone (D11)', () => {
    const a = apt('READY', { patientFullName: 'Neha Rao', patientId: 'PTID700123', phone: '9876543210' });
    expect(matchesQuery(a, 'neha')).toBe(true);
    expect(matchesQuery(a, 'ptid7001')).toBe(true);
    expect(matchesQuery(a, '98765')).toBe(true);
    expect(matchesQuery(a, 'zzz')).toBe(false);
    expect(matchesQuery(a, '  ')).toBe(true);
  });
});

describe('compareQueue', () => {
  it('orders by token, tokenless visits last, then by booked time', () => {
    const t1 = apt('READY', { tokenDetails: { tokenNumber: 2 } });
    const t0 = apt('READY', { tokenDetails: { tokenNumber: 1 } });
    const none = apt('READY', { tokenDetails: { tokenNumber: 0 } });
    expect([none, t1, t0].sort(compareQueue)).toEqual([t0, t1, none]);
  });
});

describe('minutes', () => {
  const now = new Date(2026, 11, 21, 10, 0).getTime();
  it('counts whole minutes since a time and never goes below zero', () => {
    expect(minutesSince(new Date(2026, 11, 21, 9, 45).toISOString(), now)).toBe(15);
    expect(minutesSince(new Date(2026, 11, 21, 10, 30).toISOString(), now)).toBe(0);
    expect(minutesSince(undefined, now)).toBe(0);
    expect(minutesSince('not a date', now)).toBe(0);
  });
  it('prefers the browser Start mark over the status change time', () => {
    const a = apt('UNDER_CONSULT', { lastStatusAt: new Date(2026, 11, 21, 9, 0).toISOString() });
    expect(consultMinutes(a, {}, now)).toBe(60);
    expect(consultMinutes(a, { [a.appointmentId]: new Date(2026, 11, 21, 9, 50).getTime() }, now)).toBe(10);
  });
});
