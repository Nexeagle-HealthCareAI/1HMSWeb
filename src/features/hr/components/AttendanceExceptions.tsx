import React, { useMemo, useState } from 'react';
import { format, subDays } from 'date-fns';
import { useAttendanceExceptions } from '../hrApi';
import { AttendanceOverrideDialog } from './AttendanceOverrideDialog';
import type { AttendanceExceptionDto } from '../types';
import { Box, Button, Empty, Filters, PageHead, Row, SearchBox, day } from './HrUi';

type Kind = 'ALL' | 'MISSED' | 'LATE' | 'UNSCHEDULED' | 'ABSENT';

const KIND_OF = (t: string): Exclude<Kind, 'ALL'> =>
  t.includes('MISSING') ? 'MISSED' : t === 'LATE' ? 'LATE' : t === 'ABSENT' ? 'ABSENT' : 'UNSCHEDULED';

const WHAT: Record<Exclude<Kind, 'ALL'>, { text: string; cls: string }> = {
  MISSED: { text: 'Missed punch', cls: 'text-red-700' },
  LATE: { text: 'Late', cls: 'text-amber-700' },
  ABSENT: { text: 'Absent', cls: 'text-red-700' },
  UNSCHEDULED: { text: 'Not on the duty plan', cls: 'text-gray-700' },
};

const time = (v?: string | null) => (v ? format(new Date(v), 'HH:mm') : null);

export const AttendanceExceptions: React.FC<{ hospitalId: string }> = ({ hospitalId }) => {
  // One week back from today; worked out once so the query key stays the same.
  const [{ startDate, endDate }] = useState(() => ({ startDate: subDays(new Date(), 7).toISOString(), endDate: new Date().toISOString() }));
  const { data, isLoading, isError } = useAttendanceExceptions(hospitalId, startDate, endDate);

  const [kind, setKind] = useState<Kind>('ALL');
  const [search, setSearch] = useState('');
  const [fixing, setFixing] = useState<AttendanceExceptionDto | null>(null);

  const all = data ?? [];
  const counts = useMemo(() => {
    const c: Record<Kind, number> = { ALL: all.length, MISSED: 0, LATE: 0, UNSCHEDULED: 0, ABSENT: 0 };
    all.forEach(e => { c[KIND_OF(e.exceptionType)] += 1; });
    return c;
  }, [all]);

  const q = search.trim().toLowerCase();
  const shown = all.filter(e =>
    (kind === 'ALL' || KIND_OF(e.exceptionType) === kind) &&
    (!q || e.employeeName.toLowerCase().includes(q) || e.employeeCode.toLowerCase().includes(q)));

  return (
    <div className="space-y-4">
      <PageHead
        title="Attendance"
        objective={`Fix missed punches and late marks before payroll. Showing ${day(startDate)} to ${day(endDate)}.`}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Filters<Kind>
          value={kind}
          onChange={setKind}
          options={[
            { id: 'ALL', label: 'All', count: counts.ALL },
            { id: 'MISSED', label: 'Missed punch', count: counts.MISSED },
            { id: 'LATE', label: 'Late', count: counts.LATE },
            { id: 'ABSENT', label: 'Absent', count: counts.ABSENT },
            { id: 'UNSCHEDULED', label: 'Not on the duty plan', count: counts.UNSCHEDULED },
          ]}
        />
        <SearchBox value={search} onChange={setSearch} placeholder="Find a name or staff ID" />
      </div>

      <Box>
        {isLoading && <Empty>Loading attendance…</Empty>}
        {isError && <Empty>Attendance could not be loaded. Check the connection and open this page again.</Empty>}
        {!isLoading && !isError && shown.length === 0 && (
          <Empty>{q ? 'Nobody by that name here.' : all.length === 0 ? 'Nothing to fix this week.' : 'Nothing of this kind this week.'}</Empty>
        )}
        {shown.map(e => {
          const what = WHAT[KIND_OF(e.exceptionType)];
          const punches = [time(e.punchIn) && `in ${time(e.punchIn)}`, time(e.punchOut) && `out ${time(e.punchOut)}`].filter(Boolean).join(', ');
          return (
            <Row key={e.attendanceLogId}>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  {e.employeeName} <span className="font-normal text-gray-500">{e.departmentName}</span>
                </div>
                <div className="text-sm text-gray-700 dark:text-gray-300">
                  <span className={what.cls}>{what.text}</span>, {day(e.attendanceDate)}
                  {punches && <span className="text-gray-500"> · {punches}</span>}
                  {e.description && <span className="text-gray-500"> · {e.description}</span>}
                </div>
              </div>
              <Button className="shrink-0 self-start sm:self-auto" onClick={() => setFixing(e)}>Fix</Button>
            </Row>
          );
        })}
      </Box>

      <AttendanceOverrideDialog target={fixing} onClose={() => setFixing(null)} />
    </div>
  );
};
