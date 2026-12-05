import { DesignationPicker } from './DesignationPicker';
// ─── Staff record forms used inside the employee drawer ─────────────────────
// Each form posts to one staff-record endpoint and shows the API's own message
// on failure, so a refused change (joining before birth, a salary without
// payroll permission, PEP before the incident) explains itself.

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDepartments } from '@/features/appointment/hooks/useDepartments';
import {
  useUpdateEmployee,
  useSetSalaryStructure,
  useSaveCredential,
  useAddVaccination,
  useAddNeedleStick,
  useHrEmployees,
} from '../hrApi';
import type { HrEmployee, HrEmployeeCredential, EmploymentType, PayrollTrack } from '../types';

const today = () => new Date().toISOString().slice(0, 10);
const num = (v: string) => (v.trim() === '' ? 0 : Number(v));

const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <div className="space-y-1">
    <Label className="text-xs font-semibold text-gray-600 dark:text-gray-400">{label}</Label>
    {children}
    {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
  </div>
);

const FormShell: React.FC<{
  title: string;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
  saveLabel?: string;
  children: React.ReactNode;
}> = ({ title, onCancel, onSave, saving, saveLabel = 'Save', children }) => (
  <div className="rounded-2xl border border-brand-200 dark:border-brand-800/50 bg-white dark:bg-gray-900 p-4 space-y-3">
    <h3 className="text-sm font-bold text-gray-900 dark:text-white">{title}</h3>
    {children}
    <div className="flex gap-2 pt-1">
      <Button variant="outline" size="sm" className="flex-1 rounded-xl" onClick={onCancel} disabled={saving}>Cancel</Button>
      <Button size="sm" className="flex-1 rounded-xl" onClick={onSave} disabled={saving}>{saving ? 'Saving…' : saveLabel}</Button>
    </div>
  </div>
);

async function run(action: () => Promise<{ message?: string }>, done: () => void) {
  try {
    const res = await action();
    toast.success(res?.message || 'Saved');
    done();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : 'Could not save');
  }
}

// ─── Profile ────────────────────────────────────────────────────────────────

const PAYROLL_TRACK_FOR: Record<EmploymentType, PayrollTrack> = {
  FULL_TIME_SALARIED: 'TRACK_A_SALARIED',
  VISITING_CONSULTANT: 'TRACK_B_CONSULTANT',
  CONTRACTUAL: 'TRACK_A_SALARIED',
  INTERN: 'TRACK_A_SALARIED',
};

