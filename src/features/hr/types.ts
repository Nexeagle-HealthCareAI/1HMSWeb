// ─── 1HR Suite — Type Definitions ──────────────────────────────────────────
// Following the same pattern as billing/types.ts in this codebase.

// ─── Enums ─────────────────────────────────────────────────────────────────

export type EmploymentType =
  | 'FULL_TIME_SALARIED'
  | 'VISITING_CONSULTANT'
  | 'CONTRACTUAL'
  | 'INTERN';

export type EmployeeStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE' | 'ON_NOTICE' | 'SUSPENDED' | 'EXITED';

export type ShiftCode = 'SFT_M' | 'SFT_E' | 'SFT_N' | 'SFT_G' | 'SFT_CALL';

export type RosterStatus = 'SCHEDULED' | 'COMPLETED' | 'SWAPPED' | 'ABSENT';

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'ON_LEAVE';

export type PunchSource = 'BIOMETRIC' | 'GEO_MOBILE' | 'MANUAL_OVERRIDE';

export type LeaveType = 'CASUAL' | 'SICK' | 'EARNED' | 'MATERNITY' | 'COMP_OFF' | 'CME';

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export type PayrollRunStatus = 'DRAFT' | 'APPROVED' | 'DISBURSED';

export type PayrollTrack = 'TRACK_A_SALARIED' | 'TRACK_B_CONSULTANT';

export type LicenseAlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';

// ─── Module 1: Employee Vault ───────────────────────────────────────────────

export interface HrEmployee {
  id: string;
  hospitalId: string;
  employeeCode: string; // EMP-2026-0042
  firstName: string;
  lastName: string;
  gender: 'Male' | 'Female' | 'Other';
  /** ISO date, or '' when not given (optional). */
  dob: string;
  bloodGroup?: string;
  contactNumber: string;
  email?: string;
  photoUrl?: string;
  employmentType: EmploymentType;
  departmentId: string;
  departmentName: string;
  designation: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  dateOfJoining: string;
  probationEndDate?: string;
  panNumber: string;
  aadhaarLast4?: string;
  uanNumber?: string;
  esiNumber?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  /** Can sign in to 1HMS. */
  hasLogin?: boolean;
  isActive: boolean;
  status: EmployeeStatus;
  payrollTrack: PayrollTrack;
  createdAt: string;
  // Derived / aggregated
  credentials?: HrEmployeeCredential[];
  vaccinationRecords?: HrVaccinationRecord[];
  needleStickLogs?: HrNeedleStickLog[];
  /** Only filled for people who manage staff records. */
  documents?: HrEmployeeDocument[];
  documentsShown?: boolean;
  salaryStructure?: HrSalaryStructure;
  /** A salary revision dated after today. */
  upcomingSalaryStructure?: HrSalaryStructure;
  consultantFeeConfig?: HrConsultantFeeConfig;
  // From the list row: enough to badge a card without loading the detail.
  hasSalaryStructure?: boolean;
  monthlyGross?: number;
  nextLicenceExpiry?: string;
  // True when PAN and bank number arrive in full (the caller manages payroll); otherwise masked.
  sensitiveShown?: boolean;
}

export interface HrEmployeeCredential {
  id: string;
  employeeId: string;
  councilName: string; // 'NMC', 'Bihar Medical Council', 'State Nursing Council'
  registrationNumber: string;
  qualificationDegree: string; // 'MBBS', 'MD', 'MS', 'DMLT', 'B.Sc Nursing'
  degreeCompletionYear: number;
  licenseValidUntil: string; // ISO date
  documentScanUrl?: string;
  isVerified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  // BLS/ACLS/PALS certifications
  blsExpiryDate?: string;
  aclsExpiryDate?: string;
  palsExpiryDate?: string;
}

export interface HrVaccinationRecord {
  id: string;
  employeeId: string;
  vaccineName: string; // 'Hepatitis B', 'Tetanus Toxoid', 'Typhoid', 'Influenza'
  doseNumber: number;
  administeredOn: string; // ISO date
  nextDueDate?: string;
  batchNumber?: string;
  administeredBy?: string;
}

