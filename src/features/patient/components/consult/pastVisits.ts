import type { TimelineEventData } from '../../services/timelineApi';
import type { VoiceRxFields } from '../../services/voiceRxApi';

/** One label and its text, in the order the prescription prints. */
export interface VisitRow {
  key: string;
  label: string;
  value: string;
}

const clean = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const joinList = (items: Array<string | undefined | null>, sep = ', ') => items.map(i => clean(i)).filter(Boolean).join(sep);

/**
 * Past visits for the consult page (consult pad redesign, step 4): newest first, without this
 * visit, future visits, cancelled visits, or visits with nothing written.
 */
export function pastVisitList(events: TimelineEventData[], currentAppointmentId: string | undefined, now: Date = new Date()): TimelineEventData[] {
  return (events || [])
    .filter(e => e && e.apptID !== currentAppointmentId)
    .filter(e => !/cancel/i.test(e.status || ''))
    .filter(e => {
      const d = new Date(e.appDate);
      return Number.isNaN(d.getTime()) || d.getTime() <= now.getTime();
    })
    .filter(e => clean(e.diagnosis) || clean(e.chiefComplaint) || (e.medications || []).some(m => clean(m.drugName)))
    .sort((a, b) => new Date(b.appDate).getTime() - new Date(a.appDate).getTime());
}

export function medicineLine(m: TimelineEventData['medications'][number]): string {
  return joinList([m.drugName, m.dose, m.frequency, m.duration, m.instructions], ' · ');
}

/**
 * What a past visit shows, in print order. The private note appears only on the logged-in
 * doctor's own visits (the API still sends every note until its fix ships).
 */
export function visitRows(e: TimelineEventData, currentDoctorId: string | undefined, labels: Record<string, string>): VisitRow[] {
  const own = Boolean(currentDoctorId && e.doctorId && e.doctorId === currentDoctorId);
  const fu = e.followUp;
  const followUp = fu ? joinList([fu.followUpOn ? fu.followUpOn.split('T')[0] : '', typeof fu.reason === 'string' ? fu.reason : ''], ' · ') : '';
  const rows: Array<[string, string]> = [
    ['chiefComplaint', clean(e.chiefComplaint)],
    ['history', clean(e.history)],
    ['comorbidity', clean(e.comorbidity)],
    ['examination', clean(e.examination)],
    ['systemicExamination', clean(e.systemicExamination)],
    ['diagnosis', clean(e.diagnosis)],
    ['investigations', joinList(e.orders?.investigations || [])],
    ['procedures', joinList(e.orders?.procedures || [])],
    ['medications', (e.medications || []).map(medicineLine).filter(Boolean).join('\n')],
    ['nonPharmacologicalAdvice', joinList((e.nonPharmacologicalAdvice || []).map(a => a.advice))],
    ['followUp', followUp],
    ['immunizations', joinList((e.immunizations || []).map(i => joinList([i.name, i.status], ' · ')), '\n')],
    ['privateNotes', own ? clean(e.privateNotes).replace(/^"|"$/g, '') : ''],
  ];
  return rows.filter(([, v]) => v).map(([key, value]) => ({ key, label: labels[key] || key, value }));
}

/** Medicines of a past visit in the shape the pad's apply function takes (Repeat Rx). */
export function repeatFields(e: TimelineEventData): VoiceRxFields {
  return {
    medications: (e.medications || [])
      .filter(m => clean(m.drugName))
      .map(m => ({ name: m.drugName, dose: m.dose, frequency: m.frequency, duration: m.duration, instructions: m.instructions })),
  };
}

/** A medicine from a past visit, as Repeat Rx copies it. */
export interface RepeatMedicine {
  name: string;
  dose: string;
  route: string;
  frequency: string;
  duration: string;
  instructions: string;
  saltName: string;
}

export function repeatMedicines(e: TimelineEventData): RepeatMedicine[] {
  return (e.medications || [])
    .filter(m => clean(m.drugName))
    .map(m => ({
      name: clean(m.drugName), dose: clean(m.dose), route: clean(m.route), frequency: clean(m.frequency),
      duration: clean(m.duration), instructions: clean(m.instructions), saltName: clean(m.saltName),
    }));
}

const FORM_WORDS = /\b(tab|tabs|tablet|tablets|cap|caps|capsule|capsules|syp|syrup|susp|suspension|inj|injection|drops?|cream|gel|ointment|oint|er|sr|xr|cr|mr|od)\b/g;
const STRENGTH = /\d+(\.\d+)?\s*(mg|mcg|µg|g|gm|ml|iu|units?|%)?(\s*\/\s*\d+(\.\d+)?\s*(mg|mcg|g|ml)?)?/g;

/** Medicine name without strength, dosage form or punctuation: "Paracetamol 650 mg Tab" -> "paracetamol". */
export function medicineNameKey(name: string): string {
  return clean(name).toLowerCase().replace(STRENGTH, ' ').replace(FORM_WORDS, ' ').replace(/[^a-z]+/g, ' ').trim();
}

const saltKey = (salt: string) => clean(salt).toLowerCase().replace(/[^a-z]+/g, ' ').trim();

/**
 * Same medicine for Repeat Rx: same salt name when both have one, otherwise the same name once
 * strength and form are removed. A different brand with no salt name is not caught (API work, later).
 */
export function sameMedicine(a: { name: string; saltName?: string }, b: { name: string; saltName?: string }): boolean {
  const sa = saltKey(a.saltName || ''); const sb = saltKey(b.saltName || '');
  if (sa && sb && sa === sb) return true;
  const na = medicineNameKey(a.name); const nb = medicineNameKey(b.name);
  if (!na || !nb) return false;
  return na === nb || (sa !== '' && sa === nb) || (sb !== '' && sb === na);
}

/** Splits a past visit's medicines into ones to add and ones already on today's page (by today's medicine id). */
export function splitRepeat<T extends { id: string; name: string; saltName?: string }>(
  today: T[],
  past: RepeatMedicine[],
): { toAdd: RepeatMedicine[]; matched: Array<{ todayId: string; past: RepeatMedicine }> } {
  const toAdd: RepeatMedicine[] = [];
  const matched: Array<{ todayId: string; past: RepeatMedicine }> = [];
  for (const p of past) {
    const hit = today.find(m => (m.name || '').trim() && sameMedicine(m, p));
    if (hit) { if (!matched.some(x => x.todayId === hit.id)) matched.push({ todayId: hit.id, past: p }); }
    else if (!toAdd.some(x => sameMedicine(x, p))) toAdd.push(p);
  }
  return { toAdd, matched };
}
