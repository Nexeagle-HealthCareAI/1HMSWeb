import { describe, it, expect } from 'vitest';
import en from './locales/en.json';
import hi from './locales/hi.json';

// The title and tile labels of the Edit window (and the booking pop-up, which shares four of them) were missing from both
// language files, so they stayed English when the screen was in Hindi.
const get = (o: any, path: string) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);

describe('Hindi texts for the Edit window title and the Doctor and date tile', () => {
  it.each([
    'patientForm.editTitle',
    'bookingPopup.doctorAndDate',
    'bookingPopup.today',
    'bookingPopup.pickDate',
    'bookingPopup.pickDateAria',
  ])('%s has an English and a Hindi text, and they differ', (key) => {
    const e = get(en, key); const h = get(hi, key);
    expect(typeof e).toBe('string'); expect(e.trim()).not.toBe('');
    expect(typeof h).toBe('string'); expect(h.trim()).not.toBe('');
    expect(h).not.toBe(e);
  });
});
