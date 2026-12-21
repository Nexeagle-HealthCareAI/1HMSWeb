import type { AdmissionReferralItem } from '@/features/ipd-redesign/services/admissionReferralApi';

// "Admission advised" one-liner shown in the pad banner and printed on the prescription (D56).
// Reads the same fields the Advise admission form saves. Duplicates are dropped (a picked OT plan often equals the procedure).
type Advice = Pick<AdmissionReferralItem, 'procedureName' | 'otPlanName' | 'packageTypeName' | 'probableAdmissionDate' | 'caseType'>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function dayLabel(iso?: string | null): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`;
}

export function admissionSummary(a: Advice): string {
  const day = dayLabel(a.probableAdmissionDate);
  const when = day
    ? `${a.caseType === 'EMERGENCY' ? 'emergency, ' : 'planned '}${day}`
    : a.caseType === 'EMERGENCY' ? 'Emergency' : a.caseType === 'URGENT' ? 'Urgent' : 'Planned';
  return [a.procedureName, a.otPlanName, a.packageTypeName, when]
    .filter((x, i, arr): x is string => !!x && arr.indexOf(x) === i)
    .join(', ');
}