export interface HrNeedleStickLog {
  id: string;
  employeeId: string;
  incidentDate: string;
  sourcePatientStatus: string; // 'HIV+', 'HBsAg+', 'HCV+', 'Unknown'
  pepStarted: boolean;
  pepStartDate?: string;
  reportedBy: string;
  notes?: string;
}

// ─── Module 2: Rostering & Attendance ──────────────────────────────────────

export interface HrHospitalShift {
  id: string;
  hospitalId: string;
  shiftCode: ShiftCode;
  shiftName: string;
  startTime: string; // 'HH:mm'
  endTime: string;   // 'HH:mm'
  gracePeriodMinutes: number;
  handoverBufferMinutes: number;
  nightAllowanceAmount: number;
  isActive: boolean;
  applicableRoles: string[];
  color: string; // UI color token
}

export interface HrDutyRoster {
  id: string;
  hospitalId: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  departmentName: string;
  shiftId: string;
  shiftCode: ShiftCode;
  shiftName: string;
  rosterDate: string; // ISO date
  isOnCall: boolean;
  wardId?: string;
  wardName?: string;
  status: RosterStatus;
  // Violation flags
  restPeriodViolation?: boolean;
  violationMessage?: string;
}

export interface HrAttendanceLog {
  id: string;
  employeeId: string;
  employeeName: string;
  attendanceDate: string;
  punchIn?: string; // ISO datetime
  punchOut?: string;
  totalHoursWorked?: number;
  overtimeHours: number;
  punchSource: PunchSource;
  status: AttendanceStatus;
  biometricDeviceId?: string;
  geoLocation?: string;
  notes?: string;
}

export interface AttendanceExceptionDto {
  attendanceLogId: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  departmentName: string;
  attendanceDate: string;
  punchIn?: string;
  punchOut?: string;
  exceptionType: 'LATE' | 'MISSING_OUT_PUNCH' | 'MISSING_IN_PUNCH' | 'UNSCHEDULED' | 'ABSENT';
  description: string;
}

// ─── Module 3: Leave & Comp-Off ────────────────────────────────────────────

export interface HrLeaveBalance {
  id: string;
  employeeId: string;
  employeeName: string;
  year: number;
  casualLeaveBalance: number;
  sickLeaveBalance: number;
  earnedLeaveBalance: number;
  compOffBalance: number;
  maternityLeaveBalance: number;
  cmeLeaveBalance: number;
  // Computed usage
  casualLeaveUsed: number;
  sickLeaveUsed: number;
  earnedLeaveUsed: number;
}

export interface HrLeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  departmentName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  approvedById?: string;
  approvedByName?: string;
  approvedAt?: string;
  medicalCertificateUrl?: string;
  rejectionReason?: string;
  createdAt: string;
  /** HR, ADMIN_DOCTOR (an HR manager's own leave) or RECORDED (the Admin doctor's own). */
  decidedBy?: 'HR' | 'ADMIN_DOCTOR' | 'RECORDED';
  /** Whether the viewer may approve or reject this pending request. */
  canDecide?: boolean;
}

// ─── Module 4: Dual-Track Payroll ──────────────────────────────────────────

export interface HrSalaryStructure {
  id: string;
  employeeId: string;
  effectiveFrom: string;
  monthlyGrossCtc: number;
  basicSalary: number;
  hra: number;
  dearnessAllowance: number;
  specialAllowance: number;
  medicalAllowance: number;
  uniformAllowance: number;
  nightShiftAllowanceRate: number; // per night shift
  isPfEligible: boolean;
  isEsiEligible: boolean;
  professionalTax: number; // monthly (state-specific slab)
  taxRegime: 'NEW' | 'OLD';
  annualDeclaredDeductions: number;
  isActive: boolean;
}

// ─── Staff record writes (edit, salary, credentials, health) ─────────────────

export type HrDocumentType =
  | 'AADHAAR' | 'PAN_CARD' | 'APPOINTMENT_LETTER' | 'DEGREE' | 'REGISTRATION' | 'EXPERIENCE' | 'ID_PROOF' | 'OTHER';

