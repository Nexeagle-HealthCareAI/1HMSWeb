import { createPortal } from 'react-dom';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  User,
  Phone,
  Mail,
  Calendar,
  Building2,
  CreditCard,
  Shield,
  Syringe,
  Award,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  Banknote,
  IndianRupee,
  Edit,
  FileText,
  Activity,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SeverityBadge } from './ShiftBadge';
import { ConsultantFeeConfigForm } from './ConsultantFeeConfigForm';
import { useConsultantFeeConfig, useHrEmployee } from '../hrApi';
import { EditProfileForm, SalaryForm, CredentialForm, VaccinationForm, NeedleStickForm } from './StaffRecordForms';
import { StaffPhoto, StaffDocuments } from './StaffFiles';
import { WeeklyOffRow } from './WeeklyOffs';
import type { HrEmployee, HrEmployeeCredential } from '../types';
import { format, differenceInDays, parseISO } from 'date-fns';

interface EmployeeDrawerProps {
  employee: HrEmployee | null;
  hospitalId: string;
  isOpen: boolean;
  onClose: () => void;
  /** Opens this person's leave and attendance. */
  onOpenAttendance?: (employeeId: string) => void;
}

type Tab = 'profile' | 'credentials' | 'payroll' | 'health' | 'documents';

/** Formats an ISO date, showing a dash for an empty or unreadable one instead of throwing. */
function fmtDate(value: string | undefined | null, pattern = 'dd MMM yyyy') {
  if (!value) return '—';
  const d = parseISO(value);
  return isNaN(d.getTime()) ? '—' : format(d, pattern);
}

function daysUntil(value: string | undefined | null) {
  if (!value) return Number.POSITIVE_INFINITY;
  const d = parseISO(value);
  return isNaN(d.getTime()) ? Number.POSITIVE_INFINITY : differenceInDays(d, new Date());
}

type Editing =
  | { kind: 'profile' }
  | { kind: 'salary' }
  | { kind: 'credential'; credential?: HrEmployeeCredential }
  | { kind: 'vaccination' }
  | { kind: 'needleStick' }
  | null;

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const InfoRow: React.FC<{ icon?: React.ReactNode; label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-baseline gap-3 py-1.5 text-sm">
    <div className="w-36 shrink-0 text-gray-500 dark:text-gray-400">{label}</div>
    <div className="min-w-0 flex-1 break-words text-gray-900 dark:text-white">{value || '—'}</div>
  </div>
);

const KIND_WORDS: Record<string, string> = { FULL_TIME_SALARIED: 'Full time', VISITING_CONSULTANT: 'Visiting consultant', CONTRACTUAL: 'Contract', INTERN: 'Intern' };
const TRACK_WORDS: Record<string, string> = { TRACK_A_SALARIED: 'salary (TDS under section 192)', TRACK_B_CONSULTANT: 'consultant fees (TDS under section 194J)' };

