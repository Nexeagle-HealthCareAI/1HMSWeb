// ─── 1HR Suite — API Hooks + Endpoint Definitions ────────────────────────────
// Follows the same React Query pattern used in the rest of easyHMSWeb.
// Mock data is used when the backend endpoint is not yet available.

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { isAxiosError } from 'axios';
import { apiClient } from '@/services/axiosClient';
// No mock data needed, everything is wired to the backend API
import type {
  HrEmployee,
  EmployeeFilters,
  CreateHrEmployeeRequest,
  HrLeaveRequest,
  HrLeaveBalance,
  HrPayrollRun,
  HrKpiSummary,
  HrAttendanceLog,
  HrHospitalShift,
  HrDutyRoster,
  LeaveStatus,
  AttendanceExceptionDto,
  BiometricDevice,
  UnmappedDeviceUser,
  EmployeeDeviceLink,
  RegisterBiometricDeviceRequest,
  RegisterBiometricDeviceResponse,
  RotateBiometricDeviceTokenResponse,
  MapDeviceUserResponse,
  SetAttendanceOverrideRequest,
  SetAttendanceOverrideResponse,
  RunMonthlyPayrollResponseModel,
  GetPayslipsByRunResponseModel,
  DispatchPayslipsResponseModel,
  LicenseAlertDto,
  ConsultantFeeConfigDto,
  UpsertConsultantFeeConfigRequest,
  UpdateHrEmployeeRequest,
  SetSalaryStructureRequest,
  SaveCredentialRequest,
  AddVaccinationRequest,
  AddNeedleStickRequest,
  HrStaffRecordResponse,
  HrSalaryStructure,
  HrEmployeeCredential,
  HrVaccinationRecord,
  HrNeedleStickLog,
  HrEmployeeDocument,
  HrDocumentType,
} from './types';

// The old fetch()-based implementation threw new Error(body.message) on failure, so components
// like PayrollWizard's runError.message expect the backend's actual message. Axios errors carry
// that in error.response.data.message instead -- this keeps the same error.message contract for
// every mutation caller without touching each consuming component.
async function unwrapMutationError<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isAxiosError(err)) {
      const apiMessage = (err.response?.data as { message?: string } | undefined)?.message;
      if (apiMessage) throw new Error(apiMessage);
    }
    throw err;
  }
}

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const HR_QUERY_KEYS = {
  kpi: (hospitalId: string) => ['hr', 'kpi', hospitalId] as const,
  employees: (filters: EmployeeFilters) => ['hr', 'employees', filters] as const,
  employee: (id: string) => ['hr', 'employee', id] as const,
  leaveRequests: (hospitalId: string) => ['hr', 'leave-requests', hospitalId] as const,
  leaveBalance: (employeeId: string) => ['hr', 'leave-balance', employeeId] as const,
  payrollRun: (hospitalId: string, month: number, year: number) => ['hr', 'payroll-run', hospitalId, month, year] as const,
  attendance: (hospitalId: string, date: string) => ['hr', 'attendance', hospitalId, date] as const,
  shifts: (hospitalId: string) => ['hr', 'shifts', hospitalId] as const,
  roster: (hospitalId: string, startDate: Date, endDate: Date) => ['hr', 'roster', hospitalId, startDate.toISOString(), endDate.toISOString()] as const,
  attendanceExceptions: (hospitalId: string, startDate: string, endDate: string) => ['hr', 'attendance-exceptions', hospitalId, startDate, endDate] as const,
  licenseAlerts: (hospitalId: string) => ['hr', 'license-alerts', hospitalId] as const,
};

// ─── KPI Summary ─────────────────────────────────────────────────────────────

export function useHrKpi(hospitalId: string) {
  return useQuery<HrKpiSummary>({
    queryKey: HR_QUERY_KEYS.kpi(hospitalId),
    queryFn: () => apiClient.get(`/api/v1/hr/kpi-summary?hospitalId=${hospitalId}`),
    staleTime: 30_000,
    enabled: !!hospitalId,
  });
}

