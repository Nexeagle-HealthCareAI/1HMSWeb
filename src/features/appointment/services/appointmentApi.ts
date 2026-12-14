import { apiClient, ApiResponse, PaginatedResponse } from '@/services/axiosClient';
import { useAuthStore } from '@/store/authStore';
import { API_ENDPOINTS } from '@/app/api';

// Utility function to generate unique patient ID
export const generatePatientId = (): string => {
  const randomDigits = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
  return `PTID${randomDigits}`;
};

// Types
export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  date: string;
  time: string;
  status: 'scheduled' | 'confirmed' | 'cancelled' | 'completed' | 'no-show' | 'rescheduled';
  type: 'consultation' | 'follow-up' | 'emergency' | 'surgery';
  priority: 'low' | 'medium' | 'high';
  notes?: string;
  follow_up_required: boolean;
  follow_up_date?: string;
  created_at: string;
  updated_at: string;
  patient?: Patient;
  doctor?: Doctor;
}

export interface CreateAppointmentRequest {
  patient_id: string;
  doctor_id: string;
  date: string;
  time: string;
  type: 'consultation' | 'follow-up' | 'emergency' | 'surgery';
  priority?: 'low' | 'medium' | 'high';
  notes?: string;
  follow_up_required?: boolean;
  follow_up_date?: string;
}

export interface UpdateAppointmentRequest {
  date?: string;
  time?: string;
  status?: 'scheduled' | 'confirmed' | 'cancelled' | 'completed' | 'no-show' | 'rescheduled';
  type?: 'consultation' | 'follow-up' | 'emergency' | 'surgery';
  priority?: 'low' | 'medium' | 'high';
  notes?: string;
  follow_up_required?: boolean;
  follow_up_date?: string;
}

export interface AppointmentFilters {
  date?: string;
  doctor_id?: string;
  patient_id?: string;
  status?: string;
  type?: string;
  priority?: string;
  page?: number;
  limit?: number;
  search?: string;
}

export interface TimeSlot {
  id: string;
  time: string;
  is_available: boolean;
  is_booked: boolean;
  doctor_id: string;
  date: string;
}

export interface BlockTimeSlotRequest {
  doctor_id: string;
  date: string;
  time_slots: string[];
  reason?: string;
}

export interface Patient {
  id: string;
  name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  address?: string;
}

export interface Doctor {
  id: string;
  name: string;
  email: string;
  specialization: string;
  department: string;
  is_available: boolean;
}

export interface Department {
  departmentId: string;
  departmentName: string;
}

export interface HospitalUser {
  hospitalUserId: string;
  hospitalId: string;
  userId: string;
  employeeID: string;
  isPrimary: string;
  createdAt: string;
}

export interface UserDetails {
  userId: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  role: string;
  // Add other fields as needed based on the API response
}

export interface ApiDoctor {
  doctorId: string;
  doctorName: string;
  licenseNumber: string;
  qualifications: string[];
  specializations: string[];
}

export interface ShiftDayDetail {
  overrideId: string | null;
  shiftName: string;
  startTime: string;
  endTime: string;
  slotDurationInMinutes: number;
  recurringDays: string | null;
}

export interface ShiftInfo {
  shiftDate: string;
  dataSource: string;
  shiftDayDetails: ShiftDayDetail[];
}

export interface DoctorSlotsResponse {
  doctorId: string;
  requestedDate: string;
  isTimeOff: boolean;
  timeOffReason: string | null;
  shiftInfo: ShiftInfo[];
}

export interface BookedSlotsResponse {
  doctorId: string;
  date: string;
  bookedSlots: string[];
}

export interface PatientVitalsRequest {
  appointmentId: string;
  patientId: string;
  vitalsJson: {
    bp: {
      sys: number;
      dia: number;
    };
    pulse: number;
    tempC: number;
    spo2: number;
    heightCm: number;
    weightKg: number;
    bmi: number;
    respiratoryRate: number;
  };
  recordedBy: string;
}

export interface PatientVitalsResponse {
  success: boolean;
  message: string;
  vitalsId?: string;
}

