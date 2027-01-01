// ─── My HR (everyone) and Who can do what (Admin doctor) ─────────────────────
// Everyone at the hospital uses My HR for their own leave and attendance. The Admin doctor is head of
// HR: they choose the HR managers and switch on what each may do.

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { apiClient } from '@/services/axiosClient';
import type { HrLeaveRequest, LeaveType } from './types';

export type HrSwitchKey =
  | 'hr.manage_leaves'
  | 'hr.manage_attendance'
  | 'hr.manage_employees'
  | 'hr.manage_roster'
  | 'hr.manage_payroll'
  | 'hr.view_salaries';

/** The six switches, in the order the access screen shows them. */
export const HR_SWITCHES: { key: HrSwitchKey; label: string; hint: string }[] = [
  { key: 'hr.manage_leaves', label: 'Approve leave', hint: 'Decide staff leave requests' },
  { key: 'hr.manage_attendance', label: 'Attendance and readers', hint: 'Fix attendance, link reader IDs, add readers' },
  { key: 'hr.manage_employees', label: 'Add and edit staff', hint: 'Staff records, documents and credentials' },
  { key: 'hr.manage_roster', label: 'Plan duties', hint: 'Shifts and the duty roster' },
  { key: 'hr.manage_payroll', label: 'Prepare payroll', hint: 'Run payroll, payslips and bank file' },
  { key: 'hr.view_salaries', label: 'See salaries', hint: 'Salary figures on staff records' },
];

export interface MyLeaveBalance { leaveType: LeaveType; left: number; used: number; pending: number }

export type MyDayStatus =
  | 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'ON_LEAVE' | 'MISSED_PUNCH' | 'NO_PUNCH' | 'WEEKLY_OFF' | 'HOLIDAY' | 'NONE' | string;

export interface MyAttendanceDay {
  date: string;
  status: MyDayStatus;
  punchIn?: string | null;
  punchOut?: string | null;
  hours?: number | null;
  note?: string | null;
  /** Every time the reader saw the person that date. */
  punches?: string[];
  shiftStart?: string | null;
  shiftEnd?: string | null;
  correctedByHr?: boolean;
  leaveWaiting?: boolean;
}

export interface MyDuty { date: string; shiftName: string; start: string; end: string; isOnCall: boolean }

export interface MyHr {
  success: boolean;
  message?: string;
  linked: boolean;
  hrEmployeeId?: string;
  name?: string;
  employeeCode?: string;
  designation?: string;
  departmentName?: string;
  dateOfJoining?: string;
  isHead: boolean;
  isManager: boolean;
  approverText: string;
  year: number;
  month: number;
  balances: MyLeaveBalance[];
  requests: HrLeaveRequest[];
  days: MyAttendanceDay[];
  duties: MyDuty[];
  loginMobile?: string | null;
  hasLogin?: boolean;
  hasReaderId?: boolean;
  firstPunch?: string | null;
}

export interface HrAccessPerson {
  userId: string;
  name: string;
  mobile?: string;
  roles: string[];
  isHead: boolean;
  isManager: boolean;
  keys: HrSwitchKey[];
  keysFromRoles: HrSwitchKey[];
  staffDesignation?: string | null;
}

export interface HrAccess {
  success: boolean;
  forbidden?: boolean;
  message?: string;
  canEdit: boolean;
  switchKeys: HrSwitchKey[];
  people: HrAccessPerson[];
}

/** The server's own words when it refuses, instead of axios's "Request failed with status code 400". */
async function serverMessage<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isAxiosError(err)) {
      const msg = (err.response?.data as { message?: string } | undefined)?.message;
      if (msg) throw new Error(msg);
    }
    throw err;
  }
}

export const MY_HR_KEY = (hospitalId: string, year: number, month: number) => ['hr', 'me', hospitalId, year, month] as const;

export function useMyHr(hospitalId: string, year: number, month: number) {
  return useQuery<MyHr>({
    queryKey: MY_HR_KEY(hospitalId, year, month),
    queryFn: () => apiClient.get<MyHr>(`/api/v1/hr/me?hospitalId=${encodeURIComponent(hospitalId)}&year=${year}&month=${month}`),
    enabled: !!hospitalId,
    // The app keeps query results across reloads; always ask the server again when the page opens.
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/** One staff member's leave and attendance, for HR. Under ['hr', 'attendance'] so every fix refreshes it. */
export function useStaffHr(hospitalId: string, employeeId: string, year: number, month: number) {
  return useQuery<MyHr>({
    queryKey: ['hr', 'attendance', 'person', hospitalId, employeeId, year, month],
    queryFn: () => apiClient.get<MyHr>(`/api/v1/hr/employees/${encodeURIComponent(employeeId)}/leave-and-attendance?hospitalId=${encodeURIComponent(hospitalId)}&year=${year}&month=${month}`),
    enabled: !!hospitalId && !!employeeId,
    staleTime: 0,
  });
}

export interface ApplyMyLeave {
  hospitalId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  reason: string;
}

export interface ApplyMyLeaveResult {
  success: boolean;
  message?: string;
  totalDays: number;
  balanceAfter?: number | null;
  status?: 'PENDING' | 'APPROVED';
  approverText?: string;
}

export function useApplyMyLeave() {
  const qc = useQueryClient();
  return useMutation<ApplyMyLeaveResult, Error, ApplyMyLeave>({
    mutationFn: body => serverMessage(() => apiClient.post<ApplyMyLeaveResult>('/api/v1/hr/me/leave-requests', body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'me'] });
      qc.invalidateQueries({ queryKey: ['hr', 'leave-requests'] });
    },
  });
}

export function useCancelMyLeave() {
  const qc = useQueryClient();
  return useMutation<{ success: boolean; message?: string }, Error, string>({
    mutationFn: leaveId => serverMessage(() => apiClient.post(`/api/v1/hr/me/leave-requests/${encodeURIComponent(leaveId)}/cancel`, {})),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'me'] });
      qc.invalidateQueries({ queryKey: ['hr', 'leave-requests'] });
    },
  });
}

export interface StaffLoginResult { employeeId: string; name: string; mobile?: string | null; done: boolean; problem?: string | null }

/** Gives staff a login that opens only their own leave and attendance. */
export function useGiveStaffLogins(hospitalId: string) {
  const qc = useQueryClient();
  return useMutation<{ success: boolean; message?: string; results: StaffLoginResult[] }, Error, string[]>({
    mutationFn: employeeIds => serverMessage(() => apiClient.post('/api/v1/hr/staff-logins', { hospitalId, employeeIds })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'employees'] });
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      qc.invalidateQueries({ queryKey: ['hr', 'access', hospitalId] });
    },
  });
}

export function useHrAccess(hospitalId: string, enabled = true) {
  return useQuery<HrAccess>({
    queryKey: ['hr', 'access', hospitalId],
    queryFn: () => apiClient.get<HrAccess>(`/api/v1/hr/access?hospitalId=${encodeURIComponent(hospitalId)}`),
    enabled: !!hospitalId && enabled,
    retry: false,
    // Who holds which switch must never be shown from an old saved copy.
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useSetHrAccess(hospitalId: string) {
  const qc = useQueryClient();
  return useMutation<HrAccess, Error, { userId: string; keys: HrSwitchKey[] }>({
    mutationFn: ({ userId, keys }) =>
      serverMessage(() => apiClient.put<HrAccess>(`/api/v1/hr/access/${encodeURIComponent(userId)}?hospitalId=${encodeURIComponent(hospitalId)}`, { keys })),
    onSuccess: data => {
      qc.setQueryData(['hr', 'access', hospitalId], data);
    },
  });
}