// ─── License Alerts ──────────────────────────────────────────────────────────

export function useLicenseAlerts(hospitalId: string) {
  return useQuery<LicenseAlertDto[]>({
    queryKey: HR_QUERY_KEYS.licenseAlerts(hospitalId),
    queryFn: async () => {
      const data = await apiClient.get<{ alerts: LicenseAlertDto[] }>(`/api/v1/hr/license-alerts?hospitalId=${hospitalId}`);
      return data.alerts || [];
    },
    staleTime: 60_000,
    enabled: !!hospitalId,
  });
}

// ─── Employees ────────────────────────────────────────────────────────────────

// The API names the id hrEmployeeId and the birth date dateOfBirth, sends gender as typed
// (FEMALE, Female) and nests salary, credentials and health records under their own ids.
// Every screen reads HrEmployee, so the API shape is converted here, once.
type Raw = Record<string, any>;
const titleCase = (v?: string) => (v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase() : v);

export function toHrEmployee(r: Raw): HrEmployee {
  const id = String(r.hrEmployeeId ?? r.id ?? '');
  const salary: HrSalaryStructure | undefined = r.salaryStructure
    ? { ...r.salaryStructure, employeeId: id, isActive: true }
    : undefined;
  return {
    id,
    hospitalId: r.hospitalId,
    employeeCode: r.employeeCode ?? '',
    firstName: r.firstName ?? '',
    lastName: r.lastName ?? '',
    gender: (titleCase(r.gender) ?? 'Other') as HrEmployee['gender'],
    dob: r.dateOfBirth ?? r.dob ?? '',
    bloodGroup: r.bloodGroup ?? undefined,
    contactNumber: r.contactNumber ?? '',
    email: r.email ?? undefined,
    photoUrl: r.photoUrl ?? undefined,
    employmentType: r.employmentType,
    departmentId: r.departmentId,
    departmentName: r.departmentName ?? '',
    designation: r.designation ?? '',
    reportingManagerId: r.reportingManagerId ?? undefined,
    reportingManagerName: r.reportingManagerName ?? undefined,
    dateOfJoining: r.dateOfJoining ?? '',
    probationEndDate: r.probationEndDate ?? undefined,
    panNumber: r.panNumber ?? '',
    uanNumber: r.uanNumber ?? undefined,
    esiNumber: r.esiNumber ?? undefined,
    bankName: r.bankName ?? undefined,
    bankAccountNumber: r.bankAccountNumber ?? undefined,
    bankIfsc: r.bankIfsc ?? undefined,
    isActive: r.isActive ?? true,
    hasLogin: r.hasLogin,
    status: (r.status ?? 'ACTIVE') as HrEmployee['status'],
    payrollTrack: r.payrollTrack,
    createdAt: r.createdAt ?? '',
    hasSalaryStructure: r.hasSalaryStructure ?? !!salary,
    monthlyGross: r.monthlyGross ?? salary?.monthlyGrossCtc,
    nextLicenceExpiry: r.nextLicenceExpiry ?? undefined,
    sensitiveShown: r.sensitiveShown ?? false,
    documentsShown: r.documentsShown ?? false,
    documents: Array.isArray(r.documents)
      ? r.documents.map((d: Raw): HrEmployeeDocument => ({ ...d, id: String(d.id) } as HrEmployeeDocument))
      : undefined,
    salaryStructure: salary,
    upcomingSalaryStructure: r.upcomingSalaryStructure
      ? { ...r.upcomingSalaryStructure, employeeId: id, isActive: false }
      : undefined,
    credentials: Array.isArray(r.credentials)
      ? r.credentials.map((c: Raw): HrEmployeeCredential => ({ ...c, id: String(c.id), employeeId: id } as HrEmployeeCredential))
      : undefined,
    vaccinationRecords: Array.isArray(r.vaccinationRecords)
      ? r.vaccinationRecords.map((v: Raw): HrVaccinationRecord => ({ ...v, id: String(v.id), employeeId: id } as HrVaccinationRecord))
      : undefined,
    needleStickLogs: Array.isArray(r.needleStickLogs)
      ? r.needleStickLogs.map((n: Raw): HrNeedleStickLog => ({
          id: String(n.id), employeeId: id, incidentDate: n.incidentDateTime, sourcePatientStatus: n.sourcePatientStatus ?? '',
          pepStarted: !!n.pepStarted, pepStartDate: n.pepStartDate ?? undefined, reportedBy: n.reportedBy ?? '', notes: n.notes ?? undefined,
        }))
      : undefined,
  };
}

