import type { HrAccessPerson } from './selfServiceApi';
import type { HrEmployee } from './types';

const last10 = (v?: string | null) => {
  const digits = (v ?? '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
};

/** Ten digits starting 6 to 9, with or without +91 or 0 in front. Anything else is a typing mistake. */
export function indianMobile(v?: string | null) {
  let d = (v ?? '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : '';
}

/** What HR passes on to staff who were given a login. */
export const signInSteps = (site: string) =>
  `You can now apply for leave and see your attendance in 1HMS.\n1. Open ${site}/login\n2. Press Forgot password and enter your mobile number\n3. Enter the code sent to your WhatsApp\n4. Choose a password, then sign in with your mobile number`;

/**
 * Logins with no staff record. A record with the same mobile counts as theirs: the server links the two
 * the first time the person opens their page.
 */
export function loginsWithoutRecord(people: HrAccessPerson[], employees: Pick<HrEmployee, 'contactNumber'>[]) {
  const mobiles = new Set(employees.map(e => last10(e.contactNumber)).filter(Boolean));
  return people.filter(p => !p.staffDesignation && !mobiles.has(last10(p.mobile)));
}

/** "Dr Anwar Kabir" to first name "Dr Anwar", last name "Kabir". */
export function splitName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length < 2 ? { firstName: parts[0] ?? '', lastName: '' } : { firstName: parts.slice(0, -1).join(' '), lastName: parts[parts.length - 1] };
}
