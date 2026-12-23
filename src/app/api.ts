const ensureProtocol = (url: string): string =>
  !url ? url : (/^https?:\/\//i.test(url) ? url : `https://${url}`);

const trimEnd = (s: string) => s.replace(/\/+$/, '');
const trimStart = (s: string) => s.replace(/^\/+/, '');
const join = (base: string, path: string) => `${trimEnd(base)}/${trimStart(path)}`;

const rawApiUrl = import.meta.env.VITE_API_BASE_URL
  || 'https://1hms-dev-api.nexeagle.com';

export const API_BASE_URL = ensureProtocol(rawApiUrl);

// Use this (not API_BASE_URL) anywhere the browser itself makes a request — axiosClient,
// ipdApiClient, the offline connectivity health-check, etc. /dev-api (vite.config.ts) proxies
// same-origin requests server-side to the real dev API host, avoiding cross-origin/cert issues
// between the dev server (basicSsl, self-signed) and the real API host. Production serves the
// API over HTTPS with a trusted cert, so it uses API_BASE_URL directly, unchanged. Keep
// API_BASE_URL itself as the real absolute host for anything that needs a genuinely absolute
// URL — e.g. an externally-shared link.
export const API_REQUEST_BASE_URL = import.meta.env.DEV ? '/dev-api' : API_BASE_URL;

// API Endpoints
export const API_ENDPOINTS = {
  E_PRESCRIPTION: {
    GET_FIELD_PREFERENCES: (doctorId: string, hospitalId?: string) => {
      const params = [`doctorId=${encodeURIComponent(doctorId)}`];
      if (hospitalId) {
        params.push(`hospitalId=${encodeURIComponent(hospitalId)}`);
      }
      return `/e-prescription/configuration/preference-setting/${params.join('&')}`;
    },
    UPDATE_FIELD_PREFERENCES: (doctorId: string, hospitalId?: string) => {
      const params = [`doctorId=${encodeURIComponent(doctorId)}`];
      if (hospitalId) {
        params.push(`hospitalId=${encodeURIComponent(hospitalId)}`);
      }
      return `/e-prescription/configuration/update-preference-setting/${params.join('&')}`;
    },
    VOICE_PARSE: '/e-prescription/voice/parse',
    GET_FIELD_LAYOUT: (doctorId: string) =>
      `/e-prescription/configuration/field-layout/doctorId=${encodeURIComponent(doctorId)}`,
    UPDATE_FIELD_LAYOUT: (doctorId: string) =>
      `/e-prescription/configuration/field-layout/doctorId=${encodeURIComponent(doctorId)}`,
    GET_PATIENT_VITALS: (patientId: string, appointmentId: string) =>
      `/e-prescription/patient-details/vitals?patientId=${encodeURIComponent(patientId)}&appointmentId=${encodeURIComponent(appointmentId)}`,
    PERSONALIZED_DATA: (doctorId: string, hospitalId?: string, lookupType?: string, source?: string) => {
      const params = [`doctorId=${encodeURIComponent(doctorId)}`];
      if (hospitalId) {
        params.push(`hospitalId=${encodeURIComponent(hospitalId)}`);
      }
      if (lookupType) {
        params.push(`lookupType=${encodeURIComponent(lookupType)}`);
      }
      if (source) {
        params.push(`source=${encodeURIComponent(source)}`);
      }
      return `/e-prescription/configuration/personalized-data?${params.join('&')}`;
    },
    MEDICINE_DOCTOR_PREFERENCE: (source?: string) => source ? `/medicines/doctor-preference?source=${encodeURIComponent(source)}` : '/medicines/doctor-preference',
    MEDICINE_DOCTOR_PREFERENCE_LIST: (doctorId: string, hospitalId: string) =>
      `/medicines/doctor-preference/doctorId=${encodeURIComponent(doctorId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
    PERSONALIZED_MEDICINE: (doctorId: string, hospitalId: string) =>
      `/e-prescription/configuration/personalized-medicine/doctorId=${encodeURIComponent(doctorId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
    MEDICINE_SEARCH: (hospitalId: string, doctorId: string, searchText: string) =>
      `/medicines/search?hospitalId=${encodeURIComponent(hospitalId)}&doctorId=${encodeURIComponent(doctorId)}&searchText=${encodeURIComponent(searchText)}`,
    MEDICINE_INFO: (medicineId: number) => `/medicines/${medicineId}/info`,
    SAVE_DRAFT: (actionType: string = 'draft') => `/e-prescription/details/actionType=${actionType}`,
    GET_DRAFT: (appointmentId: string, patientId: string, doctorId: string, hospitalId: string) =>
      `/e-prescription/details/appointmentId=${encodeURIComponent(appointmentId)}&patientId=${encodeURIComponent(patientId)}&doctorId=${encodeURIComponent(doctorId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
    LOOKUP_SEARCH: (lookupType: string, hospitalId: string, doctorId: string, searchText: string) =>
      `/e-prescription/lookup/search?lookupType=${encodeURIComponent(lookupType)}&hospitalId=${encodeURIComponent(hospitalId)}&doctorId=${encodeURIComponent(doctorId)}&searchText=${encodeURIComponent(searchText)}`,
    LOOKUP_DETAILS: (hospitalId: string, doctorId: string) =>
      `/e-prescription/lookup/details?hospitalId=${encodeURIComponent(hospitalId)}&doctorId=${encodeURIComponent(doctorId)}`,
    UPLOAD_VISIT_SUMMARY: 'e-prescription/visit-summary/upload',
    // Backend-rendered QR (NexEagle logo centered), encoding the WhatsApp-delivery link for the
    // structured e-prescription flow (Appointment.PdfUrl) -- distinct from ATTACHMENTS.QR_CODE
    // below, which backs InkRx/manual uploads instead.
    QR_CODE_VISIT_SUMMARY: (appointmentId: string) =>
      `e-prescription/qr-code/visit-summary?appointmentId=${encodeURIComponent(appointmentId)}`,
  },
  AUTH: {
    LOGIN: 'auth/user/login',
    SEND_OTP: 'auth/otp/send',
    SIGN_UP: 'auth/user/register',
    OTP_CHECKER: 'auth/otp/verify',
    MAGIC_LINK_EXCHANGE: 'auth/magic-link/exchange',
    // New sign-up (decision B26): the number is proved first with no account; the account and clinic are created together at the end.
    SIGNUP_SEND_OTP: 'auth/signup/otp/send',
    SIGNUP_VERIFY_OTP: 'auth/signup/otp/verify',
    SIGNUP_COMPLETE: 'auth/signup/complete',
    SIGNUP_PRACTICE_OPTIONS: 'auth/signup/practice-options',
    SET_PASSWORD: 'auth/user/password?scope=set-password',
    RESET_PASSWORD: 'auth/user/password?scope=reset-password',
    CHANGE_PASSWORD: 'auth/user/password?scope=change-password',
  },
  USER: {
    PERMISSIONS: 'user/permissions',
    GET_DETAILS: (userId: string) => `user/get-user-details?userId=${userId}`,
    UPDATE_DETAILS: 'user/update-user-details',
    // Changing your own mobile number or e-mail: the new value is saved only after the code sent to it is entered.
    CONTACT_CHANGE_REQUEST: 'user/contact-change/request',
    CONTACT_CHANGE_CONFIRM: 'user/contact-change/confirm',
    UPLOAD_PROFILE_PICTURE: 'user/profile-picture/upload',
    GET_PROFILE_PICTURE: (userId: string) => `user/profile-picture/${userId}`,
    REMOVE_PROFILE_PICTURE: 'user/profile-picture/remove',
  },
  HOSPITALS: {
    REGISTER: 'hospitals/register',
    GET_BY_ID: (id: string) => `hospitals/${id}`,
    GET_BY_USER_ID: (userId: string) => `hospitals/users/${userId}`,
    MINE: 'hospitals/mine',
    GET_ANALYSIS: (hospitalId: string) => `hospitals/analysis/hospitalId=${hospitalId}`,
    GET_PATIENT_VOLUME_FORECAST: (hospitalId: string) => `hospitals/analytics/patient-volume-forecast?hospitalId=${hospitalId}`,
    GET_LAPSED_PATIENTS: (hospitalId: string, page = 1, limit = 20) => `hospitals/analytics/lapsed-patients?hospitalId=${hospitalId}&page=${page}&limit=${limit}`,
    GET_GROWTH_ANALYTICS: (hospitalId: string) => `hospitals/analytics/growth?hospitalId=${hospitalId}`,
    GET_GROWTH_CURVE: (hospitalId: string, measure: string, period: string) =>
        `hospitals/analytics/growth-curve?hospitalId=${hospitalId}&measure=${encodeURIComponent(measure)}&period=${encodeURIComponent(period)}`,
    GET_CATCHMENT: (hospitalId: string, from?: string, to?: string) =>
        `hospitals/analytics/catchment?hospitalId=${hospitalId}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`,
    GET_CATCHMENT_SHAPES: (hospitalId: string) => `hospitals/analytics/catchment/shapes?hospitalId=${hospitalId}`,
    GET_CLINICAL_BOARD: (hospitalId: string) => `hospitals/analytics/clinical?hospitalId=${hospitalId}`,
    GET_PATIENT_RISK: (hospitalId: string, admissionId: string) => `hospitals/analytics/clinical/patient?hospitalId=${hospitalId}&admissionId=${admissionId}`,
    GET_CLINICAL_TRACK_RECORD: (hospitalId: string, days = 90) => `hospitals/analytics/clinical/track-record?hospitalId=${hospitalId}&days=${days}`,
    SAVE_CLINICAL_FEEDBACK: 'hospitals/analytics/clinical/feedback',
    DEACTIVATE: (id: string) => `hospitals/${id}/deactivate`,
    GENERATE_CODE: (id: string) => `hospitals/${id}/generate-code`,
    // OPD check-in QR (bot's "/c/{code}" redirect) -- see BOOKING_QR_CODE below for the
    // appointment-booking variant ("/h/{code}"), a separate poster/purpose.
    QR_CODE: (id: string) => `hospitals/${id}/qr-code`,
    BOOKING_QR_CODE: (id: string) => `hospitals/${id}/booking-qr-code`,
  },
  LEADS: {
    // Route shape mirrors HOSPITALS.GET_ANALYSIS ("resource/analysis/hospitalId={id}") --
    // hospitalId is a literal path segment matching LeadsController's route template, extra
    // filters are normal query-string params appended after it.
    GET_LEADS: (
      hospitalId: string,
      params?: { page?: number; pageSize?: number; source?: string; leadType?: string; dateFrom?: string; dateTo?: string }
    ) => {
      const query = new URLSearchParams();
      if (params?.page) query.set('page', String(params.page));
      if (params?.pageSize) query.set('pageSize', String(params.pageSize));
      if (params?.source) query.set('source', params.source);
      if (params?.leadType) query.set('leadType', params.leadType);
      if (params?.dateFrom) query.set('dateFrom', params.dateFrom);
      if (params?.dateTo) query.set('dateTo', params.dateTo);
      const qs = query.toString();
      return `leads/hospitalId=${encodeURIComponent(hospitalId)}${qs ? `?${qs}` : ''}`;
    },
    // Public/anonymous write side (RecordLeadHandler) -- same endpoint Doctor Dekho and the
    // WhatsApp bot already post to, used here for the "1HMSDemo" source/"DemoLogin" type.
    RECORD: 'public/leads',
  },
  CHAINS: {
    CREATE: 'chains',
    MINE: 'chains/mine',
    ONBOARD_HOSPITAL: (chainId: string) => `chains/${chainId}/hospitals`,
    MINE_DOCTORS: 'chains/mine/doctors',
    ADD_DOCTOR: (chainId: string) => `chains/${chainId}/doctors`,
  },
  DEPARTMENTS: {
    GLOBAL: 'departments/global',
    GET_BY_HOSPITAL_ID: (hospitalId: string) => `appointments/departments?hospitalId=${encodeURIComponent(hospitalId)}`,
  },
  SPECIALIZATIONS: {
    BY_DEPARTMENT: 'doctors/specializations',
  },
  MEDICAL_SPECIALITIES: {
    GET_ALL: 'doctors/medical-specialities',
  },
  DOCTORS: {
    PROFILE: 'doctors',
    GET_ALL: 'doctors',
    GET_BY_ID: (id: string) => `doctors/${id}`,
    CREATE: 'doctors',
    GET_PROFILE: 'doctors/profile',
    UPDATE_PROFILE: 'doctors/profile',
    GET_STATS: 'doctors/stats',
    GET_TODAY_APPOINTMENTS: 'doctors/appointments/today',
    CREATE_PRESCRIPTION: 'doctors/prescriptions',
    GET_DASHBOARD: 'doctors/dashboard',
    UPDATE_AVAILABILITY: 'doctors/availability',
    UPDATE_ONLINE_STATUS_SELF: 'doctors/online-status/self',
    GET_AVAILABLE_SLOTS: (date: string) => `doctors/available-slots/${date}`,
    UPDATE_PRESCRIPTION_SETTINGS: () => `prescription/prescription-settings`,
    GET_PRESCRIPTION_SETTINGS: (id: string) => `prescription/prescription-settings?doctorId=${id}`,
    RESET_PRESCRIPTION_SETTINGS: (id: string) => `prescription/prescription-settings/reset?doctorId=${id}`,
    GET_ANALYSIS: (hospitalId: string, doctorId: string) =>
      `doctor-dashboard/analysis/hospitalId=${encodeURIComponent(hospitalId)}&doctorId=${encodeURIComponent(doctorId)}`,
    GET_BY_DEPARTMENT: (departmentId: string, hospitalId: string) =>
      `appointments/department-doctor?departmentId=${encodeURIComponent(departmentId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
  },
  USER_MANAGEMENT: {
    QUICK_ADD_USER: 'admin/users/quick-add',
    SHARE_CREDENTIALS: 'admin/users/share-credentials',
    RESET_CREDENTIALS: 'admin/users/reset-credentials',
    GET_ALL_USERS: 'admin/user-onboarding/allusers',
    DEACTIVATE_USER: 'admin/user-onboarding/deactivate-user',
    REACTIVATE_USER: 'admin/user-onboarding/reactivate-user',
  },
  SUBSCRIPTION: {
    GET_STATUS: (hospitalId: string) => `/api/v1/Subscription/${encodeURIComponent(hospitalId)}`,
    SELECT_PLAN: (hospitalId: string) => `/api/v1/Subscription/${encodeURIComponent(hospitalId)}/select-plan`,
    SUBMIT_PAYMENT: (hospitalId: string) => `/api/v1/Subscription/${encodeURIComponent(hospitalId)}/submit-payment`,
    GET_PAYMENT_HISTORY: (hospitalId: string) => `/api/v1/Subscription/${encodeURIComponent(hospitalId)}/payment-history`,
    GET_USAGE: (hospitalId: string) => `/api/v1/Subscription/${encodeURIComponent(hospitalId)}/usage`,
    // Proxied through easyHMSAPI (server-to-server to CMSAPI) — the browser has no CMS
    // credential, and CMSAPI's plan endpoints require CMS auth, so this can't hit CMS directly.
    GET_PLANS: '/api/v1/Subscription/plans',
  },
  APPOINTMENTS: {
    SAVE_VITALS: 'appointments/patient-vitals',
  },
  PATIENTS: {
    // Patient Profile API endpoints
    GET_PROFILE_DETAILS: (hospitalId: string, patientId: string) => `patient-profile?hospitalId=${hospitalId}&patientId=${patientId}`,
    UPDATE_PROFILE_DETAILS: (hospitalId: string, patientId: string) => `patient-profile?hospitalId=${hospitalId}&patientId=${patientId}`,
    SEARCH: (searchText: string, hospitalId: string) =>
      `/patient/search?searchText=${encodeURIComponent(searchText)}&hospitalId=${encodeURIComponent(hospitalId)}`,
    REGISTER: 'patient/register',
  },
  CALENDAR: {
    GET_DOCTOR_TIMEOFF: (doctorId: string, hospitalId: string) => `calendar/doctor/timeoff?doctorId=${doctorId}&hospitalId=${hospitalId}`,
    CREATE_DOCTOR_TIMEOFF: 'calendar/doctor/timeoff',
    DELETE_DOCTOR_TIMEOFF: (timeOffId: string) => `calendar/doctor/timeoff/${timeOffId}`,
    GET_DOCTOR_CONFIG: (doctorId: string, hospitalId: string, startDate: string, days: number) => `calendar/doctor/config?doctorId=${doctorId}&hospitalId=${hospitalId}&startDate=${encodeURIComponent(startDate)}&daysCount=${days}`,
    CREATE_DOCTOR_OVERRIDE: 'calendar/doctor/override',
    DELETE_DOCTOR_OVERRIDE: (overrideId: string) => `calendar/doctor/override/${overrideId}`,
    GET_HOSPITAL_DOCTORS: (hospitalId: string) => `doctors/hospital?hospitalId=${hospitalId}`,
    GET_AVAILABILITY_ROSTER: (hospitalId: string, date: string) => `calendar/roster?hospitalId=${hospitalId}&date=${encodeURIComponent(date)}`,
    UPDATE_ONLINE_STATUS: (hospitalId: string) => `doctors/online-status?hospitalId=${encodeURIComponent(hospitalId)}`,
  },
  PRESCRIPTION: {
    UPLOAD_ASSET: 'prescription/assets/upload',
    GET_ASSETS: (doctorId: string) => `prescription/assets?doctorId=${doctorId}`,
    DELETE_ASSET: 'prescription/assets/remove',
    UPLOAD_TEMPLATE: 'prescription-settings/upload-template',
    UPDATE_SETTINGS: 'prescription-settings',
    GENERATE_DETAILS: 'e-prescription/details/generate-prescription',
    GET_SETTINGS: (doctorId: string, hospitalId?: string) => {
      const params = [`doctorId=${encodeURIComponent(doctorId)}`];
      if (hospitalId) {
        params.push(`hospitalId=${encodeURIComponent(hospitalId)}`);
      }
      return `prescription-settings?${params.join('&')}`;
    },
  },
  TIMELINE: {
    GET_EVENTS: (patientId: string, doctorId: string, hospitalId: string) =>
      `e-prescription/patient-details/timeline?patientId=${encodeURIComponent(patientId)}&doctorId=${encodeURIComponent(doctorId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
  },
  PATIENT_ANALYSIS: (hospitalId: string, patientId: string) =>
    `patient/analysis/hospitalId=${encodeURIComponent(hospitalId)}&patientId=${encodeURIComponent(patientId)}`,
  ATTACHMENTS: {
    UPLOAD: 'e-prescription/attachments/upload',
    LIST: (appointmentId: string, hospitalId: string, doctorId: string, patientId: string) =>
      `e-prescription/attachments/list?appointmentId=${encodeURIComponent(appointmentId)}&hospitalId=${encodeURIComponent(hospitalId)}&doctorId=${encodeURIComponent(doctorId)}&patientId=${encodeURIComponent(patientId)}`,
    DELETE: (attachmentId: string) => `e-prescription/attachments/delete?AttachmentId=${encodeURIComponent(attachmentId)}`,
    // Backend-rendered QR (NexEagle logo centered), encoding the WhatsApp-delivery link for a
    // PrescriptionAttachment id generated client-side BEFORE upload (see InkRxPad.tsx) --
    // there's no row to look up yet at the point this is called.
    QR_CODE: (attachmentId: string) => `e-prescription/qr-code?attachmentId=${encodeURIComponent(attachmentId)}`,
  },
  DRAWINGS: {
    UPLOAD: 'e-prescription/drawings/upload',
    LIST: (appointmentId: string, hospitalId: string, doctorId: string, patientId: string) =>
      `e-prescription/drawings/list?appointmentId=${encodeURIComponent(appointmentId)}&hospitalId=${encodeURIComponent(hospitalId)}&doctorId=${encodeURIComponent(doctorId)}&patientId=${encodeURIComponent(patientId)}`,
    DELETE: (drawingId: string) => `e-prescription/drawings/delete?DrawingId=${encodeURIComponent(drawingId)}`,
  },
  BILLING: {
    CREATE_CHARGE: 'billing/config/changes',
    GET_CHARGES: (hospitalId: string) => `billing/config/charges/hospitalId=${encodeURIComponent(hospitalId)}`,
    DELETE_CHARGE: 'billing/config/charges',
  },
} as const;

// IPD-flavoured endpoints (billing, charge/bed masters, alerts) — now served by easyHMSAPI.
export const IPD_API_ENDPOINTS = {
  CHARGE: {
    GET_MASTERS: (hospitalId: string, page = 1, pageSize = 20) =>
      `charge/master?hospitalId=${encodeURIComponent(hospitalId)}&page=${page}&pageSize=${pageSize}`,
    GET_MASTER_BY_ID: (chargeId: string, hospitalId: string) =>
      `charge/master/${encodeURIComponent(chargeId)}?hospitalId=${encodeURIComponent(hospitalId)}`,
    UPSERT_MASTER: 'charge/master',
    UPDATE_MASTER_STATUS: (chargeId: string, hospitalId: string) =>
      `charge/master/status?chargeId=${encodeURIComponent(chargeId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
    DELETE_MASTER: 'charge/master',
    CREATE_EVENT: 'charge/create-event',
    CREATE_ENCOUNTER: 'charge/encounter',
    ADD_EVENT: 'charge/add-event',
    UPDATE_EVENT: 'charge/update-event',
    CANCEL_ENCOUNTER_CHARGES: 'charge/cancel-encounter-charges',
    GET_RATE_CARD: (hospitalId: string) => `charge/rate-card?hospitalId=${encodeURIComponent(hospitalId)}`,
    UPSERT_PAYER_RATE: 'charge/rate-card/payer-rate',
    UPSERT_ROOM_MULTIPLIER: 'charge/rate-card/room-multiplier',
  },
  BILLING: {
    GET_POLICY: (hospitalId: string) => `billing/policy?hospitalId=${encodeURIComponent(hospitalId)}`,
    UPDATE_POLICY: 'billing/policy',
    GET_EVENTS: (encounterId: string, patientId: string, hospitalId: string) =>
      `billing/get-events?encounterId=${encodeURIComponent(encounterId)}&patientId=${encodeURIComponent(patientId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
    GET_PATIENT_EVENTS: (patientId: string, hospitalId: string) =>
      `billing/get-event?patientId=${encodeURIComponent(patientId)}&hospitalId=${encodeURIComponent(hospitalId)}`,
    DELETE_EVENT: (hospitalId: string, patientId: string, eventId: string, type: string, reason?: string) =>
      `billing/delete-event?hospitalId=${encodeURIComponent(hospitalId)}&patientId=${encodeURIComponent(patientId)}&eventId=${encodeURIComponent(eventId)}&type=${encodeURIComponent(type)}${reason ? `&reason=${encodeURIComponent(reason)}` : ''}`,
    DASHBOARD: (hospitalId: string) => `billing/dashboard?hospitalId=${encodeURIComponent(hospitalId)}`,
    CREATE_INVOICE: 'billing/invoice',
    FINALIZE: (type: string) => `billing/finalize?type=${encodeURIComponent(type)}`,
    DELETE_INVOICE: 'billing/delete-invoice',
    PRINT: (patientId: string, hospitalId: string, encounterId: string) =>
      `billing/print?patientId=${encodeURIComponent(patientId)}&hospitalId=${encodeURIComponent(hospitalId)}&encounterId=${encodeURIComponent(encounterId)}`,
    // Visit day-wise interim billing (opt-in, anchored to the visit; no admission)
    VISIT_DAY_BILLS: (hospitalId: string, encounterId: string) =>
      `billing/visit-day-bills?hospitalId=${encodeURIComponent(hospitalId)}&encounterId=${encodeURIComponent(encounterId)}`,
    CLOSE_VISIT_DAY: 'billing/visit-day/close',
    REOPEN_VISIT_DAY: 'billing/visit-day/reopen',
    ANALYTICS_SUMMARY: (hospitalId: string, startDate?: string, endDate?: string) =>
      `billing/analytics/summary?hospitalId=${encodeURIComponent(hospitalId)}${startDate ? `&startDate=${encodeURIComponent(startDate)}` : ''}${endDate ? `&endDate=${encodeURIComponent(endDate)}` : ''}`,
    ANALYTICS_AI_INSIGHTS: (hospitalId: string) => `billing/analytics/ai-insights?hospitalId=${encodeURIComponent(hospitalId)}`,
  },
  ADMISSION: {
    GET_BY_ENCOUNTER: (hospitalId: string, encounterId: string) =>
      `admission?hospitalId=${encodeURIComponent(hospitalId)}&encounterId=${encodeURIComponent(encounterId)}`,
    ADMIT: 'admission',
  },
  ADMISSION_REFERRAL: {
    ADVISE: 'admission-referral/advise',
    LIST: (hospitalId: string, opts?: { patientId?: string; statusCode?: string; caseType?: string; referringDoctorId?: string; fromDate?: string; toDate?: string; page?: number; pageSize?: number }) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (opts?.patientId) parts.push(`patientId=${encodeURIComponent(opts.patientId)}`);
      if (opts?.statusCode) parts.push(`statusCode=${encodeURIComponent(opts.statusCode)}`);
      if (opts?.caseType) parts.push(`caseType=${encodeURIComponent(opts.caseType)}`);
      if (opts?.referringDoctorId) parts.push(`referringDoctorId=${encodeURIComponent(opts.referringDoctorId)}`);
      if (opts?.fromDate) parts.push(`fromDate=${encodeURIComponent(opts.fromDate)}`);
      if (opts?.toDate) parts.push(`toDate=${encodeURIComponent(opts.toDate)}`);
      if (opts?.page) parts.push(`page=${opts.page}`);
      if (opts?.pageSize) parts.push(`pageSize=${opts.pageSize}`);
      return `admission-referral/list?${parts.join('&')}`;
    },
    UPDATE_STATUS: 'admission-referral/status',
    UPDATE_DETAILS: 'admission-referral/details',
    ADD_COMMENT: 'admission-referral/comment',
    COMMENTS: (hospitalId: string, referralId: string) =>
      `admission-referral/comments?hospitalId=${encodeURIComponent(hospitalId)}&referralId=${encodeURIComponent(referralId)}`,
  },
  PAYMENT: {
    ADD_EVENT: 'payment/add-event',
  },
  BED: {
    GET_MASTERS: (hospitalId: string, page = 1, pageSize = 50) =>
      `bed/master?hospitalId=${encodeURIComponent(hospitalId)}&page=${page}&pageSize=${pageSize}`,
    GET_MASTER_BY_ID: (bedId: string, hospitalId: string) =>
      `bed/master/${encodeURIComponent(bedId)}?hospitalId=${encodeURIComponent(hospitalId)}`,
    UPSERT_MASTER: 'bed/master',
    BULK_CREATE: 'bed/master/bulk',
    BULK_DELETE: 'bed/master/bulk-delete',
    HARD_DELETE: (bedId: string, hospitalId: string) =>
      `bed/master/${encodeURIComponent(bedId)}?hospitalId=${encodeURIComponent(hospitalId)}`,
    BULK_HARD_DELETE: 'bed/master/bulk-hard-delete',
  },
  ROOM: {
    GET_MASTERS: (hospitalId: string, page = 1, pageSize = 50) =>
      `bed/room/master?hospitalId=${encodeURIComponent(hospitalId)}&page=${page}&pageSize=${pageSize}`,
    GET_MASTER_BY_ID: (roomId: string, hospitalId: string) =>
      `bed/room/master/${encodeURIComponent(roomId)}?hospitalId=${encodeURIComponent(hospitalId)}`,
    UPSERT_MASTER: 'bed/room/master',
  },
  OT_PLAN: {
    LIST: (hospitalId: string, departmentId?: string, includeInactive?: boolean) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (departmentId) parts.push(`departmentId=${encodeURIComponent(departmentId)}`);
      if (includeInactive) parts.push(`includeInactive=true`);
      return `ot-plan/list?${parts.join('&')}`;
    },
    UPSERT: 'ot-plan/upsert',
  },
  PACKAGE_TYPE: {
    LIST: (hospitalId: string, includeInactive?: boolean) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (includeInactive) parts.push(`includeInactive=true`);
      return `package-type/list?${parts.join('&')}`;
    },
    UPSERT: 'package-type/upsert',
  },
  ORDER_SET: {
    LIST: (hospitalId: string, opts?: { category?: string; includeInactive?: boolean }) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (opts?.category) parts.push(`category=${encodeURIComponent(opts.category)}`);
      if (opts?.includeInactive) parts.push(`includeInactive=true`);
      return `order-set/list?${parts.join('&')}`;
    },
    UPSERT: 'order-set/upsert',
  },
  ALERTS: {
    LIST: (hospitalId: string, opts?: { status?: string; severity?: string; alertCode?: string; admissionId?: string; audienceUserId?: string; role?: string; fromUtc?: string; toUtc?: string; take?: number }) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (opts?.status)         parts.push(`status=${encodeURIComponent(opts.status)}`);
      if (opts?.severity)       parts.push(`severity=${encodeURIComponent(opts.severity)}`);
      if (opts?.alertCode)      parts.push(`alertCode=${encodeURIComponent(opts.alertCode)}`);
      if (opts?.admissionId)    parts.push(`admissionId=${encodeURIComponent(opts.admissionId)}`);
      if (opts?.audienceUserId) parts.push(`audienceUserId=${encodeURIComponent(opts.audienceUserId)}`);
      if (opts?.role)           parts.push(`role=${encodeURIComponent(opts.role)}`);
      if (opts?.fromUtc)        parts.push(`fromUtc=${encodeURIComponent(opts.fromUtc)}`);
      if (opts?.toUtc)          parts.push(`toUtc=${encodeURIComponent(opts.toUtc)}`);
      if (opts?.take)           parts.push(`take=${opts.take}`);
      return `alerts?${parts.join('&')}`;
    },
    COUNTS: (hospitalId: string, opts?: { audienceUserId?: string; role?: string }) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (opts?.audienceUserId) parts.push(`audienceUserId=${encodeURIComponent(opts.audienceUserId)}`);
      if (opts?.role)           parts.push(`role=${encodeURIComponent(opts.role)}`);
      return `alerts/counts?${parts.join('&')}`;
    },
    RAISE:        'alerts/raise',
    ACKNOWLEDGE:  'alerts/acknowledge',
    DISMISS:      'alerts/dismiss',
    SNOOZE:       'alerts/snooze',
    EVALUATE:     'alerts/evaluate',
  },
  DISCOUNT_APPROVAL: {
    LIST: (hospitalId: string, opts?: { status?: string; encounterId?: string; patientId?: string; take?: number }) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (opts?.status)      parts.push(`status=${encodeURIComponent(opts.status)}`);
      if (opts?.encounterId) parts.push(`encounterId=${encodeURIComponent(opts.encounterId)}`);
      if (opts?.patientId)   parts.push(`patientId=${encodeURIComponent(opts.patientId)}`);
      if (opts?.take)        parts.push(`take=${opts.take}`);
      return `discount-approvals?${parts.join('&')}`;
    },
    DECIDE: 'discount-approvals/decide',
  },
  CREDIT_APPROVAL: {
    LIST: (hospitalId: string, opts?: { status?: string; encounterId?: string; patientId?: string; take?: number }) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (opts?.status)      parts.push(`status=${encodeURIComponent(opts.status)}`);
      if (opts?.encounterId) parts.push(`encounterId=${encodeURIComponent(opts.encounterId)}`);
      if (opts?.patientId)   parts.push(`patientId=${encodeURIComponent(opts.patientId)}`);
      if (opts?.take)        parts.push(`take=${opts.take}`);
      return `credit-approvals?${parts.join('&')}`;
    },
    DECIDE: 'credit-approvals/decide',
  },

  // ─── 1HR Suite — Hospital Workforce Management ────────────────────────────
  HR: {
    // Employee Vault
    EMPLOYEES: (hospitalId: string, dept?: string, type?: string, page?: number) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`];
      if (dept) parts.push(`dept=${encodeURIComponent(dept)}`);
      if (type) parts.push(`type=${encodeURIComponent(type)}`);
      if (page) parts.push(`page=${page}`);
      return `hr/employees?${parts.join('&')}`;
    },
    EMPLOYEE_DETAIL: (id: string) => `hr/employees/${encodeURIComponent(id)}`,
    CREATE_EMPLOYEE: 'hr/employees',
    UPDATE_EMPLOYEE: (id: string) => `hr/employees/${encodeURIComponent(id)}`,

    // Credentials
    ADD_CREDENTIAL: 'hr/credentials',

    // Shifts & Roster
    SHIFTS: (hospitalId: string) => `hr/shifts?hospitalId=${encodeURIComponent(hospitalId)}`,
    ROSTER: (hospitalId: string, from: string, to: string, deptId?: string) => {
      const parts = [`hospitalId=${encodeURIComponent(hospitalId)}`, `from=${from}`, `to=${to}`];
      if (deptId) parts.push(`deptId=${encodeURIComponent(deptId)}`);
      return `hr/roster?${parts.join('&')}`;
    },
    ROSTER_UPSERT: 'hr/roster/upsert',

    // Attendance
    ATTENDANCE_LOG: 'hr/attendance/log',
    ATTENDANCE_TODAY: (hospitalId: string) => `hr/attendance/today?hospitalId=${encodeURIComponent(hospitalId)}`,

    // Leave
    LEAVE_REQUESTS: (hospitalId: string) => `hr/leave/requests?hospitalId=${encodeURIComponent(hospitalId)}`,
    LEAVE_BALANCE: (employeeId: string) => `hr/leave/balances?employeeId=${encodeURIComponent(employeeId)}`,
    LEAVE_SUBMIT: 'hr/leave/request',
    LEAVE_DECIDE: (id: string) => `hr/leave/${encodeURIComponent(id)}/decide`,

    // Payroll
    PAYROLL_RUN: (hospitalId: string, month: number, year: number) =>
      `hr/payroll/run?hospitalId=${encodeURIComponent(hospitalId)}&month=${month}&year=${year}`,
    PAYROLL_INITIATE: 'hr/payroll/run',
    PAYROLL_DISBURSE: (runId: string) => `hr/payroll/disburse/${encodeURIComponent(runId)}`,
    PAYROLL_BANK_EXPORT: (runId: string, format: 'HDFC' | 'SBI' | 'GENERIC') =>
      `hr/payroll/export/${encodeURIComponent(runId)}?format=${format}`,
    PAYSLIP_BULK_PDF: (runId: string) => `hr/payroll/${encodeURIComponent(runId)}/payslips/pdf`,
    PAYSLIP_WHATSAPP_PUSH: (runId: string) => `hr/payroll/${encodeURIComponent(runId)}/payslips/whatsapp`,

    // KPI & Alerts
    KPI_SUMMARY: (hospitalId: string) => `hr/kpi-summary?hospitalId=${encodeURIComponent(hospitalId)}`,
    LICENSE_ALERTS: (hospitalId: string) => `hr/license-alerts?hospitalId=${encodeURIComponent(hospitalId)}`,

    // Biometric (ZKTeco webhook receiver)
    BIOMETRIC_PUNCH: 'hr/biometric/punch',
  },
} as const;

// Default headers
export const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
} as const; 