export function useHrEmployees(filters: EmployeeFilters = {}) {
  return useQuery<HrEmployee[]>({
    queryKey: HR_QUERY_KEYS.employees(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.hospitalId) params.append('hospitalId', filters.hospitalId);
      if (filters.search) params.append('searchQuery', filters.search);
      if (filters.employmentType) params.append('employmentType', filters.employmentType);
      if (filters.isActive !== undefined) params.append('isActive', filters.isActive.toString());
      if (filters.departmentId) params.append('departmentId', filters.departmentId);
      // The API pages at 20 by default and this hook never asked for more, so every hospital with more
      // than 20 staff silently saw only the first 20. Ask for a full page until real paging is added.
      params.append('take', '500');

      const data = await apiClient.get<{ employees: Raw[] }>(`/api/v1/hr/employees?${params.toString()}`);
      return (data.employees || []).map(toHrEmployee);
    },
    staleTime: 60_000,
  });
}

/** One staff member with salary, credentials and health records. */
export function useHrEmployee(id: string, hospitalId: string) {
  return useQuery<HrEmployee | undefined>({
    queryKey: HR_QUERY_KEYS.employee(id),
    queryFn: async () => {
      const data = await apiClient.get<{ employee?: Raw }>(`/api/v1/hr/employees/${id}?hospitalId=${hospitalId}`);
      return data.employee ? toHrEmployee(data.employee) : undefined;
    },
    enabled: !!id && !!hospitalId,
  });
}

function useStaffRecordMutation<TVars>(request: (vars: TVars) => Promise<HrStaffRecordResponse>, employeeId: string) {
  const qc = useQueryClient();
  return useMutation<HrStaffRecordResponse, Error, TVars>({
    mutationFn: vars => unwrapMutationError(() => request(vars)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: HR_QUERY_KEYS.employee(employeeId) });
      qc.invalidateQueries({ queryKey: ['hr', 'employees'] });
      qc.invalidateQueries({ queryKey: ['hr', 'kpi'] });
      qc.invalidateQueries({ queryKey: ['hr', 'license-alerts'] });
    },
  });
}

export const useUpdateEmployee = (employeeId: string) =>
  useStaffRecordMutation<UpdateHrEmployeeRequest>(body => apiClient.put(`/api/v1/hr/employees/${employeeId}`, body), employeeId);

export const useSetSalaryStructure = (employeeId: string, hospitalId: string) =>
  useStaffRecordMutation<SetSalaryStructureRequest>(
    body => apiClient.put(`/api/v1/hr/employees/${employeeId}/salary-structure`, { ...body, hospitalId }), employeeId);

export const useSaveCredential = (employeeId: string, hospitalId: string) =>
  useStaffRecordMutation<SaveCredentialRequest & { credentialId?: string }>(({ credentialId, ...body }) =>
    credentialId
      ? apiClient.put(`/api/v1/hr/employees/${employeeId}/credentials/${credentialId}`, { ...body, hospitalId })
      : apiClient.post(`/api/v1/hr/employees/${employeeId}/credentials`, { ...body, hospitalId }), employeeId);

