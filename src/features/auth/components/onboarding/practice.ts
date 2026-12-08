import { useQuery } from '@tanstack/react-query';
import { authApi, type SignupDepartment } from '@/features/auth/services/authApi';

/** A doctor's practice details on Step 1. Asked only for "Admin + Doctor", and saved with the account at the last step. */
export interface PracticeDetails {
  departmentId: string;
  specialityId: string;
  degree: string;
  /** Whole rupees, kept as typed. */
  fee: string;
}

export const emptyPractice = (): PracticeDetails => ({ departmentId: '', specialityId: '', degree: '', fee: '' });

export const toFeeDigits = (value: string): string => value.replace(/\D/g, '').slice(0, 5);

export type MissingPractice = 'department' | 'speciality' | 'degree' | 'fee';

/**
 * The first practice detail still missing, or null. Without the lists (still loading, or after a reload on a later step) only what can be
 * judged from the entries is checked. A department with no speciality listed does not ask for one.
 */
export const getMissingPractice = (practice: PracticeDetails, departments?: SignupDepartment[]): MissingPractice | null => {
  const department = departments?.find(d => d.id === practice.departmentId);
  if (!practice.departmentId || (departments && !department)) return 'department';
  if (department && department.specialities.length > 0 && !department.specialities.some(s => s.id === practice.specialityId)) return 'speciality';
  if (!practice.degree.trim()) return 'degree';
  if (!(Number(practice.fee) > 0)) return 'fee';
  return null;
};

/** The fields of the last sign-up call that come from these details. */
export const toPracticePayload = (practice: PracticeDetails) => ({
  departmentId: practice.departmentId || undefined,
  specializationId: practice.specialityId || undefined,
  degree: practice.degree.trim() || undefined,
  consultationFee: Number(practice.fee) > 0 ? Number(practice.fee) : undefined,
});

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
