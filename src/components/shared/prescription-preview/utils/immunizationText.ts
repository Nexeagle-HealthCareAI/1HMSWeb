import { format, parseISO, isValid } from 'date-fns';
import type { PrescriptionImmunization } from '../services/generatePrescriptionDetailsService';

const STATUS: Record<string, string> = {
  given: 'Given', advised: 'Advised', due: 'Due', missed: 'Missed', contraindicated: 'Contraindicated',
};

const day = (v?: string) => {
  if (!v || !v.trim()) return '';
  const d = parseISO(v);
  return isValid(d) ? format(d, 'd MMM yyyy') : v.trim();
};

/** One printed line per vaccine: "Influenza · Dose 1 · Given 30 Dec 2026 · Next due 30 Dec 2027". */
export function immunizationPrintLines(items: PrescriptionImmunization[] | undefined): string[] {
  return (items || [])
    .filter(i => (i?.name || '').trim())
    .map(i => {
      const status = STATUS[(i.status || '').toLowerCase()] || (i.status || '').trim();
      const statusPart = [status, day(i.date)].filter(Boolean).join(' ');
      return [
        i.name.trim(),
        i.doseNumber ? `Dose ${i.doseNumber}` : '',
        statusPart,
        day(i.nextDueDate) ? `Next due ${day(i.nextDueDate)}` : '',
        (i.remarks || '').trim(),
      ].filter(Boolean).join(' · ');
    });
}