export const useAddVaccination = (employeeId: string) =>
  useStaffRecordMutation<AddVaccinationRequest>(body => apiClient.post(`/api/v1/hr/employees/${employeeId}/vaccinations`, body), employeeId);

export const useAddNeedleStick = (employeeId: string) =>
  useStaffRecordMutation<AddNeedleStickRequest>(body => apiClient.post(`/api/v1/hr/employees/${employeeId}/needle-sticks`, body), employeeId);

// ─── Leave Requests ───────────────────────────────────────────────────────────

export function useLeaveRequests(hospitalId: string) {
  return useQuery<HrLeaveRequest[]>({
    queryKey: HR_QUERY_KEYS.leaveRequests(hospitalId),
    queryFn: async () => {
      const data = await apiClient.get<{ leaveRequests: HrLeaveRequest[] }>(`/api/v1/hr/leave-requests?hospitalId=${hospitalId}`);
      return data.leaveRequests || [];
    },
    staleTime: 30_000,
  });
}

export function useLeaveBalance(employeeId: string) {
  return useQuery<HrLeaveBalance | undefined>({
    queryKey: HR_QUERY_KEYS.leaveBalance(employeeId),
    queryFn: async () => {
      const data = await apiClient.get<{ leaveBalance: HrLeaveBalance | null }>(`/api/v1/hr/leave-balances?employeeId=${employeeId}`);
      return data.leaveBalance || undefined;
    },
    enabled: !!employeeId,
  });
}

export function useDecideLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ leaveId, status, reason }: { leaveId: string; status: LeaveStatus; reason?: string }) =>
      unwrapMutationError(() => apiClient.put(`/api/v1/hr/leave-requests/${leaveId}/status`, { status, reason })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'leave-requests'] });
      qc.invalidateQueries({ queryKey: ['hr', 'leave-balance'] });
      qc.invalidateQueries({ queryKey: ['hr', 'kpi'] });
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
    },
  });
}

export interface ApplyLeaveRequest {
  hospitalId: string;
  hrEmployeeId: string;
  leaveType: 'CASUAL' | 'SICK' | 'EARNED' | 'COMP_OFF' | 'MATERNITY' | 'CME';
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  reason: string;
}

