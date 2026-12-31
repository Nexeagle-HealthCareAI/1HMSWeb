import { useMutation } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { apiClient } from '@/services/axiosClient';
import { clock, longDay } from './attendanceWords';

export interface PayrollCheckDay { employeeId: string; name: string; date: string; punchIn?: string | null }
export interface PayrollCheckStaff { employeeId: string; name: string; dates: string[]; leaveWaiting: boolean; firstPunch?: string | null }

/** What is still unsettled in the attendance behind a payroll run. */
export interface PayrollCheck {
  year: number;
  month: number;
  monthOver: boolean;
  outOfDate: boolean;
  noPunchOut: PayrollCheckDay[];
  unpaid: PayrollCheckStaff[];
  notRecorded: PayrollCheckStaff[];
}

/** Asked afresh each time someone is about to approve, so it is never an old answer. */
export function usePayrollCheck() {
  return useMutation<PayrollCheck, Error, string>({
    mutationFn: runId => apiClient.get(`/api/v1/hr/payroll/${runId}/check`),
  });
}

export const needsWarning = (c: PayrollCheck) =>
  c.outOfDate || !c.monthOver || c.noPunchOut.length + c.unpaid.length + c.notRecorded.length > 0;

const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);

export const countDays = (staff: PayrollCheckStaff[]) => staff.reduce((n, s) => n + s.dates.length, 0);

/** Each person's line in the warning. */
export const lines = {
  noPunchOut: (d: PayrollCheckDay) => `${longDay(d.date)}, in ${clock(d.punchIn)}`,
  unpaid: (s: PayrollCheckStaff) =>
    `${s.dates.length <= 2 ? s.dates.map(longDay).join(', ') : days(s.dates.length)}${s.leaveWaiting ? ', leave not decided' : ''}`,
  notRecorded: (s: PayrollCheckStaff, c: Pick<PayrollCheck, 'year' | 'month'>) => {
    const inMonth = s.firstPunch?.slice(0, 7) === `${c.year}-${String(c.month).padStart(2, '0')}`;
    return `${inMonth ? `Nothing before ${format(parseISO(s.firstPunch!.slice(0, 10)), 'd MMM')}` : 'Nothing all month'}, ${days(s.dates.length)} unpaid`;
  },
};