export const EmployeeDrawer: React.FC<EmployeeDrawerProps> = ({ employee: listEmployee, hospitalId, isOpen, onClose, onOpenAttendance }) => {
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  const [isFeeConfigOpen, setIsFeeConfigOpen] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  // The list row has no salary, credentials or health records; the detail does.
  const { data: detail, isLoading: detailLoading } = useHrEmployee(listEmployee?.id ?? '', hospitalId);
  const employee = detail ?? listEmployee;
  const { data: liveFeeConfig } = useConsultantFeeConfig(employee?.payrollTrack === 'TRACK_B_CONSULTANT' ? employee.id : '');

  if (!employee) return null;
  const initials = `${employee.firstName?.[0] ?? ''}${employee.lastName?.[0] ?? ''}`.toUpperCase();
  const stopEditing = () => setEditing(null);
  const closeDrawer = () => { setEditing(null); onClose(); };

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profile', icon: <User className="h-3.5 w-3.5" /> },
    { id: 'credentials', label: 'Credentials', icon: <Shield className="h-3.5 w-3.5" /> },
    { id: 'payroll', label: 'Payroll', icon: <IndianRupee className="h-3.5 w-3.5" /> },
    { id: 'health', label: 'Health', icon: <Activity className="h-3.5 w-3.5" /> },
    // Documents are only sent to people who manage staff records.
    ...(employee.documentsShown ? [{ id: 'documents' as Tab, label: 'Documents', icon: <FileText className="h-3.5 w-3.5" /> }] : []),
  ];

  return (
    createPortal(<AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-[70]"
            onClick={closeDrawer}
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="fixed right-0 top-0 h-full w-full sm:w-[480px] z-[71] flex flex-col bg-white dark:bg-gray-950"
          >
            {/* Header */}
            <div className="p-5 relative border-b border-gray-200 dark:border-gray-800">
              <button
                onClick={closeDrawer}
                aria-label="Close"
                className="absolute top-2 right-2 z-20 h-11 w-11 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="flex items-start gap-4 pr-10">
                <StaffPhoto employee={employee} hospitalId={hospitalId} initials={initials} canManage={!!employee.documentsShown} />
                <div>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{employee.firstName} {employee.lastName}</h2>
                  <p className="text-gray-600 dark:text-gray-400 text-sm mt-0.5">{employee.designation}</p>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {[employee.employeeCode, KIND_WORDS[employee.employmentType] ?? employee.employmentType, TRACK_WORDS[employee.payrollTrack] ? `paid by ${TRACK_WORDS[employee.payrollTrack]}` : null].filter(Boolean).join(' · ')}
                  </p>
                  {onOpenAttendance && (
                    <button type="button" onClick={() => onOpenAttendance(employee.id)} className="h-11 text-sm font-semibold text-[#0f5fb8] underline">
                      Leave and attendance
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Tab navigation */}
            <div className="flex overflow-x-auto border-b border-gray-200 dark:border-gray-800 px-4">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setEditing(null); }}
                  className={`shrink-0 text-sm px-3 py-2.5 border-b-2 ${
                    activeTab === tab.id
                      ? 'border-[#0f5fb8] font-medium text-[#0f5fb8]'
                      : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto">
              <div key={activeTab} className="p-4 space-y-4">
                  {activeTab === 'documents' && <StaffDocuments employee={employee} hospitalId={hospitalId} />}

                  {/* ── PROFILE TAB ── */}
                  {activeTab === 'profile' && editing?.kind === 'profile' && (
                    <EditProfileForm employee={employee} hospitalId={hospitalId} onDone={stopEditing} />
                  )}
                  {activeTab === 'profile' && editing?.kind !== 'profile' && (
                    <div className="space-y-4">
                      <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Personal details</h3>
                        <InfoRow icon={<Calendar className="h-3.5 w-3.5" />} label="Date of Birth" value={fmtDate(employee.dob)} />
                        <InfoRow icon={<User className="h-3.5 w-3.5" />} label="Gender" value={employee.gender} />
                        <InfoRow icon={<Activity className="h-3.5 w-3.5" />} label="Blood Group" value={employee.bloodGroup} />
                        <InfoRow icon={<Phone className="h-3.5 w-3.5" />} label="Contact" value={employee.contactNumber} />
                        <InfoRow icon={<Mail className="h-3.5 w-3.5" />} label="Email" value={employee.email} />
                      </div>

                      <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Job</h3>
                        <InfoRow icon={<Building2 className="h-3.5 w-3.5" />} label="Department" value={employee.departmentName} />
                        <InfoRow icon={<Award className="h-3.5 w-3.5" />} label="Designation" value={employee.designation} />
                        <InfoRow icon={<Calendar className="h-3.5 w-3.5" />} label="Date of Joining" value={fmtDate(employee.dateOfJoining)} />
                        <InfoRow icon={<Calendar className="h-3.5 w-3.5" />} label="Weekly off" value={<WeeklyOffRow hospitalId={hospitalId} employeeId={employee.id} canChange={!!employee.documentsShown} />} />
                        {employee.probationEndDate && (
                          <InfoRow icon={<Clock className="h-3.5 w-3.5" />} label="Probation Ends" value={fmtDate(employee.probationEndDate)} />
                        )}
                        <InfoRow icon={<User className="h-3.5 w-3.5" />} label="Status" value={({ ACTIVE: 'Working', INACTIVE: 'Not working', ON_LEAVE: 'On leave', ON_NOTICE: 'On notice', SUSPENDED: 'Suspended', EXITED: 'Left' } as Record<string, string>)[employee.status] ?? employee.status} />
                        {employee.reportingManagerName && (
                          <InfoRow icon={<User className="h-3.5 w-3.5" />} label="Reporting Manager" value={employee.reportingManagerName} />
                        )}
                      </div>

                      <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Statutory & Banking</h3>
                        <InfoRow icon={<CreditCard className="h-3.5 w-3.5" />} label="PAN Number" value={employee.panNumber} />
                        <InfoRow icon={<Shield className="h-3.5 w-3.5" />} label="UAN (PF)" value={employee.uanNumber} />
                        <InfoRow icon={<Shield className="h-3.5 w-3.5" />} label="ESI IP Number" value={employee.esiNumber} />
                        <InfoRow icon={<Banknote className="h-3.5 w-3.5" />} label="Bank" value={employee.bankName} />
                        <InfoRow icon={<CreditCard className="h-3.5 w-3.5" />} label="Account Number" value={employee.bankAccountNumber} />
                        <InfoRow icon={<CreditCard className="h-3.5 w-3.5" />} label="IFSC Code" value={employee.bankIfsc} />
                      </div>
                    </div>
                  )}

                  {/* ── CREDENTIALS TAB ── */}
                  {activeTab === 'credentials' && editing?.kind === 'credential' && (
                    <CredentialForm employee={employee} hospitalId={hospitalId} credential={editing.credential} onDone={stopEditing} />
                  )}
                  {activeTab === 'credentials' && editing?.kind !== 'credential' && (
                    <div className="space-y-3">
                      <Button variant="outline" size="sm" className="w-full rounded-md text-xs" onClick={() => setEditing({ kind: 'credential' })}>
                        + Add Credential
                      </Button>
                      {detailLoading && !detail ? (
                        <div className="h-24 rounded-md bg-gray-100 dark:bg-gray-800 animate-pulse" />
                      ) : (!employee.credentials || employee.credentials.length === 0) ? (
                        <div className="text-center py-10 text-gray-400">
                          <Shield className="h-8 w-8 mx-auto mb-2 opacity-30" />
                          <p className="text-sm">No credentials on file</p>
                        </div>
                      ) : employee.credentials.map(cred => {
                        const daysLeft = daysUntil(cred.licenseValidUntil);
                        const isExpired = daysLeft < 0;
                        const isCritical = daysLeft >= 0 && daysLeft <= 30;

                        return (
                          <div key={cred.id} className={`rounded-md border p-4 ${
                            isExpired ? 'border-red-200 dark:border-red-800/50 bg-red-50/50 dark:bg-red-950/20'
                            : isCritical ? 'border-amber-200 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/20'
                            : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/30'
                          }`}>
                            <div className="flex items-start justify-between mb-2">
                              <div>
                                <div className="font-semibold text-sm text-gray-900 dark:text-white">{cred.councilName}</div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{cred.qualificationDegree} — {cred.degreeCompletionYear}</div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                                  onClick={() => setEditing({ kind: 'credential', credential: cred })}>Edit</button>
                                {cred.isVerified ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-label="Verified" />
                                ) : (
                                  <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" aria-label="Not verified" />
                                )}
                              </div>
                            </div>
                            <div className="text-xs text-gray-500 mb-2">{cred.registrationNumber}</div>
                            <div className="flex items-center justify-between">
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                Expires: <span className="font-medium text-gray-700 dark:text-gray-300">{fmtDate(cred.licenseValidUntil)}</span>
                              </div>
                              <SeverityBadge severity={isExpired ? 'CRITICAL' : isCritical ? 'CRITICAL' : 'MEDIUM'} daysLeft={daysLeft} />
                            </div>

                            {/* Life Support Certs */}
                            {(cred.blsExpiryDate || cred.aclsExpiryDate || cred.palsExpiryDate) && (
                              <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700 space-y-1.5">
                                <div className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Life Support Certifications</div>
                                {cred.blsExpiryDate && (
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-gray-600 dark:text-gray-400">BLS</span>
                                    <span className={`font-medium ${daysUntil(cred.blsExpiryDate) < 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}`}>
                                      {fmtDate(cred.blsExpiryDate, 'MMM yyyy')}
                                      {daysUntil(cred.blsExpiryDate) < 0 && ' (expired)'}
                                    </span>
                                  </div>
                                )}
                                {cred.aclsExpiryDate && (
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-gray-600 dark:text-gray-400">ACLS</span>
                                    <span className="font-medium text-gray-700 dark:text-gray-300">{fmtDate(cred.aclsExpiryDate, 'MMM yyyy')}</span>
                                  </div>
                                )}
                                {cred.palsExpiryDate && (
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-gray-600 dark:text-gray-400">PALS</span>
                                    <span className="font-medium text-gray-700 dark:text-gray-300">{fmtDate(cred.palsExpiryDate, 'MMM yyyy')}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* ── PAYROLL TAB ── */}
                  {activeTab === 'payroll' && editing?.kind === 'salary' && (
                    <SalaryForm employee={employee} hospitalId={hospitalId} onDone={stopEditing} />
                  )}
                  {activeTab === 'payroll' && editing?.kind !== 'salary' && (
                    <div className="space-y-3">
                      {employee.payrollTrack === 'TRACK_A_SALARIED' && employee.salaryStructure ? (
                        <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <span className="text-sm font-semibold text-gray-900 dark:text-white">Monthly salary</span>
                            <button onClick={() => setEditing({ kind: 'salary' })}
                              className="ml-auto text-xs text-[#0f5fb8] underline">Revise</button>
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                            In force since {fmtDate(employee.salaryStructure.effectiveFrom)} · {employee.salaryStructure.taxRegime === 'OLD' ? 'Old' : 'New'} tax regime
                          </div>
                          {employee.upcomingSalaryStructure && (
                            <div className="mb-3 rounded-md border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/30 px-3 py-2 text-xs text-sky-800 dark:text-sky-200">
                              Revision from <span className="font-semibold">{fmtDate(employee.upcomingSalaryStructure.effectiveFrom)}</span>:{' '}
                              <span className="font-semibold">{formatINR(employee.upcomingSalaryStructure.monthlyGrossCtc)}</span> a month
                              (basic {formatINR(employee.upcomingSalaryStructure.basicSalary)}).
                            </div>
                          )}

                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500 dark:text-gray-400">Monthly Gross CTC</span>
                              <span className="font-bold text-gray-900 dark:text-white">{formatINR(employee.salaryStructure.monthlyGrossCtc)}</span>
                            </div>
                            <Separator className="my-1" />
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Earnings Breakdown</div>
                            {[
                              ['Basic Salary', employee.salaryStructure.basicSalary],
                              ['HRA', employee.salaryStructure.hra],
                              ['DA', employee.salaryStructure.dearnessAllowance],
                              ['Special Allowance', employee.salaryStructure.specialAllowance],
                              ['Medical Allowance', employee.salaryStructure.medicalAllowance],
                              ['Uniform Allowance', employee.salaryStructure.uniformAllowance ?? 0],
                            ].filter(([, val]) => (val as number) > 0).map(([label, val]) => (
                              <div key={label as string} className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                                <span>{label}</span>
                                <span className="font-medium tabular-nums">{formatINR(val as number)}</span>
                              </div>
                            ))}
                            <Separator className="my-1" />
                            <div className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1">Deductions</div>
                            {employee.salaryStructure.isPfEligible && (
                              <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                                <span>PF Employee (12% of Basic, wage cap ₹15,000)</span>
                                <span className="font-medium tabular-nums text-rose-500">- {formatINR(Math.min(employee.salaryStructure.basicSalary, 15000) * 0.12)}</span>
                              </div>
                            )}
                            {employee.salaryStructure.isEsiEligible && (
                              <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                                <span>ESIC Employee (0.75%)</span>
                                <span className="font-medium tabular-nums text-rose-500">- {formatINR(employee.salaryStructure.monthlyGrossCtc * 0.0075)}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                              <span>Professional Tax</span>
                              <span className="font-medium tabular-nums text-rose-500">- {formatINR(employee.salaryStructure.professionalTax)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                              <span>Night Allowance Rate</span>
                              <span className="font-medium tabular-nums">{formatINR(employee.salaryStructure.nightShiftAllowanceRate)}/night</span>
                            </div>
                          </div>
                        </div>
                      ) : employee.payrollTrack === 'TRACK_B_CONSULTANT' && liveFeeConfig ? (
                        <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-gray-900 dark:text-white">Track B — Consultant (Section 194J)</span>
                            </div>
                            <button
                              onClick={() => setIsFeeConfigOpen(true)}
                              className="text-xs text-[#0f5fb8] underline"
                            >
                              Edit
                            </button>
                          </div>

                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500 dark:text-gray-400">Monthly Retainer</span>
                              <span className="font-bold text-gray-900 dark:text-white">{formatINR(liveFeeConfig.monthlyRetainer)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                              <span>OPD Revenue Share</span>
                              <span className="font-medium">{liveFeeConfig.opdSharePercent}%</span>
                            </div>
                            <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                              <span>IPD Round Visit Fee</span>
                              <span className="font-medium tabular-nums">{formatINR(liveFeeConfig.ipdVisitFee)}/visit</span>
                            </div>
                            <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400">
                              <span>Admin Surcharge</span>
                              <span className="font-medium tabular-nums">{formatINR(liveFeeConfig.adminSurcharge)}/month</span>
                            </div>
                            <Separator className="my-1" />
                            <div className="flex justify-between text-xs text-rose-600 dark:text-rose-400">
                              <span>TDS (Section 194J)</span>
                              <span className="font-semibold">10% of Gross</span>
                            </div>
                          </div>
                        </div>
                      ) : employee.payrollTrack === 'TRACK_B_CONSULTANT' ? (
                        <div className="text-center py-10 space-y-3">
                          <p className="text-gray-400 text-sm">No fee config set — payroll run will fail for this consultant until it's configured.</p>
                          <Button size="sm" onClick={() => setIsFeeConfigOpen(true)}>Configure Fee Structure</Button>
                        </div>
                      ) : detailLoading && !detail ? (
                        <div className="h-32 rounded-md bg-gray-100 dark:bg-gray-800 animate-pulse" />
                      ) : (
                        <div className="text-center py-10 space-y-3">
                          <p className="text-gray-400 text-sm">No salary set — payroll skips this staff member until one is.</p>
                          <Button size="sm" onClick={() => setEditing({ kind: 'salary' })}>Set Salary</Button>
                        </div>
                      )}

                      {employee.payrollTrack === 'TRACK_B_CONSULTANT' && (
                        <ConsultantFeeConfigForm
                          hrEmployeeId={employee.id}
                          isOpen={isFeeConfigOpen}
                          onClose={() => setIsFeeConfigOpen(false)}
                        />
                      )}
                    </div>
                  )}

                  {/* ── HEALTH TAB ── */}
                  {activeTab === 'health' && editing?.kind === 'vaccination' && (
                    <VaccinationForm employee={employee} hospitalId={hospitalId} onDone={stopEditing} />
                  )}
                  {activeTab === 'health' && editing?.kind === 'needleStick' && (
                    <NeedleStickForm employee={employee} hospitalId={hospitalId} onDone={stopEditing} />
                  )}
                  {activeTab === 'health' && editing?.kind !== 'vaccination' && editing?.kind !== 'needleStick' && (
                    <div className="space-y-3">
                      {employee.vaccinationRecords && employee.vaccinationRecords.length > 0 ? (
                        <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                            <Syringe className="h-3.5 w-3.5" />
                            Vaccination Record
                          </h3>
                          <div className="space-y-2">
                            {employee.vaccinationRecords.map(vac => (
                              <div key={vac.id} className="flex items-center justify-between py-1.5 border-b border-gray-100 dark:border-gray-800 last:border-0">
                                <div>
                                  <div className="text-sm font-medium text-gray-800 dark:text-gray-200">{vac.vaccineName}</div>
                                  <div className="text-xs text-gray-400 dark:text-gray-500">Dose {vac.doseNumber} · {fmtDate(vac.administeredOn)}{vac.batchNumber ? ` · Batch ${vac.batchNumber}` : ''}</div>
                                </div>
                                {vac.nextDueDate && (
                                  <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                                    Due: {fmtDate(vac.nextDueDate, 'MMM yyyy')}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                          <Button variant="outline" size="sm" className="w-full rounded-md text-xs mt-3" onClick={() => setEditing({ kind: 'vaccination' })}>
                            + Record Dose
                          </Button>
                        </div>
                      ) : (
                        <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Vaccination Record</h3>
                          <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4">No vaccination records on file</p>
                          <Button variant="outline" size="sm" className="w-full rounded-md text-xs mt-1" onClick={() => setEditing({ kind: 'vaccination' })}>
                            + Record Dose
                          </Button>
                        </div>
                      )}

                      <div className="rounded-md border border-gray-200 dark:border-gray-800 p-4">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Needle-Stick / Exposure Log
                        </h3>
                        {employee.needleStickLogs && employee.needleStickLogs.length > 0 ? (
                          <div className="space-y-2">
                            {employee.needleStickLogs.map(n => (
                              <div key={n.id} className="py-1.5 border-b border-gray-100 dark:border-gray-800 last:border-0 text-xs">
                                <div className="flex justify-between">
                                  <span className="font-medium text-gray-800 dark:text-gray-200">{fmtDate(n.incidentDate, 'dd MMM yyyy, HH:mm')}</span>
                                  <span className={n.pepStarted ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-gray-500'}>
                                    {n.pepStarted ? `PEP from ${fmtDate(n.pepStartDate)}` : 'No PEP'}
                                  </span>
                                </div>
                                <div className="text-gray-400 mt-0.5">Source: {n.sourcePatientStatus.replace('_', ' ')} · Reported by {n.reportedBy}</div>
                                {n.notes && <div className="text-gray-500 mt-0.5">{n.notes}</div>}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-4">No incident records on file</p>
                        )}
                        <Button variant="outline" size="sm" className="w-full rounded-md text-xs mt-1" onClick={() => setEditing({ kind: 'needleStick' })}>
                          + Log New Incident
                        </Button>
                      </div>
                    </div>
                  )}
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-gray-200 dark:border-gray-800 p-4 flex gap-2 bg-gray-50 dark:bg-gray-900">
              <Button variant="outline" size="sm" className="flex-1 gap-1.5 rounded-md text-xs"
                onClick={() => { setActiveTab('profile'); setEditing({ kind: 'profile' }); }}>
                <Edit className="h-3.5 w-3.5" />
                Edit Profile
              </Button>
              {employee.payrollTrack === 'TRACK_A_SALARIED' && (
                <Button variant="outline" size="sm" className="flex-1 gap-1.5 rounded-md text-xs"
                  onClick={() => { setActiveTab('payroll'); setEditing({ kind: 'salary' }); }}>
                  <IndianRupee className="h-3.5 w-3.5" />
                  {employee.salaryStructure || employee.hasSalaryStructure ? 'Revise Salary' : 'Set Salary'}
                </Button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>, document.body)
  );
};
