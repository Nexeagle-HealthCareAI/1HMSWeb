// The one list of hospital / clinic types, used by sign-up (Step 2) and hospital Settings.

/** `value` is what the server stores; `key` names the label under onboarding.clinic.types. */
export const CLINIC_TYPES = [
  { value: 'Clinic', key: 'clinic' },
  { value: 'Hospital', key: 'hospital' },
  { value: 'Multispeciality Hospital', key: 'multiSpeciality' },
  { value: 'Super Speciality Hospital', key: 'superSpeciality' },
  { value: 'Dental Clinic', key: 'dental' },
  { value: 'Eye Clinic', key: 'eye' },
  { value: 'Nursing Home', key: 'nursing' },
  { value: 'Other', key: 'other' },
];

// Settings used to save codes. These mean the same as a type above.
const OLD_CODES: Record<string, string> = {
  clinic: 'Clinic',
  nursingHome: 'Nursing Home',
  multispecialityHospital: 'Multispeciality Hospital',
  superSpecialityHospital: 'Super Speciality Hospital',
  other: 'Other',
};

// Saved values with no equivalent above keep their own meaning; these two were stored as codes and need a readable name.
const OLD_NAMES: Record<string, string> = { polyclinic: 'Polyclinic', generalHospital: 'General Hospital' };

/** A saved type in today's spelling. A value with no equivalent is returned unchanged. */
export const normalizeHospitalType = (saved: string | null | undefined): string => {
  const value = (saved ?? '').trim();
  return OLD_CODES[value] ?? CLINIC_TYPES.find(type => type.value.toLowerCase() === value.toLowerCase())?.value ?? value;
};

/** The choices for a dropdown. A saved type that is not in the list is added, so the box is never blank for a saved clinic. */
export const hospitalTypeOptions = (saved: string, t: (key: string) => string): { value: string; label: string }[] => {
  const options = CLINIC_TYPES.map(type => ({ value: type.value, label: t(`onboarding.clinic.types.${type.key}`) }));
  const value = normalizeHospitalType(saved);
  if (value && !options.some(option => option.value === value)) options.push({ value, label: OLD_NAMES[value] ?? value });
  return options;
};