export function useApplyLeave() {
  const qc = useQueryClient();
  return useMutation<{ success: boolean; message?: string; totalDays: number; balanceAfter?: number }, Error, ApplyLeaveRequest>({
    mutationFn: body => unwrapMutationError(() => apiClient.post('/api/v1/hr/leave-requests', body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      qc.invalidateQueries({ queryKey: ['hr', 'leave-requests'] });
      qc.invalidateQueries({ queryKey: ['hr', 'kpi'] });
    },
  });
}

/** One staff member's leave balance for a year (the opening entitlement until a leave is approved). */
export function useStaffLeaveBalance(employeeId: string, hospitalId: string, year: number) {
  return useQuery<HrLeaveBalance | undefined>({
    queryKey: [...HR_QUERY_KEYS.leaveBalance(employeeId), year],
    queryFn: async () => {
      const data = await apiClient.get<{ leaveBalance: HrLeaveBalance | null }>(
        `/api/v1/hr/leave-balances?employeeId=${employeeId}&year=${year}&hospitalId=${hospitalId}`);
      return data.leaveBalance || undefined;
    },
    enabled: !!employeeId && !!hospitalId,
  });
}

// ─── Payroll ─────────────────────────────────────────────────────────────────

export function useGetPayrollRun(hospitalId: string, month: number, year: number) {
  return useQuery<HrPayrollRun>({
    queryKey: HR_QUERY_KEYS.payrollRun(hospitalId, month, year),
    queryFn: async () => {
      const data = await apiClient.get<{ payrollRuns: HrPayrollRun[] }>(`/api/v1/hr/payroll/run?hospitalId=${hospitalId}&month=${month}&year=${year}`);
      return data.payrollRuns[0] || null;
    },
    enabled: !!hospitalId && !!month && !!year,
  });
}

// Duplicate payroll hooks removed - see useRunPayroll and useDispatchPayslips at the bottom

// ─── Attendance ───────────────────────────────────────────────────────────────

export function useGetAttendanceToday(hospitalId: string, date: Date = new Date()) {
  const dateStr = format(date, 'yyyy-MM-dd');
  return useQuery<HrAttendanceLog[]>({
    queryKey: HR_QUERY_KEYS.attendance(hospitalId, dateStr),
    queryFn: async () => {
      const data = await apiClient.get<{ attendanceLogs: HrAttendanceLog[] }>(`/api/v1/hr/attendance-today?hospitalId=${hospitalId}&date=${dateStr}`);
      return data.attendanceLogs || [];
    },
    staleTime: 60_000,
    enabled: !!hospitalId,
  });
}

export function useAttendanceExceptions(hospitalId: string, startDate: string, endDate: string) {
  return useQuery<AttendanceExceptionDto[]>({
    queryKey: HR_QUERY_KEYS.attendanceExceptions(hospitalId, startDate, endDate),
    queryFn: async () => {
      const data = await apiClient.get<{ exceptions: AttendanceExceptionDto[] }>(`/api/v1/hr/attendance/exceptions?hospitalId=${hospitalId}&startDate=${startDate}&endDate=${endDate}`);
      return data.exceptions || [];
    },
    staleTime: 30_000,
  });
}

// ─── Shifts ───────────────────────────────────────────────────────────────────

export function useHospitalShifts(hospitalId: string) {
  return useQuery<HrHospitalShift[]>({
    queryKey: HR_QUERY_KEYS.shifts(hospitalId),
    queryFn: async () => {
      // The API sends hrHospitalShiftId and times as "HH:mm:ss".
      const data = await apiClient.get<{ shifts: Raw[] }>(`/api/v1/hr/shifts?hospitalId=${hospitalId}`);
      return (data.shifts || []).map((s): HrHospitalShift => ({
        ...(s as HrHospitalShift),
        id: String(s.hrHospitalShiftId ?? s.id),
        startTime: String(s.startTime ?? '').slice(0, 5),
        endTime: String(s.endTime ?? '').slice(0, 5),
        applicableRoles: [],
        color: '',
      }));
    },
    staleTime: 300_000,
  });
}

// ─── Roster ───────────────────────────────────────────────────────────────────

export function useDutyRoster(hospitalId: string, startDate: Date, endDate: Date) {
  return useQuery<HrDutyRoster[]>({
    queryKey: HR_QUERY_KEYS.roster(hospitalId, startDate, endDate),
    queryFn: async () => {
      const start = format(startDate, 'yyyy-MM-dd');
      const end = format(endDate, 'yyyy-MM-dd');
      const data = await apiClient.get<{ rosters: Raw[] }>(`/api/v1/hr/rosters?hospitalId=${hospitalId}&startDate=${start}&endDate=${end}`);
      return (data.rosters || []).map((r): HrDutyRoster => ({ ...(r as HrDutyRoster), id: String(r.hrDutyRosterId ?? r.id) }));
    },
    staleTime: 60_000,
  });
}

export interface SaveShiftRequest {
  hospitalId: string;
  shiftCode: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  gracePeriodMinutes: number;
  handoverBufferMinutes: number;
  nightAllowanceAmount: number;
  calloutFeeAmount: number;
  isActive: boolean;
}

export interface RosterResult { success: boolean; message?: string; id?: string; count: number; warnings: string[] }

function useRosterMutation<TVars>(request: (vars: TVars) => Promise<RosterResult>) {
  const qc = useQueryClient();
  return useMutation<RosterResult, Error, TVars>({
    mutationFn: vars => unwrapMutationError(() => request(vars)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'roster'] });
      qc.invalidateQueries({ queryKey: ['hr', 'shifts'] });
      qc.invalidateQueries({ queryKey: ['hr', 'kpi'] });
    },
  });
}

