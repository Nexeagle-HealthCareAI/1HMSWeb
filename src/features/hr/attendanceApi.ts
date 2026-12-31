import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { apiClient } from '@/services/axiosClient';

export type DayState =
  | 'IN' | 'LEFT' | 'NO_PUNCH_OUT' | 'PRESENT' | 'NO_PUNCH' | 'NOT_IN' | 'STARTS_LATER' | 'ON_CALL' | 'LEAVE' | 'OFF' | 'HOLIDAY' | 'ABSENT';

export interface AttendanceDayRow {
  employeeId: string;
  name: string;
  employeeCode: string;
  designation: string;
  departmentName?: string | null;
  shiftName?: string | null;
  shiftStart?: string | null; // "HH:mm:ss"
  shiftEnd?: string | null;
  punchIn?: string | null; // hospital wall-clock, no time zone
  punchOut?: string | null;
  minutesWorked?: number | null;
  state: DayState;
  minutesLate?: number | null;
  minutesEarly?: number | null;
  leaveType?: string | null;
  hasReaderId: boolean;
  correctedByHr: boolean;
}

export interface AttendanceDay { date: string; now: string; rows: AttendanceDayRow[] }

export interface AttendanceToFixItem {
  employeeId: string;
  name: string;
  employeeCode: string;
  designation: string;
  date: string;
  kind: 'NO_PUNCH_OUT' | 'NO_PUNCH';
  punchIn?: string | null;
  status?: string | null;
  shiftStart?: string | null;
  shiftEnd?: string | null;
  leaveWaiting: boolean;
}

export interface AttendanceToFix { year: number; month: number; items: AttendanceToFixItem[]; staffWithoutAttendance: number }

export type DayCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
export const DAY_NAMES: Record<DayCode, string> = {
  MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday',
};
export interface StaffWeeklyOff { employeeId: string; name: string; employeeCode: string; designation: string; day?: DayCode | null }
export interface WeeklyOffs { hospitalDays: DayCode[]; staff: StaffWeeklyOff[] }

// Under ['hr', 'attendance'] so every correction, link or leave decision refreshes these too.
const keys = {
  day: (hospitalId: string, date: string) => ['hr', 'attendance', 'day', hospitalId, date] as const,
  toFix: (hospitalId: string, year: number, month: number) => ['hr', 'attendance', 'to-fix', hospitalId, year, month] as const,
  weeklyOffs: (hospitalId: string) => ['hr', 'weekly-offs', hospitalId] as const,
};

export function useAttendanceDay(hospitalId: string, date: string, live: boolean) {
  return useQuery<AttendanceDay>({
    queryKey: keys.day(hospitalId, date),
    queryFn: () => apiClient.get(`/api/v1/hr/attendance/day?hospitalId=${hospitalId}&date=${date}`),
    enabled: !!hospitalId,
    staleTime: 0,
    refetchInterval: live ? 60_000 : false,
  });
}

export function useAttendanceToFix(hospitalId: string, year: number, month: number) {
  return useQuery<AttendanceToFix>({
    queryKey: keys.toFix(hospitalId, year, month),
    queryFn: () => apiClient.get(`/api/v1/hr/attendance/to-fix?hospitalId=${hospitalId}&year=${year}&month=${month}`),
    enabled: !!hospitalId,
    staleTime: 0,
  });
}

export function useWeeklyOffs(hospitalId: string) {
  return useQuery<WeeklyOffs>({
    queryKey: keys.weeklyOffs(hospitalId),
    queryFn: () => apiClient.get(`/api/v1/hr/weekly-offs?hospitalId=${hospitalId}`),
    enabled: !!hospitalId,
    staleTime: 0,
  });
}

export function useSetWeeklyOff(hospitalId: string) {
  const qc = useQueryClient();
  return useMutation<{ success: boolean; message?: string }, Error, { employeeId: string; day: DayCode | null }>({
    mutationFn: async ({ employeeId, day }) => {
      try {
        return await apiClient.put(`/api/v1/hr/employees/${employeeId}/weekly-off`, { hospitalId, day });
      } catch (err) {
        const message = isAxiosError(err) ? (err.response?.data as { message?: string } | undefined)?.message : undefined;
        throw message ? new Error(message) : err;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.weeklyOffs(hospitalId) });
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
  });
}
