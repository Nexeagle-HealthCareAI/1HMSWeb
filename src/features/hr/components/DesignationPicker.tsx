import React, { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/** Roles offered when adding or editing staff. Anything else can be typed under "Other". */
export const DESIGNATION_GROUPS: { label: string; roles: string[] }[] = [
  {
    label: 'Management and office',
    roles: [
      'Hospital Administrator', 'Medical Superintendent', 'Operations Manager', 'HR Manager',
      'Accounts Manager', 'Accountant', 'Billing Cashier', 'Front Desk Executive', 'Receptionist',
      'Marketing Manager', 'Marketing Officer', 'Purchase Officer', 'Store Keeper', 'IT Executive',
      'MRD Officer', 'Insurance / TPA Coordinator', 'Patient Care Coordinator',
    ],
  },
  {
    label: 'Doctors',
    roles: [
      'Medical Officer', 'GDMO', 'Senior RMO', 'Night RMO', 'Visiting Consultant', 'Senior Surgeon',
      'Laparoscopic Surgeon', 'Visiting Anesthetist', 'Visiting Radiologist', 'Interventional Cardiologist',
      'Senior Gynecologist',
    ],
  },
  {
    label: 'Nursing',
    roles: ['Nursing Superintendent', 'Ward Sister', 'Staff Nurse', 'Staff Nurse — ICU', 'ANM', 'Contract Nurse'],
  },
  {
    label: 'Technical',
    roles: [
      'Lab Technician', 'Contract Lab Tech', 'Radiographer', 'Pharmacist', 'OT Technician',
      'Dialysis Technician', 'Physiotherapist', 'Dietitian',
    ],
  },
  {
    label: 'Support',
    roles: [
      'Ward Boy', 'Ayah', 'Housekeeping Staff', 'Security Guard', 'Contract Security',
      'Ambulance Driver', 'Maintenance', 'Electrician', 'Cook',
    ],
  },
  {
    label: 'Interns',
    roles: ['Medical Intern', 'Nursing Intern', 'Pharmacy Intern'],
  },
];

const OTHER = '__other__';
const LISTED = new Set(DESIGNATION_GROUPS.flatMap(g => g.roles));

interface DesignationPickerProps {
  value: string;
  onChange: (value: string) => void;
  /** Roles already given to staff at this hospital, so a typed role can be picked again. */
  usedRoles?: string[];
  className?: string;
}

/** Role list grouped by kind, plus roles used at this hospital and "Other" for typing a new one. */
export const DesignationPicker: React.FC<DesignationPickerProps> = ({ value, onChange, usedRoles = [], className }) => {
  const extra = useMemo(
    () => Array.from(new Set(usedRoles.map(r => r.trim()).filter(r => r && !LISTED.has(r)))).sort(),
    [usedRoles],
  );
  const known = !value || LISTED.has(value) || extra.includes(value);
  const [typing, setTyping] = useState(!known);

  return (
    <div className="space-y-2">
      <Select
        value={typing ? OTHER : value || undefined}
        onValueChange={v => {
          if (v === OTHER) { setTyping(true); onChange(''); return; }
          setTyping(false);
          onChange(v);
        }}
      >
        <SelectTrigger className={className}><SelectValue placeholder="Select role" /></SelectTrigger>
        <SelectContent className="max-h-80">
          {extra.length > 0 && (
            <SelectGroup>
              <SelectLabel>Used at this hospital</SelectLabel>
              {extra.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectGroup>
          )}
          {DESIGNATION_GROUPS.map(g => (
            <SelectGroup key={g.label}>
              <SelectLabel>{g.label}</SelectLabel>
              {g.roles.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectGroup>
          ))}
          <SelectGroup>
            <SelectItem value={OTHER}>Other — type the role</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      {typing && (
        <Input
          autoFocus
          aria-label="Role"
          placeholder="e.g. Quality Manager"
          maxLength={100}
          value={value}
          onChange={e => onChange(e.target.value)}
          className={className}
        />
      )}
    </div>
  );
};
