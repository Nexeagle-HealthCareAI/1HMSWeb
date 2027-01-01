import React, { useState } from 'react';
import { useHrAccess } from '../selfServiceApi';
import type { HrEmployee } from '../types';
import { loginsWithoutRecord, splitName } from '../staffLogins';
import { Box, Button, Row } from './HrUi';

export interface NewStaff { firstName: string; lastName: string; contactNumber: string }

/** People who sign in to 1HMS but are not on the Staff list: they have no leave or attendance until they are added. */
export const LoginsWithoutRecord: React.FC<{ hospitalId: string; employees: HrEmployee[]; onAdd: (p: NewStaff) => void }> = ({ hospitalId, employees, onAdd }) => {
  const { data } = useHrAccess(hospitalId);
  const [open, setOpen] = useState(false);
  const missing = loginsWithoutRecord(data?.people ?? [], employees);
  if (missing.length === 0) return null;
  return (
    <Box>
      <div className="flex flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-sm">
        <span><span className="font-semibold">{missing.length === 1 ? '1 person signs in to 1HMS but is not on this list.' : `${missing.length} people sign in to 1HMS but are not on this list.`}</span> They cannot apply for leave or see their attendance.</span>
        <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="h-11 font-semibold text-[#0f5fb8] underline">{open ? 'Hide' : 'Show them'}</button>
      </div>
      {open && (
        <div className="border-t border-gray-100 dark:border-gray-800">
          {missing.map(p => (
            <Row key={p.userId}>
              <div className="min-w-0 flex-1 text-sm">
                <div className="font-medium text-gray-900 dark:text-white">{p.name}</div>
                <div className="text-gray-600 dark:text-gray-400">{[p.roles.join(', '), p.mobile].filter(Boolean).join(', ')}</div>
              </div>
              <Button className="h-11" aria-label={`Add ${p.name} to staff`} onClick={() => onAdd({ ...splitName(p.name), contactNumber: p.mobile ?? '' })}>Add to staff</Button>
            </Row>
          ))}
        </div>
      )}
    </Box>
  );
};
