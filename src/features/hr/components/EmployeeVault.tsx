import React, { useMemo, useState } from 'react';
import { differenceInDays, parseISO } from 'date-fns';
import { useHrEmployees } from '../hrApi';
import type { HrEmployee, EmploymentType } from '../types';
import { GiveLogins } from './GiveLogins';
import { LoginsWithoutRecord, type NewStaff } from './LoginsWithoutRecord';
import { Box, Button, Empty, Filters, PageHead, Row, SearchBox, day } from './HrUi';

interface EmployeeVaultProps {
  hospitalId: string;
  onEmployeeSelect: (employee: HrEmployee) => void;
  onAddEmployee: (prefill?: NewStaff) => void;
  /** May add staff, so also sees which logins have no staff record. */
  canStaff: boolean;
}

type Kind = 'ALL' | EmploymentType;

const KIND_NAMES: Record<EmploymentType, string> = {
  FULL_TIME_SALARIED: 'Full time',
  VISITING_CONSULTANT: 'Visiting consultant',
  CONTRACTUAL: 'Contract',
  INTERN: 'Intern',
};

/** A short note when the nearest licence has ended or ends within 30 days. */
function licenceNote(e: HrEmployee): { text: string; cls: string } | null {
  const dates = e.credentials?.length
    ? e.credentials.flatMap(c => [c.licenseValidUntil, c.blsExpiryDate]).filter(Boolean) as string[]
    : e.nextLicenceExpiry ? [e.nextLicenceExpiry] : [];
  if (!dates.length) return null;
  const nearest = dates.map(d => parseISO(d)).filter(d => !Number.isNaN(d.getTime())).sort((a, b) => a.getTime() - b.getTime())[0];
  if (!nearest) return null;
  const left = differenceInDays(nearest, new Date());
  if (left < 0) return { text: `Licence expired ${day(nearest)}`, cls: 'text-red-700' };
  if (left <= 30) return { text: `Licence ends ${day(nearest)}`, cls: 'text-amber-700' };
  return null;
}

const STATUS_NOTE: Record<string, string> = { ON_LEAVE: 'On leave', INACTIVE: 'Not working here now', RESIGNED: 'Left', TERMINATED: 'Left' };

export const EmployeeVault: React.FC<EmployeeVaultProps> = ({ hospitalId, onEmployeeSelect, onAddEmployee, canStaff }) => {
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<Kind>('ALL');
  const { data: employees = [], isLoading, isError } = useHrEmployees({ hospitalId });

  const sorted = useMemo(
    () => [...employees].sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)),
    [employees]);
  const count = (k: EmploymentType) => employees.filter(e => e.employmentType === k).length;

  const q = search.trim().toLowerCase();
  const shown = sorted.filter(e =>
    (kind === 'ALL' || e.employmentType === kind) &&
    (!q || [`${e.firstName} ${e.lastName}`, e.employeeCode, e.designation, e.departmentName, e.contactNumber]
      .some(v => (v ?? '').toLowerCase().includes(q))));

  return (
    <div className="space-y-4">
      <PageHead
        title="Staff"
        objective="Find a person and open their record."
        actions={<Button kind="primary" onClick={() => onAddEmployee()}>Add staff</Button>}
      />

      {canStaff && !isLoading && !isError && <LoginsWithoutRecord hospitalId={hospitalId} employees={employees} onAdd={onAddEmployee} />}
      {canStaff && !isLoading && !isError && <GiveLogins hospitalId={hospitalId} employees={employees} />}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Filters<Kind>
          value={kind}
          onChange={setKind}
          options={[
            { id: 'ALL', label: 'All', count: employees.length },
            ...(Object.keys(KIND_NAMES) as EmploymentType[])
              .filter(k => count(k) > 0)
              .map(k => ({ id: k as Kind, label: KIND_NAMES[k], count: count(k) })),
          ]}
        />
        <SearchBox value={search} onChange={setSearch} placeholder="Name, staff ID, role or phone" />
      </div>

      <Box>
        {isLoading && <Empty>Loading staff…</Empty>}
        {isError && <Empty>Staff could not be loaded. Check the connection and open this page again.</Empty>}
        {!isLoading && !isError && shown.length === 0 && (
          <Empty>{employees.length === 0 ? 'No staff added yet. Press Add staff to add the first person.' : 'Nobody matches that search.'}</Empty>
        )}
        {shown.map(e => {
          const note = licenceNote(e);
          const status = e.status && e.status !== 'ACTIVE' ? STATUS_NOTE[e.status] ?? e.status : null;
          return (
            <button key={e.id} onClick={() => onEmployeeSelect(e)} className="block w-full text-left hover:bg-gray-50 dark:hover:bg-gray-800/40">
              <Row>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                    {e.firstName} {e.lastName}
                    {status && <span className="ml-2 font-normal text-gray-500">{status}</span>}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {[e.designation, e.departmentName, KIND_NAMES[e.employmentType]].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="shrink-0 text-sm sm:text-right">
                  {note && <div className={note.cls}>{note.text}</div>}
                  <div className="text-gray-500">{e.employeeCode}{e.contactNumber ? ` · ${e.contactNumber}` : ''}</div>
                </div>
              </Row>
            </button>
          );
        })}
      </Box>
    </div>
  );
};
