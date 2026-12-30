import { describe, it, expect } from 'vitest';
import type { TimelineEventData } from '../../services/timelineApi';
import { pastVisitList, visitRows, repeatFields, medicineNameKey, sameMedicine, splitRepeat } from './pastVisits';

const ev = (over: Partial<TimelineEventData>): TimelineEventData => ({
  apptID: 'a', appDate: '2026-08-03T10:00:00Z', status: 'Completed', doctorId: 'doc-1', doctorName: 'Dr. A',
  statusJsonHistory: [], vitalsJson: {} as TimelineEventData['vitalsJson'], chiefComplaint: '', history: '', comorbidity: '',
  examination: '', diagnosis: '', orders: { investigations: [], procedures: [] }, medications: [], nonPharmacologicalAdvice: [],
  privateNotes: '', certificates: {} as TimelineEventData['certificates'], followUp: { followUpOn: '', reason: '', patientInstructions: '' } as TimelineEventData['followUp'],
  immunizations: [], attachments: [], ...over,
});

const now = new Date('2026-12-30T10:00:00Z');

describe('pastVisitList', () => {
  it('drops this visit, future, cancelled and empty visits, newest first', () => {
    const list = pastVisitList([
      ev({ apptID: 'old', appDate: '2026-03-19T09:00:00Z', diagnosis: 'Back pain' }),
      ev({ apptID: 'cur', appDate: '2026-12-30T09:00:00Z', diagnosis: 'Fever' }),
      ev({ apptID: 'future', appDate: '2027-01-10T09:00:00Z', diagnosis: 'X' }),
      ev({ apptID: 'cancel', status: 'Cancelled', diagnosis: 'Y' }),
      ev({ apptID: 'empty' }),
      ev({ apptID: 'aug', appDate: '2026-08-03T09:00:00Z', chiefComplaint: 'Cough' }),
    ], 'cur', now);
    expect(list.map(e => e.apptID)).toEqual(['aug', 'old']);
  });
});

describe('visitRows', () => {
  const labels = { diagnosis: 'Diagnosis', medications: 'Medicines', privateNotes: 'Your private note' };
  const e = ev({
    doctorId: 'doc-1', diagnosis: 'Viral fever', privateNotes: 'Recovered in 4 days',
    medications: [{ drugName: 'Paracetamol 650mg', dose: '1 tab', route: '', frequency: '1-1-1', duration: '3 days', instructions: 'After food', saltName: '' }],
  });
  it('lists sections in print order with medicine lines', () => {
    const rows = visitRows(e, 'doc-2', labels);
    expect(rows.map(r => r.key)).toEqual(['diagnosis', 'medications']);
    expect(rows[1].value).toBe('Paracetamol 650mg · 1 tab · 1-1-1 · 3 days · After food');
  });
  it('shows the private note only on the doctor own visit', () => {
    expect(visitRows(e, 'doc-1', labels).some(r => r.key === 'privateNotes')).toBe(true);
    expect(visitRows(e, 'doc-2', labels).some(r => r.key === 'privateNotes')).toBe(false);
  });
  it('gives Repeat Rx the medicines', () => {
    expect(repeatFields(e).medications).toEqual([{ name: 'Paracetamol 650mg', dose: '1 tab', frequency: '1-1-1', duration: '3 days', instructions: 'After food' }]);
  });
});

describe('Repeat Rx matching', () => {
  const past = (name: string, saltName = '') => ({ name, dose: '1 tab', route: '', frequency: '1-0-0', duration: '5 days', instructions: '', saltName });
  it('strips strength and form from the name', () => {
    expect(medicineNameKey('Paracetamol 650 mg Tab')).toBe('paracetamol');
    expect(medicineNameKey('Amoxicillin 250mg/5ml Syrup')).toBe('amoxicillin');
  });
  it('matches by salt across brands, and by name without strength', () => {
    expect(sameMedicine({ name: 'Dolo 650', saltName: 'Paracetamol' }, { name: 'Crocin', saltName: 'paracetamol' })).toBe(true);
    expect(sameMedicine({ name: 'Paracetamol 650mg' }, { name: 'Paracetamol 500 mg' })).toBe(true);
    expect(sameMedicine({ name: 'Dolo 650', saltName: 'Paracetamol' }, { name: 'Paracetamol 650 mg' })).toBe(true);
    expect(sameMedicine({ name: 'Amlodipine 5 mg' }, { name: 'Paracetamol 650 mg' })).toBe(false);
  });
  it('adds all when today is empty, and splits when a medicine is already there', () => {
    const p = [past('Amlodipine 5 mg'), past('Paracetamol 650 mg')];
    expect(splitRepeat([], p).toAdd).toHaveLength(2);
    const r = splitRepeat([{ id: 'm1', name: 'Paracetamol 650mg', saltName: '' }, { id: 'm2', name: '', saltName: '' }], p);
    expect(r.toAdd.map(m => m.name)).toEqual(['Amlodipine 5 mg']);
    expect(r.matched).toEqual([{ todayId: 'm1', past: p[1] }]);
  });
});