export interface HrEmployeeDocument {
  id: string;
  documentType: HrDocumentType;
  title?: string;
  fileName: string;
  contentType?: string;
  sizeBytes: number;
  uploadedAt: string;
  url?: string;
}

export interface UpdateHrEmployeeRequest {
  hospitalId: string;
  firstName: string;
  lastName: string;
  gender: string;
  /** Optional; null clears it. */
  dateOfBirth?: string | null;
  bloodGroup?: string;
  contactNumber: string;
  email?: string;
  employmentType: EmploymentType;
  departmentId: string;
  designation: string;
  reportingManagerId?: string | null;
  dateOfJoining: string;
  probationEndDate?: string | null;
  panNumber?: string;
  uanNumber?: string;
  esiNumber?: string;
  bankName?: string;
  /** Leave empty to keep the stored account number. */
  bankAccountNumber?: string;
  bankIfsc?: string;
  payrollTrack: PayrollTrack;
  status: 'ACTIVE' | 'ON_NOTICE' | 'SUSPENDED' | 'EXITED';
}

export interface SetSalaryStructureRequest {
  hospitalId?: string;
  effectiveFrom: string;
  basicSalary: number;
  hra: number;
  dearnessAllowance: number;
  specialAllowance: number;
  medicalAllowance: number;
  uniformAllowance: number;
  nightShiftAllowanceRate: number;
  isPfEligible: boolean;
  isEsiEligible: boolean;
  professionalTax: number;
  taxRegime: 'NEW' | 'OLD';
  annualDeclaredDeductions: number;
}

export interface SaveCredentialRequest {
  hospitalId?: string;
  councilName: string;
  registrationNumber: string;
  qualificationDegree: string;
  degreeCompletionYear: number;
  licenseValidUntil: string;
  blsExpiryDate?: string | null;
  aclsExpiryDate?: string | null;
  palsExpiryDate?: string | null;
  isVerified: boolean;
}

export interface AddVaccinationRequest {
  hospitalId: string;
  vaccineName: string;
  doseNumber: number;
  administeredOn: string;
  nextDueDate?: string | null;
  batchNumber?: string;
  administeredBy?: string;
}

export interface AddNeedleStickRequest {
  hospitalId: string;
  incidentDateTime: string;
  sourcePatientStatus: string;
  pepStarted: boolean;
  pepStartDate?: string | null;
  reportedBy: string;
  notes?: string;
}

export interface HrStaffRecordResponse {
  success: boolean;
  message?: string;
  id?: string;
}

export interface HrConsultantFeeConfig {
  id: string;
  employeeId: string;
  monthlyRetainer: number;
  opdSharePercent: number;    // e.g. 60 = 60%
  ipdVisitFee: number;        // per IPD round visit
  adminSurcharge: number;
  surgeryShareConfig: SurgeryShareConfig[];
  effectiveFrom: string;
  isActive: boolean;
}

// Shape returned by GET/PUT /hr/consultant-fee-config/{hrEmployeeId}
export interface ConsultantFeeConfigDto {
  hrConsultantFeeConfigId: string;
  hrEmployeeId: string;
  effectiveFrom: string;
  monthlyRetainer: number;
  opdSharePercent: number;
  ipdVisitFee: number;
  adminSurcharge: number;
  surgeryShareConfigJson: string | null;
  isActive: boolean;
}

export interface UpsertConsultantFeeConfigRequest {
  hrEmployeeId: string;
  effectiveFrom: string;
  monthlyRetainer: number;
  opdSharePercent: number;
  ipdVisitFee: number;
  adminSurcharge: number;
  surgeryShareConfigJson: string | null;
}

export interface SurgeryShareConfig {
  packageName: string;
  consultantShare: number; // Amount per case
}

export interface HrPayrollRun {
  id: string;
  hospitalId: string;
  month: number;
  year: number;
  totalGrossDisbursement: number;
  totalNetDisbursement: number;
  totalPfDeducted: number;
  totalEsiDeducted: number;
  totalTdsDeducted: number;
  status: PayrollRunStatus;
  processedById?: string;
  processedAt?: string;
  payslips: HrPayslip[];
}