export const useSaveShift = () =>
  useRosterMutation<SaveShiftRequest & { shiftId?: string }>(({ shiftId, ...body }) =>
    shiftId ? apiClient.put(`/api/v1/hr/shifts/${shiftId}`, body) : apiClient.post('/api/v1/hr/shifts', body));

export const useAssignRoster = () =>
  useRosterMutation<{ hospitalId: string; hrEmployeeId: string; hrHospitalShiftId: string; dates: string[]; isOnCall: boolean }>(body =>
    apiClient.post('/api/v1/hr/rosters', body));

export const useRemoveRoster = () =>
  useRosterMutation<{ hospitalId: string; rosterId: string }>(({ hospitalId, rosterId }) =>
    apiClient.delete(`/api/v1/hr/rosters/${rosterId}?hospitalId=${hospitalId}`));

// ─── Create / Update Employee ─────────────────────────────────────────────────

export function useCreateEmployee() {
  const qc = useQueryClient();
  return useMutation<{ hrEmployeeId?: string; success?: boolean; message?: string }, Error, CreateHrEmployeeRequest>({
    mutationFn: (data: CreateHrEmployeeRequest) => unwrapMutationError(() => apiClient.post('/api/v1/hr/employees', data)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'employees'] });
      qc.invalidateQueries({ queryKey: ['hr', 'kpi'] });
      // The header count is read once more shortly after, in case the first read raced the save.
      setTimeout(() => qc.invalidateQueries({ queryKey: ['hr', 'kpi'] }), 1500);
    },
  });
}

// ─── Staff photo and documents ───────────────────────────────────────────────

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

function useStaffFileMutation<V>(employeeId: string, fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: V) => unwrapMutationError(() => fn(v)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'employee', employeeId] });
      qc.invalidateQueries({ queryKey: ['hr', 'employees'] });
    },
  });
}

export function useUploadEmployeePhoto(employeeId: string, hospitalId: string) {
  return useStaffFileMutation<File>(employeeId, file => {
    const form = new FormData();
    form.append('file', file);
    return apiClient.post(`/api/v1/hr/employees/${employeeId}/photo?hospitalId=${hospitalId}`, form, multipart);
  });
}

export function useRemoveEmployeePhoto(employeeId: string, hospitalId: string) {
  return useStaffFileMutation<void>(employeeId, () =>
    apiClient.delete(`/api/v1/hr/employees/${employeeId}/photo?hospitalId=${hospitalId}`));
}

export function useAddEmployeeDocument(employeeId: string, hospitalId: string) {
  return useStaffFileMutation<{ file: File; documentType: HrDocumentType; title?: string }>(employeeId, ({ file, documentType, title }) => {
    const form = new FormData();
    form.append('file', file);
    form.append('documentType', documentType);
    if (title) form.append('title', title);
    return apiClient.post(`/api/v1/hr/employees/${employeeId}/documents?hospitalId=${hospitalId}`, form, multipart);
  });
}

export function useRemoveEmployeeDocument(employeeId: string, hospitalId: string) {
  return useStaffFileMutation<string>(employeeId, documentId =>
    apiClient.delete(`/api/v1/hr/employees/${employeeId}/documents/${documentId}?hospitalId=${hospitalId}`));
}

/** Upload a photo for a staff member just created (the Add Staff form has no id until it is saved). */
export const uploadEmployeePhoto = (employeeId: string, hospitalId: string, file: File) => {
  const form = new FormData();
  form.append('file', file);
  return unwrapMutationError(() => apiClient.post(`/api/v1/hr/employees/${employeeId}/photo?hospitalId=${hospitalId}`, form, multipart));
};

// ─── Module 4: Payroll ────────────────────────────────────────────────────────

