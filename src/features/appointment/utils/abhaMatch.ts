import { abhaPrefill, type AbhaProfileLike } from '@/features/abdm/utils/abhaPrefill';

// Short and full forms of the same word, so "Md Arif" matches "Mohammad Arif" (same list idea as the API's PatientDetailChangeRules).
const FORMS: Record<string, string> = {
  md: 'muhammad', mohd: 'muhammad', mohammed: 'muhammad', mohammad: 'muhammad', muhammad: 'muhammad', mohamad: 'muhammad', mohamed: 'muhammad', muhammed: 'muhammad',
  kr: 'kumar', kumar: 'kumar', sri: 'shri', shri: 'shri', shree: 'shri',
};

const words = (name: string) =>
  name.toLowerCase().replace(/[.,\-_/']/g, ' ').split(/\s+/).filter(Boolean).map(w => FORMS[w] ?? w);

/**
 * Does a verified ABHA profile look like the patient already on the visit? Used on Edit, where an ABHA may be attached
 * to this patient but must never be another person's. A different gender, or no word of the name in common, means a different person.
 */
export const abhaLooksLikePatient = (
  profile: AbhaProfileLike,
  patient: { name: string; gender: string },
): boolean => {
  const fill = abhaPrefill(profile);
  if (fill.gender && patient.gender && fill.gender.toLowerCase() !== patient.gender.toLowerCase()) return false;
  if (fill.name && patient.name) {
    const a = words(fill.name);
    const b = words(patient.name);
    const shared = a.some(w => b.some(x => x === w || (x.length === 1 && w.startsWith(x)) || (w.length === 1 && x.startsWith(w))));
    if (!shared) return false;
  }
  return true;
};
