import { useQuery } from '@tanstack/react-query';
import { authApi, type SignupDepartment } from '@/features/auth/services/authApi';

/** A speciality the doctor chose: a standard one has an id, a typed one (the doctor's own) has none. */
export interface SpecialityChoice {
  id: string | null;
  name: string;
}

/**
 * A doctor's practice details on Step 1. Asked only for "Admin + Doctor", and saved with the account at the last step.
 * The department is either a standard one (`departmentId`) or one the person typed (`departmentName`, the clinic's own).
 */
export interface PracticeDetails {
  departmentId: string;
  departmentName: string;
  specialities: SpecialityChoice[];
  /** A typed department that is close to a listed one, which the person said to keep as it is (the typed text, lower case). */
  departmentKept: string;
  degree: string;
  /** Whole rupees, kept as typed. */
  fee: string;
}

export const MAX_SPECIALITIES = 10;
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 100;

export const emptyPractice = (): PracticeDetails => ({ departmentId: '', departmentName: '', specialities: [], departmentKept: '', degree: '', fee: '' });

export const toFeeDigits = (value: string): string => value.replace(/\D/g, '').slice(0, 5);

/** One space between words, none at the ends. */
export const cleanName = (value: string): string => value.replace(/\s+/g, ' ').trim();

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The saved practice details in today's shape. A draft saved by an earlier build (one speciality, no typed names) keeps what still fits. */
export const normalizePractice = (saved: unknown): PracticeDetails => {
  const raw = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  const text = (key: string) => (typeof raw[key] === 'string' ? (raw[key] as string) : '');
  const specialities = Array.isArray(raw.specialities)
    ? (raw.specialities as Record<string, unknown>[])
        .filter(item => item && typeof item.name === 'string')
        .map(item => ({ id: typeof item.id === 'string' ? item.id : null, name: item.name as string }))
    : [];
  return { departmentId: text('departmentId'), departmentName: text('departmentName'), specialities, departmentKept: text('departmentKept'), degree: text('degree'), fee: text('fee') };
};

export type MissingPractice = 'department' | 'speciality' | 'degree' | 'fee';

/**
 * The first practice detail still missing, or null. Without the lists (still loading, or after a reload on a later step) only what can
 * be judged from the entries is checked. At least one speciality is needed; it can be a typed one. A typed department that is close to
 * a listed one is not accepted until the person chooses the listed one, says to keep what was typed, or changes the text.
 */
export const getMissingPractice = (practice: PracticeDetails, departments?: SignupDepartment[]): MissingPractice | null => {
  const typedDepartment = cleanName(practice.departmentName);
  if (practice.departmentId) {
    if (departments && !departments.some(d => d.id === practice.departmentId)) return 'department';
  } else if (typedDepartment.length < MIN_NAME_LENGTH) {
    return 'department';
  } else if (departments && suggestName(typedDepartment, departments.map(d => d.name)) && typedDepartment.toLowerCase() !== practice.departmentKept) {
    // Close to a listed name (a spelling slip or a half-typed name): choose the listed one, say to keep the typed one, or change the text.
    return 'department';
  }
  if (practice.specialities.length === 0) return 'speciality';
  if (!practice.degree.trim()) return 'degree';
  if (!(Number(practice.fee) > 0)) return 'fee';
  return null;
};

// Number of single-letter changes (add, remove, swap) between two short words; limit + 1 once it is clearly more than that.
const editDistance = (a: string, b: string, limit: number): number => {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, current[j]);
    }
    if (rowMin > limit) return limit + 1;
    previous = current;
  }
  return previous[b.length];
};

/**
 * The listed name a typed text was probably meant to be: the start of a name ("cardio"), or a name with a spelling slip ("Cardiolgy").
 * Returns null for an exact match (that one is simply used) and for text that is not close to anything, which is a name of its own.
 */
export const suggestName = (typed: string, names: string[]): string | null => {
  const text = cleanName(typed).toLowerCase();
  if (text.length < 3 || names.some(name => name.toLowerCase() === text)) return null;
  const limit = text.length >= 8 ? 2 : text.length >= 4 ? 1 : 0;
  let best: { name: string; distance: number } | null = null;
  for (const name of names) {
    const lower = name.toLowerCase();
    const distance = lower.startsWith(text) ? 0 : editDistance(text, lower, limit);
    if (distance <= limit && (!best || distance < best.distance)) best = { name, distance };
  }
  return best?.name ?? null;
};

/** What the person typed, turned into a standard choice when it is the same name as one in the list. */
export const matchDepartment = (typed: string, departments: SignupDepartment[] | undefined) =>
  departments?.find(d => sameName(d.name, cleanName(typed)));

export const matchSpeciality = (typed: string, department: SignupDepartment | undefined) =>
  department?.specialities.find(s => sameName(s.name, cleanName(typed)));

/** The fields of the last sign-up call that come from these details. */
export const toPracticePayload = (practice: PracticeDetails) => {
  const typed = practice.specialities.filter(s => !s.id).map(s => s.name);
  const ids = practice.specialities.filter(s => s.id).map(s => s.id as string);
  return {
    departmentId: practice.departmentId || undefined,
    departmentName: practice.departmentId ? undefined : cleanName(practice.departmentName) || undefined,
    specializationIds: ids.length ? ids : undefined,
    customSpecialities: typed.length ? typed : undefined,
    degree: practice.degree.trim() || undefined,
    consultationFee: Number(practice.fee) > 0 ? Number(practice.fee) : undefined,
  };
};

/** The shared department and speciality lists, readable before there is an account. */
export const usePracticeOptions = (enabled: boolean) => {
  const query = useQuery({
    queryKey: ['signupPracticeOptions'],
    queryFn: () => authApi.signupPracticeOptions(),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
    // Without a connection, show the error with a retry instead of waiting silently.
    networkMode: 'always',
  });
  return {
    departments: query.data?.departments,
    failed: query.isError && !query.isFetching,
    reload: () => { void query.refetch(); },
  };
};