export interface RegisterAppointmentRequest {
  // Edit only: the reason for a major correction to the patient, or an admin's approval (see the API's PatientDetailChangeGuard).
  patientChangeReason?: string;
  patientChangeIdentityDocumentSeen?: boolean;
  patient: {
    fullName: string;
    mobile: string;
    age?: number | null;
    ageUnit: string;
    sex: string;
    addressLine1: string;
    city: string;
    pincode: string;
    insuranceId: string;
    paymentMode: string;
    patientId: string;
    country?: string;
    bloodGroup?: string;
    block?: string;
    alternateMobile?: string;
    email?: string;
    emergencyContactName?: string;
    emergencyContactRelation?: string;
    emergencyContactPhone?: string;
    guardianName?: string;
    guardianRelation?: string;
    abhaId?: string;
  };
  doctorId: string;
  apptDate: string;
  // Omitted when only the date changes: the server then gives the first free time of that day.
  startAt?: string;
  reason: string;
  slotTimeInMinutes: number;
  userId: string;
  referredByReferrerId?: string;
  referrerRelation?: string;
  // Present => update this existing appointment in place instead of creating a new one
  // (RegisterAppointmentHandler routes on this).
  appointmentId?: string;
  // Reschedule-only opt-in: void this visit's posted charges/invoice and auto-refund whatever
  // was already collected. Ignored when appointmentId is absent (new-appointment creation).
  voidExistingChargesAndRefund?: boolean;
}

export interface RegisterAppointmentResponse {
  appointmentId: string;
  patientId: string;
  tokenNumber: string;
  message?: string;
  billRefunded?: boolean;
  refundAmount?: number;
  refundReceiptNo?: string;
  // Heads-ups that do not stop the change, such as a slot that already has patients.
  warnings?: { code: string; message: string }[];
}

export interface PatientSearchRequest {
  q: string;
  scope?: 'local' | 'global';
  // Preferred hospital scope for the search. Callers that already have a resolved hospitalId
  // (e.g. AppointmentBooking) should always pass it explicitly — falling back to the global
  // auth store here can silently disagree with the hospital the rest of the screen is scoped
  // to (e.g. after switching hospitals), causing the search to return zero results with no error.
  hospitalId?: string;
}

export interface PatientSearchItem {
  patientId: string;
  fullName: string;
  mobile: string;
  sex: string;
  age: number | null;
  ageUnit?: string;
  dateOfBirth: string;
  address: string;
  city: string;
  pincode: string;
  lastRegistrationAt: string;
  lastRegistrationId: string;
  matched?: {
    by: string;
    value: string;
  };
  appointmentDate: string | null;
  appointmentId: string | null;
  tokenNumber: string;
}

export interface PatientSearchResponse {
  items: PatientSearchItem[];
  totalPatients: number;
}

export interface AppointmentDetailsResponse {
  items: AppointmentDetail[];
}

// A public (Doctor Dekho / NexEagle) booking that came in since the caller's cursor -- see
// GET /appointments/online-bookings/recent. `serverTime` is the cursor for the NEXT call (server
// clock, so it never depends on the browser's own).
export interface RecentOnlineBooking {
  appointmentId: string;
  patientName?: string | null;
  doctorName?: string | null;
  apptDate: string;
  startAt: string;
  createdAt: string;
  status?: string | null;
}

export interface RecentOnlineBookingsResponse {
  serverTime: string;
  items: RecentOnlineBooking[];
}

export interface AppointmentDetail {
  appointmentId: string;
  patientId: string;
  patientFullName: string;
  patientMobile: string;
  patientSex: string;
  patientAge: number;
  patientAgeUnit: string;
  patientEmail?: string | null;
  doctorId: string;
  doctorName: string | null;
  appointmentDate: string;
  startAt: string;
  endAt: string;
  finalStatusCode: string;
  reason: string;
  insuranceId: string | null;
  paymentMode: string;
  lastStatusAt: string;
  appointmentType: string | null;
  // How this appointment was created (e.g. "NEXEAGLE_PUBLIC" for public self-booking) -- stamped
  // once at creation and never touched again, so unlike finalStatusCode it survives confirmation.
  bookingSource?: string | null;
  referrerId?: string | null;
  referrerName?: string | null;
  referrerType?: string | null;
  referrerRelation?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  createdAt: string;
  token: {
    tokenId: string;
    tokenNumber: number;
    status: string | null;
    createdAt: string;
  };
  departments?: string[];
  departmentId?: string;
  departmentName?: string;
  // OPD consult billing status (set by the appointment-details API).
  encounterId?: string | null;
  consultCharged?: boolean;
  consultPaid?: boolean;
  consultAmount?: number;
  consultReceiptNo?: string | null;
  // Vita "takes you there" (only when the patient agreed to share; never a location). EtaAt is UTC, PlannedLeaveAt hospital time.
  journeyStatus?: 'planned' | 'on_the_way' | 'late' | 'arrived' | 'cancelled' | null;
  journeyTravelMode?: 'drive' | 'auto_cab' | 'transit' | 'walk' | null;
  journeyPlannedLeaveAt?: string | null;
  journeyEtaAt?: string | null;
  journeyLateByMinutes?: number | null;
  journeyDistanceKm?: number | null;
  journeyUpdatedAt?: string | null;
}