export interface HrPayslip {
  id: string;
  payrollRunId: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  designation: string;
  departmentName: string;
  payrollTrack: PayrollTrack;
  payslipNumber: string; // PAY-2026-08-0042
  totalDaysInMonth: number;
  payableDays: number;
  overtimeDays: number;
  nightShiftCount: number;
  // Track A: Earnings
  basicEarned: number;
  hraEarned: number;
  allowancesEarned: number;
  overtimeAmount: number;
  incentivesAmount: number; // From OPD/IPD/Surgery share
  // Track B specific
  retainerAmount?: number;
  opdShareAmount?: number;
  ipdVisitAmount?: number;
  surgeryShareAmount?: number;
  // Gross & Deductions
  grossEarnings: number;
  pfEmployee: number;
  esiEmployee: number;
  profTax: number;
  tdsDeducted: number;
  loanInstallment: number;
  totalDeductions: number;
  netSalary: number;
  // Employer contributions
  pfEmployer: number;
  esiEmployer: number;
  // Actions
  pdfUrl?: string;
  isSentWhatsapp: boolean;
  createdAt: string;
}

// ─── Module 5: KPI Dashboard ───────────────────────────────────────────────

export interface HrLicenseAlert {
  employeeId: string;
  employeeName: string;
  credentialType: string;
  expiryDate: string;
  daysUntilExpiry: number;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
}

// Full detail record from GET /hr/license-alerts (one row per expiring document,
// vs. HrLicenseAlert which is the capped preview embedded in the KPI summary).
export interface LicenseAlertDto {
  hrEmployeeId: string;
  employeeName: string;
  designation: string;
  documentName: string;
  expiryDate: string;
  daysLeft: number;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
}

export interface HrKpiSummary {
  totalStaff: number;
  activeOnDutyToday: number;
  absentToday: number;
  nursesOnNightShift: number;
  onCallDoctors: number;
  pendingLeaveApprovals: number;
  currentMonthPayrollTotal: number;
  payrollStatus: 'NOT_RUN' | 'DRAFT' | 'APPROVED' | 'DISBURSED';
  licenseExpiringSoon: HrLicenseAlert[];
}

// ─── Biometric / ZKTeco Webhook ─────────────────────────────────────────────

export interface BiometricPunchWebhookPayload {
  deviceId: string;
  deviceType: 'ZKTECO' | 'MATRIX' | 'ESSL';
  employeeCode: string; // Must match HrEmployee.employeeCode
  punchTime: string; // ISO datetime
  punchType: 'IN' | 'OUT';
  geoLat?: number;
  geoLng?: number;
  verificationMode: 'FINGERPRINT' | 'FACE' | 'CARD' | 'PIN';
}

// ─── Create Employee Request ────────────────────────────────────────────────
// Mirrors CreateHrEmployeeRequestModel.cs -- only these fields are currently
// persisted by the backend. hospitalId is required; userId is stamped
// server-side from the caller's own identity, never sent by the client.

export interface CreateHrEmployeeRequest {
  hospitalId: string;
  firstName: string;
  lastName: string;
  gender: string;
  /** 'yyyy-MM-dd'; optional. */
  dateOfBirth?: string;
  contactNumber: string;
  email?: string;
  employmentType: EmploymentType;
  departmentId: string;
  designation: string;
  dateOfJoining: string; // 'yyyy-MM-dd'
  /** Optional. */
  panNumber?: string;
  payrollTrack: PayrollTrack;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bloodGroup?: string;
  reportingManagerId?: string;
  probationEndDate?: string;
  uanNumber?: string;
  esiNumber?: string;
  /** Opening salary; needs payroll permission. */
  salary?: SetSalaryStructureRequest;
  /** First registration / licence. */
  credential?: SaveCredentialRequest;
}

// ─── Filter/Pagination Helpers ─────────────────────────────────────────────

export interface EmployeeFilters {
  hospitalId?: string;
  search?: string;
  departmentId?: string;
  employmentType?: EmploymentType;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
}