export function useRunPayroll() {
  return useMutation<RunMonthlyPayrollResponseModel, Error, { hospitalId: string, month: number, year: number }>({
    mutationFn: ({ hospitalId, month, year }) =>
      unwrapMutationError(() => apiClient.post(`/api/v1/hr/payroll/run?hospitalId=${hospitalId}&month=${month}&year=${year}`)),
  });
}

export const downloadBankExport = (hrPayrollRunId: string, format: string) =>
  unwrapMutationError(() => apiClient.download(
    `/api/v1/hr/payroll/export-bank?hrPayrollRunId=${hrPayrollRunId}&format=${format}`,
    `Payroll_${format}_${new Date().getTime()}.csv`
  ));

export function useGetPayslipsByRun(hrPayrollRunId: string | null) {
  return useQuery<GetPayslipsByRunResponseModel, Error>({
    queryKey: ['hr', 'payroll', hrPayrollRunId, 'payslips'],
    queryFn: () => apiClient.get(`/api/v1/hr/payroll/${hrPayrollRunId}/payslips`),
    enabled: !!hrPayrollRunId
  });
}

export function useDispatchPayslips() {
  return useMutation<DispatchPayslipsResponseModel, Error, string>({
    mutationFn: (hrPayrollRunId: string) => unwrapMutationError(() => apiClient.post(`/api/v1/hr/payroll/${hrPayrollRunId}/dispatch`)),
  });
}

// ─── Biometric attendance devices ───────────────────────────────────────────

export const BIOMETRIC_QUERY_KEYS = {
  devices: (hospitalId: string) => ['hr', 'biometric', 'devices', hospitalId] as const,
  unmapped: (hospitalId: string) => ['hr', 'biometric', 'unmapped', hospitalId] as const,
  links: (hospitalId: string) => ['hr', 'biometric', 'links', hospitalId] as const,
};

export function useBiometricDevices(hospitalId: string) {
  return useQuery<BiometricDevice[]>({
    queryKey: BIOMETRIC_QUERY_KEYS.devices(hospitalId),
    queryFn: async () => {
      const data = await apiClient.get<{ devices: BiometricDevice[] }>(`/api/v1/hr/biometric/devices?hospitalId=${hospitalId}`);
      return data.devices || [];
    },
    // The online/offline badge is the whole point of this list, so keep it fresh.
    refetchInterval: 30_000,
    enabled: !!hospitalId,
  });
}

export function useUnmappedDeviceUsers(hospitalId: string) {
  return useQuery<UnmappedDeviceUser[]>({
    queryKey: BIOMETRIC_QUERY_KEYS.unmapped(hospitalId),
    queryFn: async () => {
      const data = await apiClient.get<{ users: UnmappedDeviceUser[] }>(`/api/v1/hr/biometric/unmapped?hospitalId=${hospitalId}`);
      return data.users || [];
    },
    refetchInterval: 30_000,
    enabled: !!hospitalId,
  });
}

export function useEmployeeDeviceLinks(hospitalId: string) {
  return useQuery<EmployeeDeviceLink[]>({
    queryKey: BIOMETRIC_QUERY_KEYS.links(hospitalId),
    queryFn: async () => {
      const data = await apiClient.get<{ links: EmployeeDeviceLink[] }>(`/api/v1/hr/biometric/device-users?hospitalId=${hospitalId}`);
      return data.links || [];
    },
    enabled: !!hospitalId,
  });
}

export function useRegisterBiometricDevice() {
  const qc = useQueryClient();
  return useMutation<RegisterBiometricDeviceResponse, Error, RegisterBiometricDeviceRequest>({
    mutationFn: (data) => unwrapMutationError(() => apiClient.post('/api/v1/hr/biometric/devices', data)),
    onSuccess: (_res, vars) => qc.invalidateQueries({ queryKey: BIOMETRIC_QUERY_KEYS.devices(vars.hospitalId) }),
  });
}

