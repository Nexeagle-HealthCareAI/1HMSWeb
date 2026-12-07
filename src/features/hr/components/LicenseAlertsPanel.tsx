import React, { useState } from 'react';
import { useLicenseAlerts } from '../hrApi';
import { Box, Empty, Filters, PageHead, Row, SearchBox, day } from './HrUi';

type When = 'ALL' | 'EXPIRED' | 'D30' | 'D90';
const whenOf = (daysLeft: number): Exclude<When, 'ALL'> => (daysLeft < 0 ? 'EXPIRED' : daysLeft <= 30 ? 'D30' : 'D90');

export const LicenseAlertsPanel: React.FC<{ hospitalId: string }> = ({ hospitalId }) => {
  const { data, isLoading, isError } = useLicenseAlerts(hospitalId);
  const [when, setWhen] = useState<When>('ALL');
  const [search, setSearch] = useState('');

  const all = [...(data ?? [])].sort((a, b) => a.daysLeft - b.daysLeft);
  const count = (w: Exclude<When, 'ALL'>) => all.filter(a => whenOf(a.daysLeft) === w).length;
  const q = search.trim().toLowerCase();
  const shown = all.filter(a =>
    (when === 'ALL' || whenOf(a.daysLeft) === when) &&
    (!q || a.employeeName.toLowerCase().includes(q) || a.documentName.toLowerCase().includes(q)));

  return (
    <div className="space-y-4">
      <PageHead title="Licences" objective="Renew registrations and cards before they lapse. Anything ending within 90 days is listed." />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Filters<When>
          value={when}
          onChange={setWhen}
          options={[
            { id: 'ALL', label: 'All', count: all.length },
            { id: 'EXPIRED', label: 'Expired', count: count('EXPIRED') },
            { id: 'D30', label: 'Within 30 days', count: count('D30') },
            { id: 'D90', label: '31 to 90 days', count: count('D90') },
          ]}
        />
        <SearchBox value={search} onChange={setSearch} placeholder="Find a name or document" />
      </div>

      <Box>
        {isLoading && <Empty>Loading licences…</Empty>}
        {isError && <Empty>Licences could not be loaded. Check the connection and open this page again.</Empty>}
        {!isLoading && !isError && shown.length === 0 && (
          <Empty>{q ? 'Nothing matches that search.' : all.length === 0 ? 'No licence or card ends within 90 days.' : 'Nothing in this group.'}</Empty>
        )}
        {shown.map((a, i) => (
          <Row key={`${a.hrEmployeeId}-${a.documentName}-${i}`}>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                {a.employeeName} <span className="font-normal text-gray-500">{a.designation}</span>
              </div>
              <div className="text-sm text-gray-700 dark:text-gray-300">{a.documentName}</div>
            </div>
            <div className="shrink-0 text-sm sm:text-right">
              {a.daysLeft < 0
                ? <span className="text-red-700">Expired {day(a.expiryDate)}, {Math.abs(a.daysLeft)} days ago</span>
                : <span className={a.daysLeft <= 30 ? 'text-amber-700' : 'text-gray-700'}>Ends {day(a.expiryDate)}, in {a.daysLeft} {a.daysLeft === 1 ? 'day' : 'days'}</span>}
            </div>
          </Row>
        ))}
      </Box>
    </div>
  );
};