export const EditProfileForm: React.FC<{ employee: HrEmployee; hospitalId: string; onDone: () => void }> = ({ employee, hospitalId, onDone }) => {
  const { data: departmentsData } = useDepartments(hospitalId);
  const departments: { departmentId: string; departmentName: string }[] = departmentsData?.departments ?? [];
  const { data: staff = [] } = useHrEmployees({ hospitalId });
  const managers = staff.filter(s => s.id !== employee.id && s.status !== 'EXITED');
  const { mutateAsync, isPending } = useUpdateEmployee(employee.id);
  const [f, setF] = useState({
    firstName: employee.firstName,
    lastName: employee.lastName,
    gender: employee.gender,
    dateOfBirth: employee.dob ?? '',
    bloodGroup: employee.bloodGroup ?? '',
    contactNumber: employee.contactNumber,
    email: employee.email ?? '',
    employmentType: employee.employmentType,
    departmentId: employee.departmentId,
    designation: employee.designation,
    reportingManagerId: employee.reportingManagerId ?? '',
    dateOfJoining: employee.dateOfJoining,
    probationEndDate: employee.probationEndDate ?? '',
    panNumber: employee.sensitiveShown ? employee.panNumber : '',
    uanNumber: employee.uanNumber ?? '',
    esiNumber: employee.esiNumber ?? '',
    bankName: employee.bankName ?? '',
    bankAccountNumber: '',
    bankIfsc: employee.bankIfsc ?? '',
    status: (['ACTIVE', 'ON_NOTICE', 'SUSPENDED', 'EXITED'].includes(employee.status) ? employee.status : 'ACTIVE') as 'ACTIVE' | 'ON_NOTICE' | 'SUSPENDED' | 'EXITED',
  });
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }));

  const save = () => run(() => mutateAsync({
    hospitalId,
    ...f,
    bloodGroup: f.bloodGroup || undefined,
    email: f.email || undefined,
    dateOfBirth: f.dateOfBirth || null,
    reportingManagerId: f.reportingManagerId || null,
    probationEndDate: f.probationEndDate || null,
    // A masked PAN cannot be sent back; leaving it empty keeps the stored one.
    panNumber: f.panNumber || undefined,
    payrollTrack: PAYROLL_TRACK_FOR[f.employmentType],
  }), onDone);

  return (
    <FormShell title="Edit profile" onCancel={onDone} onSave={save} saving={isPending}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First name *"><Input value={f.firstName} onChange={e => set('firstName', e.target.value)} /></Field>
        <Field label="Last name *"><Input value={f.lastName} onChange={e => set('lastName', e.target.value)} /></Field>
        <Field label="Gender *">
          <Select value={f.gender} onValueChange={v => set('gender', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{['Male', 'Female', 'Other'].map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Date of birth"><Input type="date" value={f.dateOfBirth} onChange={e => set('dateOfBirth', e.target.value)} /></Field>
        <Field label="Mobile *"><Input value={f.contactNumber} onChange={e => set('contactNumber', e.target.value)} /></Field>
        <Field label="Blood group">
          <Select value={f.bloodGroup} onValueChange={v => set('bloodGroup', v)}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Email"><Input type="email" value={f.email} onChange={e => set('email', e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Employment type *">
          <Select value={f.employmentType} onValueChange={v => set('employmentType', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="FULL_TIME_SALARIED">Full-time salaried</SelectItem>
              <SelectItem value="VISITING_CONSULTANT">Visiting consultant</SelectItem>
              <SelectItem value="CONTRACTUAL">Contractual</SelectItem>
              <SelectItem value="INTERN">Intern</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Department *">
          <Select value={f.departmentId} onValueChange={v => set('departmentId', v)}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>{departments.map(d => <SelectItem key={d.departmentId} value={d.departmentId}>{d.departmentName}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Designation *"><DesignationPicker value={f.designation} onChange={v => set('designation', v)} usedRoles={staff.map(s => s.designation)} /></Field>
        <Field label="Reports to">
          <Select value={f.reportingManagerId || 'none'} onValueChange={v => set('reportingManagerId', v === 'none' ? '' : v)}>
            <SelectTrigger><SelectValue placeholder="No one" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No one</SelectItem>
              {managers.map(m => <SelectItem key={m.id} value={m.id}>{m.firstName} {m.lastName} · {m.designation}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Date of joining *"><Input type="date" value={f.dateOfJoining} onChange={e => set('dateOfJoining', e.target.value)} /></Field>
        <Field label="Probation ends"><Input type="date" value={f.probationEndDate} onChange={e => set('probationEndDate', e.target.value)} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="PAN" hint={employee.sensitiveShown ? undefined : 'Leave empty to keep the stored PAN'}>
          <Input value={f.panNumber} maxLength={10} className="font-mono" onChange={e => set('panNumber', e.target.value.toUpperCase())} />
        </Field>
        <Field label="UAN (PF)"><Input value={f.uanNumber} className="font-mono" onChange={e => set('uanNumber', e.target.value)} /></Field>
        <Field label="ESI IP number"><Input value={f.esiNumber} className="font-mono" onChange={e => set('esiNumber', e.target.value)} /></Field>
        <Field label="Bank"><Input value={f.bankName} onChange={e => set('bankName', e.target.value)} /></Field>
        <Field label="Account number" hint="Leave empty to keep the stored number">
          <Input value={f.bankAccountNumber} className="font-mono" onChange={e => set('bankAccountNumber', e.target.value)} />
        </Field>
        <Field label="IFSC"><Input value={f.bankIfsc} maxLength={11} className="font-mono" onChange={e => set('bankIfsc', e.target.value.toUpperCase())} /></Field>
      </div>
      <Field label="Status" hint="Exited staff become inactive and drop out of payroll.">
        <Select value={f.status} onValueChange={v => set('status', v)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="ON_NOTICE">On notice</SelectItem>
            <SelectItem value="SUSPENDED">Suspended</SelectItem>
            <SelectItem value="EXITED">Exited</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </FormShell>
  );
};

// ─── Salary ─────────────────────────────────────────────────────────────────

export const SalaryForm: React.FC<{ employee: HrEmployee; hospitalId: string; onDone: () => void }> = ({ employee, hospitalId, onDone }) => {
  const s = employee.salaryStructure;
  const { mutateAsync, isPending } = useSetSalaryStructure(employee.id, hospitalId);
  const [f, setF] = useState({
    effectiveFrom: today(),
    basicSalary: String(s?.basicSalary ?? ''),
    hra: String(s?.hra ?? ''),
    dearnessAllowance: String(s?.dearnessAllowance ?? ''),
    specialAllowance: String(s?.specialAllowance ?? ''),
    medicalAllowance: String(s?.medicalAllowance ?? ''),
    uniformAllowance: String(s?.uniformAllowance ?? ''),
    nightShiftAllowanceRate: String(s?.nightShiftAllowanceRate ?? ''),
    professionalTax: String(s?.professionalTax ?? '200'),
    annualDeclaredDeductions: String(s?.annualDeclaredDeductions ?? ''),
  });
  const [isPf, setPf] = useState(s?.isPfEligible ?? true);
  const [isEsi, setEsi] = useState(s?.isEsiEligible ?? false);
  const [regime, setRegime] = useState<'NEW' | 'OLD'>(s?.taxRegime ?? 'NEW');
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }));
  const gross = ['basicSalary', 'hra', 'dearnessAllowance', 'specialAllowance', 'medicalAllowance', 'uniformAllowance']
    .reduce((t, k) => t + num(f[k as keyof typeof f]), 0);

  const save = () => run(() => mutateAsync({
    effectiveFrom: f.effectiveFrom,
    basicSalary: num(f.basicSalary), hra: num(f.hra), dearnessAllowance: num(f.dearnessAllowance),
    specialAllowance: num(f.specialAllowance), medicalAllowance: num(f.medicalAllowance), uniformAllowance: num(f.uniformAllowance),
    nightShiftAllowanceRate: num(f.nightShiftAllowanceRate), professionalTax: num(f.professionalTax),
    isPfEligible: isPf, isEsiEligible: isEsi, taxRegime: regime, annualDeclaredDeductions: num(f.annualDeclaredDeductions),
  }), onDone);

  const money = (k: keyof typeof f, label: string) => (
    <Field label={label}><Input type="number" min={0} value={f[k]} onChange={e => set(k, e.target.value)} /></Field>
  );

  return (
    <FormShell title={s ? 'Revise salary' : 'Set salary'} onCancel={onDone} onSave={save} saving={isPending}
      saveLabel={`Save · ₹${gross.toLocaleString('en-IN')} gross`}>
      <Field label="Effective from *" hint="Payroll for a month uses the salary in force that month; the previous one is kept as history.">
        <Input type="date" value={f.effectiveFrom} onChange={e => set('effectiveFrom', e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {money('basicSalary', 'Basic *')}
        {money('hra', 'HRA')}
        {money('dearnessAllowance', 'DA')}
        {money('specialAllowance', 'Special allowance')}
        {money('medicalAllowance', 'Medical allowance')}
        {money('uniformAllowance', 'Uniform allowance')}
        {money('nightShiftAllowanceRate', 'Night shift rate (₹/night)')}
        {money('professionalTax', 'Professional tax (₹/month)')}
      </div>
      <div className="flex items-center justify-between text-sm"><span>PF eligible</span><Switch checked={isPf} onCheckedChange={setPf} /></div>
      <div className="flex items-center justify-between text-sm"><span>ESI eligible</span><Switch checked={isEsi} onCheckedChange={setEsi} /></div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tax regime">
          <Select value={regime} onValueChange={v => setRegime(v as 'NEW' | 'OLD')}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="NEW">New regime</SelectItem><SelectItem value="OLD">Old regime</SelectItem></SelectContent>
          </Select>
        </Field>
        {regime === 'OLD' && money('annualDeclaredDeductions', 'Declared deductions (₹/year)')}
      </div>
    </FormShell>
  );
};

// ─── Credentials ────────────────────────────────────────────────────────────

export const CredentialForm: React.FC<{
  employee: HrEmployee; hospitalId: string; credential?: HrEmployeeCredential; onDone: () => void;
}> = ({ employee, hospitalId, credential, onDone }) => {
  const { mutateAsync, isPending } = useSaveCredential(employee.id, hospitalId);
  const [f, setF] = useState({
    councilName: credential?.councilName ?? '',
    registrationNumber: credential?.registrationNumber ?? '',
    qualificationDegree: credential?.qualificationDegree ?? '',
    degreeCompletionYear: String(credential?.degreeCompletionYear ?? ''),
    licenseValidUntil: credential?.licenseValidUntil ?? '',
    blsExpiryDate: credential?.blsExpiryDate ?? '',
    aclsExpiryDate: credential?.aclsExpiryDate ?? '',
    palsExpiryDate: credential?.palsExpiryDate ?? '',
  });
  const [verified, setVerified] = useState(credential?.isVerified ?? false);
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }));

  const save = () => run(() => mutateAsync({
    credentialId: credential?.id,
    ...f,
    degreeCompletionYear: num(f.degreeCompletionYear),
    blsExpiryDate: f.blsExpiryDate || null,
    aclsExpiryDate: f.aclsExpiryDate || null,
    palsExpiryDate: f.palsExpiryDate || null,
    isVerified: verified,
  }), onDone);

  return (
    <FormShell title={credential ? 'Update credential' : 'Add credential'} onCancel={onDone} onSave={save} saving={isPending}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Council *"><Input value={f.councilName} placeholder="e.g. Bihar Nurses Registration Council" onChange={e => set('councilName', e.target.value)} /></Field>
        <Field label="Registration number *"><Input value={f.registrationNumber} className="font-mono" onChange={e => set('registrationNumber', e.target.value)} /></Field>
        <Field label="Qualification *"><Input value={f.qualificationDegree} placeholder="e.g. GNM, MBBS" onChange={e => set('qualificationDegree', e.target.value)} /></Field>
        <Field label="Year completed *"><Input type="number" value={f.degreeCompletionYear} onChange={e => set('degreeCompletionYear', e.target.value)} /></Field>
        <Field label="Licence valid until *"><Input type="date" value={f.licenseValidUntil} onChange={e => set('licenseValidUntil', e.target.value)} /></Field>
        <Field label="BLS expiry"><Input type="date" value={f.blsExpiryDate} onChange={e => set('blsExpiryDate', e.target.value)} /></Field>
        <Field label="ACLS expiry"><Input type="date" value={f.aclsExpiryDate} onChange={e => set('aclsExpiryDate', e.target.value)} /></Field>
        <Field label="PALS expiry"><Input type="date" value={f.palsExpiryDate} onChange={e => set('palsExpiryDate', e.target.value)} /></Field>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span>Verified against the council register</span>
        <Switch checked={verified} onCheckedChange={setVerified} />
      </div>
    </FormShell>
  );
};

// ─── Health: vaccination and needle-stick ──────────────────────────────────

export const VaccinationForm: React.FC<{ employee: HrEmployee; hospitalId: string; onDone: () => void }> = ({ employee, hospitalId, onDone }) => {
  const { mutateAsync, isPending } = useAddVaccination(employee.id);
  const [f, setF] = useState({ vaccineName: 'Hepatitis B', doseNumber: '1', administeredOn: today(), nextDueDate: '', batchNumber: '', administeredBy: '' });
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }));
  const save = () => run(() => mutateAsync({
    hospitalId, vaccineName: f.vaccineName, doseNumber: num(f.doseNumber), administeredOn: f.administeredOn,
    nextDueDate: f.nextDueDate || null, batchNumber: f.batchNumber || undefined, administeredBy: f.administeredBy || undefined,
  }), onDone);

  return (
    <FormShell title="Record a vaccine dose" onCancel={onDone} onSave={save} saving={isPending}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Vaccine *">
          <Select value={f.vaccineName} onValueChange={v => set('vaccineName', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{['Hepatitis B', 'Tetanus Toxoid', 'Typhoid', 'Influenza', 'COVID-19', 'Varicella', 'MMR'].map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Dose number *"><Input type="number" min={1} value={f.doseNumber} onChange={e => set('doseNumber', e.target.value)} /></Field>
        <Field label="Given on *"><Input type="date" max={today()} value={f.administeredOn} onChange={e => set('administeredOn', e.target.value)} /></Field>
        <Field label="Next dose due"><Input type="date" value={f.nextDueDate} onChange={e => set('nextDueDate', e.target.value)} /></Field>
        <Field label="Batch number"><Input value={f.batchNumber} onChange={e => set('batchNumber', e.target.value)} /></Field>
        <Field label="Given by"><Input value={f.administeredBy} onChange={e => set('administeredBy', e.target.value)} /></Field>
      </div>
    </FormShell>
  );
};

export const NeedleStickForm: React.FC<{ employee: HrEmployee; hospitalId: string; onDone: () => void }> = ({ employee, hospitalId, onDone }) => {
  const { mutateAsync, isPending } = useAddNeedleStick(employee.id);
  const [f, setF] = useState({ incidentDateTime: new Date().toISOString().slice(0, 16), sourcePatientStatus: 'UNKNOWN', pepStartDate: today(), reportedBy: '', notes: '' });
  const [pep, setPep] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }));
  const save = () => run(() => mutateAsync({
    hospitalId, incidentDateTime: f.incidentDateTime, sourcePatientStatus: f.sourcePatientStatus,
    pepStarted: pep, pepStartDate: pep ? f.pepStartDate : null, reportedBy: f.reportedBy, notes: f.notes || undefined,
  }), onDone);

  return (
    <FormShell title="Log a needle-stick / exposure" onCancel={onDone} onSave={save} saving={isPending}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="When *"><Input type="datetime-local" value={f.incidentDateTime} onChange={e => set('incidentDateTime', e.target.value)} /></Field>
        <Field label="Source patient status *">
          <Select value={f.sourcePatientStatus} onValueChange={v => set('sourcePatientStatus', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{['UNKNOWN', 'NEGATIVE', 'HIV_POSITIVE', 'HBSAG_POSITIVE', 'HCV_POSITIVE'].map(v => <SelectItem key={v} value={v}>{v.replace('_', ' ')}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field label="Reported by *"><Input value={f.reportedBy} onChange={e => set('reportedBy', e.target.value)} /></Field>
      </div>
      <div className="flex items-center justify-between text-sm"><span>PEP started</span><Switch checked={pep} onCheckedChange={setPep} /></div>
      {pep && <Field label="PEP started on"><Input type="date" value={f.pepStartDate} onChange={e => set('pepStartDate', e.target.value)} /></Field>}
      <Field label="Notes"><Textarea rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} /></Field>
    </FormShell>
  );
};
