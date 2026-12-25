import { addDays, format, startOfDay } from 'date-fns';
import type { PatientAppointment } from '../DocBoard';
import type { UpcomingRow } from './upcomingTypes';

// Browser-only fake data for the Upcoming tab (USE_DOCBOARD_MOCK). Nothing is sent to the server.
// All rows are Scheduled (a future visit has no other status) except one cancelled row, which the list hides.
// Fixed list so every state can be seen: tomorrow has 3 visits (one cancelled, which the list hides),
// day +2 and +3 are empty, and the later ones spread across the next 30 days.
const PEOPLE: Array<{ name: string; age?: number; sex: string; offset: number; status: PatientAppointment['finalStatusCode']; type: string | null; admission?: boolean; lab?: boolean }> = [
  { name: 'Sample Patient L', age: 41, sex: 'Female', offset: 1, status: 'SCHEDULED', type: null },
  { name: 'Sample Patient M', age: 63, sex: 'Male', offset: 1, status: 'SCHEDULED', type: 'Follow-up', admission: true },
  { name: 'Sample Patient N', age: 24, sex: 'Female', offset: 1, status: 'SCHEDULED', type: 'Follow-up', lab: true },
  { name: 'Sample Patient X', age: 30, sex: 'Male', offset: 1, status: 'CANCELLED', type: null },
  { name: 'Sample Patient P', sex: 'Male', offset: 4, status: 'SCHEDULED', type: null },
  { name: 'Sample Patient Q', age: 7, sex: 'Female', offset: 6, status: 'SCHEDULED', type: null },
  { name: 'Sample Patient R', age: 55, sex: 'Male', offset: 9, status: 'SCHEDULED', type: 'Follow-up', admission: true, lab: true },
  { name: 'Sample Patient S', age: 38, sex: 'Female', offset: 15, status: 'SCHEDULED', type: null },
  { name: 'Sample Patient T', age: 72, sex: 'Female', offset: 22, status: 'SCHEDULED', type: 'Follow-up' },
  { name: 'Sample Patient U', age: 47, sex: 'Male', offset: 29, status: 'SCHEDULED', type: null },
  { name: 'Sample Patient V', age: 19, sex: 'Male', offset: 45, status: 'SCHEDULED', type: null },
];

/** Mock rows for yyyy-MM-dd from..to (inclusive). Never today or earlier. */
export function mockUpcomingForRange(fromIso: string, toIso: string): UpcomingRow[] {
  const today = startOfDay(new Date());
  return PEOPLE.map((p, i): UpcomingRow => {
    const d = addDays(today, p.offset);
    const iso = format(d, 'yyyy-MM-dd');
    const startAt = `${iso}T10:00:00`;
    return {
      iso,
      isMock: true,
      mockAdmissionAdvised: p.admission,
      mockLabReady: p.lab,
      apt: {
        appointmentId: `mock-upc-${i}`,
        patientId: `PTID${String(12 + i).padStart(8, '0')}`,
        patientFullName: p.name,
        doctorName: '',
        startAt,
        endAt: startAt,
        finalStatusCode: p.status,
        appointmentType: p.type,
        phone: `98765${String(10000 + i)}`,
        ageYears: p.age,
        sex: p.sex,
      },
    };
  }).filter((r) => r.iso >= fromIso && r.iso <= toIso);
}