export interface ConsultTimelineVisit {
  appointmentId: string;
  apptDate: string;
  appointmentType: string | null;
  statusCode: string | null;
  consultCharged: boolean;
  consultPaid: boolean;
  amount: number;
  receiptNo: string | null;
  encounterId?: string | null;
}

export interface ConsultNextVisit {
  appointmentType: string;   // New / Old/Fee / Old/No-Fee
  feeApplies: boolean;
  fee: number;
}

export interface ConsultTimelineResponse {
  success: boolean;
  message?: string;
  prescriptionValidDays: number;
  neverExpires: boolean;
  lastFeeVisit: ConsultTimelineVisit | null;
  lastPaidDate: string | null;
  validUptoDate: string | null;
  freeFollowUpCount: number;
  nextVisit: ConsultNextVisit;
  history: ConsultTimelineVisit[];
}

// Appointment API service
export const appointmentApi = {

  // OPD consult fee timeline (last paid, free follow-ups since, next-visit fee preview)
  getConsultTimeline: (hospitalId: string, patientId: string, doctorId: string, targetDate?: string): Promise<ConsultTimelineResponse> => {
    const params = new URLSearchParams({ hospitalId, patientId, doctorId });
    if (targetDate) params.set('targetDate', targetDate);
    return apiClient.get(`/appointments/consult-timeline?${params.toString()}`);
  },

  // Get all departments
  getDepartments: (hospitalId: string): Promise<{ departments: Department[] }> => {
    const url = `/appointments/departments?hospitalId=${hospitalId}`;

    return apiClient.get(url);
  },

  // Get hospital user information
  getHospitalUser: (userId: string): Promise<HospitalUser> => {
    const url = `/hospitals/users/${userId}`;
    return apiClient.get(url);
  },

  // Get doctors by department
  getDoctorsByDepartment: (departmentId: string, hospitalId: string): Promise<{ doctors: ApiDoctor[] }> => {
    const url = `/appointments/department-doctor?departmentId=${departmentId}&hospitalId=${hospitalId}`;
    return apiClient.get(url);
  },

  // Get doctor slots
  getDoctorSlots: (doctorId: string, hospitalId: string, date: string): Promise<DoctorSlotsResponse> => {
    const url = `/calendar/doctor/slots?doctorId=${doctorId}&hospitalId=${hospitalId}&slotDate=${date}`;
    return apiClient.get(url);
  },

  // Get booked slots for a doctor on a specific date
  getBookedSlots: (doctorId: string, hospitalId: string, date: string, excludeAppointmentId?: string): Promise<BookedSlotsResponse> => {
    const url = `/appointments/patient-booked-slots?doctorId=${doctorId}&hospitalId=${hospitalId}&date=${date}`
      + (excludeAppointmentId ? `&excludeAppointmentId=${excludeAppointmentId}` : '');
    return apiClient.get(url);
  },

  // Register appointment
  registerAppointment: (hospitalId: string, request: RegisterAppointmentRequest): Promise<RegisterAppointmentResponse> => {
    const url = `/appointments/register/${hospitalId}?allocateToken=true`;
    return apiClient.post(url, request);
  },

  // Search patients
  searchPatients: (request: PatientSearchRequest): Promise<PatientSearchResponse> => {
    let hospitalId = request.hospitalId ?? '';
    if (!hospitalId) {
      try {
        hospitalId = useAuthStore.getState().getHospitalId();
      } catch (e) { }
    }
    const url = API_ENDPOINTS.PATIENTS.SEARCH(request.q, hospitalId);
    return apiClient.get(url);
  },

  // Save patient vitals
  savePatientVitals: (request: PatientVitalsRequest): Promise<PatientVitalsResponse> => {
    const url = `/appointments/patient-vitals`;
    return apiClient.post(url, request);
  },

  // Get patient vitals
  getPatientVitals: (patientId: string, appointmentId: string): Promise<{ vitals: any; success: boolean; message: string }> => {
    const url = `/e-prescription/patient-details/vitals?patientId=${patientId}&appointmentId=${appointmentId}`;
    return apiClient.get(url);
  },

  // Get appointment details
  getAppointmentDetails: (params: {
    status: string;
    startDate: string;
    endDate: string;
    hospitalId: string;
  }): Promise<AppointmentDetailsResponse> => {
    if (params.hospitalId === 'PREVIEW-HOSPITAL') {
      return Promise.resolve({ items: [] });
    }
    const url = `/appointments/patient-appointment-details?status=${params.status}&startDate=${params.startDate}&endDate=${params.endDate}&hospitalId=${params.hospitalId}`;
    return apiClient.get(url);
  },

  // Cheap poll for "did an online booking just come in?" -- unlike getAppointmentDetails it isn't
  // date-scoped (a booking for next week still counts) and returns only what's new since `since`.
  // Omit `since` on the first call to just get a baseline cursor.
  getRecentOnlineBookings: (hospitalId: string, since?: string): Promise<RecentOnlineBookingsResponse> => {
    if (hospitalId === 'PREVIEW-HOSPITAL') {
      return Promise.resolve({ serverTime: new Date().toISOString(), items: [] });
    }
    const sinceParam = since ? `&since=${encodeURIComponent(since)}` : '';
    return apiClient.get(`/appointments/online-bookings/recent?hospitalId=${hospitalId}${sinceParam}`);
  },

  // Most recent appointment for a patient, across all doctors/dates — used to surface
  // "what we captured at booking" (referrer, reason, payment mode) on the patient profile.
  getLatestAppointmentForPatient: (hospitalId: string, patientId: string): Promise<AppointmentDetail | null> => {
    if (hospitalId === 'PREVIEW-HOSPITAL') {
      return Promise.resolve(null);
    }
    const url = `/appointments/patient-appointment-details?status=All&hospitalId=${hospitalId}&patientId=${encodeURIComponent(patientId)}`;
    return apiClient.get<AppointmentDetailsResponse>(url).then(res => {
      const items = res.items ?? [];
      if (items.length === 0) return null;
      return items.reduce((latest, item) => new Date(item.startAt) > new Date(latest.startAt) ? item : latest);
    });
  },

  // Cancel appointment
  cancelAppointment: (request: {
    appointmentId: string;
    patientId: string;
    hospitalId: string;
    reason?: string;
  }): Promise<{ success: boolean; message?: string; finalStatus?: string; isReminderSent?: boolean }> => {
    const url = `/appointments/patient-cancel`;
    return apiClient.patch(url, request);
  },

  // Complete appointment
  completeAppointment: (request: {
    hospitalId: string;
    doctordId: string;
    appointmentId: string;
    patientId: string;
  }): Promise<ApiResponse<any>> => {
    const url = `/appointments/complete-appointment`;
    return apiClient.post(url, request);
  },

  // Reschedule appointment
  rescheduleAppointment: (request: {
    appointmentId: string;
    patientId: string;
    doctorId: string;
    hospitalId: string;
    newDate: string; // YYYY-MM-DD
    newSlot: string; // HH:mm
    reason?: string;
  }): Promise<ApiResponse<any>> => {
    const url = `/appointments/reschedule`;
    return apiClient.put(url, request);
  },

  // Front-desk "Confirm" action for a PRE_APPOINTMENT row created via the public (Nexeagle)
  // booking API — picks a real time slot (from actual availability) and allocates a token.
  // Nothing was reserved when the pre-appointment was first submitted publicly.
  confirmPreAppointment: (request: {
    appointmentId: string;
    hospitalId: string;
    startAt: string; // ISO datetime — the receptionist-chosen slot
    slotTimeInMinutes?: number;
  }): Promise<{ success: boolean; message?: string; appointmentId?: string; status?: string; tokenNumber?: number }> => {
    const url = `/appointments/confirm-pre-appointment`;
    return apiClient.put(url, request);
  },
};