export function useSetBiometricDeviceActive(hospitalId: string) {
  const qc = useQueryClient();
  return useMutation<{ success: boolean; message?: string }, Error, { deviceId: string; isActive: boolean }>({
    mutationFn: ({ deviceId, isActive }) =>
      unwrapMutationError(() => apiClient.put(`/api/v1/hr/biometric/devices/${deviceId}/active`, { isActive })),
    onSuccess: () => qc.invalidateQueries({ queryKey: BIOMETRIC_QUERY_KEYS.devices(hospitalId) }),
  });
}

export function useRotateBiometricDeviceToken() {
  return useMutation<RotateBiometricDeviceTokenResponse, Error, string>({
    mutationFn: (deviceId) =>
      unwrapMutationError(() => apiClient.post(`/api/v1/hr/biometric/devices/${deviceId}/rotate-token`)),
  });
}

export function useMapDeviceUser(hospitalId: string) {
  const qc = useQueryClient();
  return useMutation<MapDeviceUserResponse, Error, { employeeId: string; deviceUserId: string }>({
    mutationFn: ({ employeeId, deviceUserId }) =>
      unwrapMutationError(() => apiClient.put(`/api/v1/hr/biometric/employees/${employeeId}/device-user`, { deviceUserId })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: BIOMETRIC_QUERY_KEYS.unmapped(hospitalId) });
      qc.invalidateQueries({ queryKey: BIOMETRIC_QUERY_KEYS.links(hospitalId) });
      // Linking a PIN can build attendance from scans that were waiting for it.
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      qc.invalidateQueries({ queryKey: ['hr', 'attendance-exceptions'] });
    },
  });
}

export function useUnmapDeviceUser(hospitalId: string) {
  const qc = useQueryClient();
  return useMutation<{ success: boolean; message?: string }, Error, string>({
    mutationFn: (employeeId) =>
      unwrapMutationError(() => apiClient.delete(`/api/v1/hr/biometric/employees/${employeeId}/device-user`)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: BIOMETRIC_QUERY_KEYS.links(hospitalId) });
      qc.invalidateQueries({ queryKey: BIOMETRIC_QUERY_KEYS.unmapped(hospitalId) });
    },
  });
}

// ─── Manual attendance override ─────────────────────────────────────────────

// ─── Consultant Fee Config (Track B payroll) ────────────────────────────────

export function useConsultantFeeConfig(hrEmployeeId: string) {
  return useQuery<ConsultantFeeConfigDto | null>({
    queryKey: ['hr', 'consultant-fee-config', hrEmployeeId],
    queryFn: async () => {
      const data = await apiClient.get<{ feeConfig: ConsultantFeeConfigDto | null }>(`/api/v1/hr/consultant-fee-config/${hrEmployeeId}`);
      return data.feeConfig;
    },
    enabled: !!hrEmployeeId,
  });
}

export function useUpsertConsultantFeeConfig() {
  const qc = useQueryClient();
  return useMutation<{ isSuccess: boolean; message?: string }, Error, UpsertConsultantFeeConfigRequest>({
    mutationFn: ({ hrEmployeeId, ...body }) =>
      unwrapMutationError(() => apiClient.put(`/api/v1/hr/consultant-fee-config/${hrEmployeeId}`, body)),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['hr', 'consultant-fee-config', vars.hrEmployeeId] });
    },
  });
}

export function useSetAttendanceOverride() {
  const qc = useQueryClient();
  return useMutation<SetAttendanceOverrideResponse, Error, SetAttendanceOverrideRequest>({
    mutationFn: ({ employeeId, ...body }) =>
      unwrapMutationError(() => apiClient.put(`/api/v1/hr/attendance/${employeeId}/override`, body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'attendance-exceptions'] });
      qc.invalidateQueries({ queryKey: ['hr', 'attendance'] });
      qc.invalidateQueries({ queryKey: ['hr', 'kpi'] });
    },
  });
}