export interface RosterFilters {
  departmentId?: string;
  from: string;
  to: string;
  wardId?: string;
}

export interface LeaveFilters {
  status?: LeaveStatus;
  leaveType?: LeaveType;
  from?: string;
  to?: string;
  employeeId?: string;
}

// ─── Module 4: Payroll Batch ────────────────────────────────────────────────

export interface RunMonthlyPayrollResponseModel {
  success: boolean;
  message: string;
  hrPayrollRunId?: string;
  payslipsGenerated?: number;
  totalNetDisbursement?: number;
  errors?: string[];
}

export interface HrPayslipDto {
  hrPayslipId: string;
  payslipNumber: string;
  employeeName: string;
  employeeCode: string;
  departmentName: string;
  designation: string;
  payrollTrack: string;
  panNumber: string;
  uanNumber?: string;
  bankName?: string;
  bankAccountNumber?: string;
  
  totalDaysInMonth: number;
  payableDays: number;
  overtimeDays: number;
  nightShiftCount: number;
  
  basicEarned: number;
  hraEarned: number;
  allowancesEarned: number;
  overtimeAmount: number;
  nightAllowanceAmount: number;
  incentivesAmount: number;
  retainerAmount: number;
  opdShareAmount: number;
  ipdVisitAmount: number;
  surgeryShareAmount: number;
  grossEarnings: number;
  
  pfEmployee: number;
  esiEmployee: number;
  profTax: number;
  tdsDeducted: number;
  loanInstallment: number;
  totalDeductions: number;
  
  netSalary: number;
}

export interface GetPayslipsByRunResponseModel {
  payslips: HrPayslipDto[];
}

export interface DispatchPayslipsResponseModel {
  success: boolean;
  message: string;
  dispatchedCount: number;
}



// ─── Biometric attendance devices ───────────────────────────────────────────

export interface BiometricDevice {
  hrBiometricDeviceId: string;
  name: string;
  serialNumber: string;
  vendor: string;
  model?: string | null;
  location?: string | null;
  isActive: boolean;
  /** UTC, but serialised without a "Z" — parse with asUtc() before showing it. */
  lastSeenAt?: string | null;
  lastSeenIp?: string | null;
  /** The device's own wall-clock time for its newest scan (no timezone). */
  lastPunchTime?: string | null;
  /** Heard from within the last 10 minutes (decided server-side). */
  isOnline: boolean;
}

/** A PIN that has scanned at a device but isn't linked to an employee yet. */
export interface UnmappedDeviceUser {
  deviceUserId: string;
  scanCount: number;
  firstSeen: string;
  lastSeen: string;
}

/** An employee <-> device PIN link that already exists. */
export interface EmployeeDeviceLink {
  hrEmployeeId: string;
  employeeCode: string;
  employeeName: string;
  deviceUserId: string;
}

export interface RegisterBiometricDeviceRequest {
  hospitalId: string;
  name: string;
  serialNumber: string;
  model?: string;
  location?: string;
}

export interface RegisterBiometricDeviceResponse {
  success: boolean;
  message?: string;
  device?: BiometricDevice;
  /** Shown exactly once, here. Only its hash is stored server-side. */
  token?: string;
}

export interface RotateBiometricDeviceTokenResponse {
  success: boolean;
  message?: string;
  token?: string;
}

export interface MapDeviceUserResponse {
  success: boolean;
  message?: string;
  attendanceDaysUpdated: number;
}

// ─── Manual attendance override ─────────────────────────────────────────────

/** PRESENT | LATE | HALF_DAY | ABSENT | ON_LEAVE */
export type AttendanceOverrideStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'ON_LEAVE';

export interface SetAttendanceOverrideRequest {
  employeeId: string;
  /** ISO date, e.g. "2026-08-10" */
  attendanceDate: string;
  status: AttendanceOverrideStatus;
  /** Full ISO datetime. Omit to leave an existing punch time untouched. */
  punchIn?: string;
  punchOut?: string;
  notes?: string;
  reason: string;
}

export interface SetAttendanceOverrideResponse {
  success: boolean;
  message?: string;
  attendanceLogId?: string;
}
