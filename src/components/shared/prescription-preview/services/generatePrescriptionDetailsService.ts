import { apiClient } from '@/services/axiosClient';
import { API_ENDPOINTS } from '@/app/api';

export interface GeneratePrescriptionDetailsRequest {
  appointmentId: string;
  patientId: string;
  hospitalId: string;
  doctorId: string;
  appointmentDate?: string;
  // Client-known display name, not sent to the backend — only used to label the header when
  // buildPreviewBlob falls back to the system-generated default letterhead (no dedicated
  // "doctor by id" lookup exists on the frontend; the callers already have this from the
  // appointment row they're printing from).
  doctorName?: string;
}

export interface PrescriptionTemplateDescriptor {
  prescriptionSettingsId: string | null;
  hospitalId: string | null;
  doctorId: string | null;
  headerHeight: number;
  footerHeight: number;
  contentLeftMargin: number;
  contentRightMargin: number;
  overFlowPage: boolean;
  fontFamily: string | null;
  fontSize: number;
  fontWeight: string | null;
  textColour: string | null;
  uri: string | null;
  validUpto?: number; // Number of days the prescription is valid
  useSystemDefaultLetterhead?: boolean;
  createdBy: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface PrescriptionVitalsBp {
  sys: number;
  dia: number;
}

export interface PrescriptionVitals {
  bp: PrescriptionVitalsBp;
  pulse: number;
  tempC: number;
  spo2: number;
  heightCm: number;
  weightKg: number;
  bmi: number;
}

export interface PrescriptionPatientDetail {
  patientId: string;
  name: string;
  age: number;
  ageUnit?: string;
  sex: string;
  address: string;
  contact: string;
  mobile?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  insuranceId?: string;
  referrerName?: string | null;
  referrerRelation?: string | null;
  referrerType?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
}

export interface PrescriptionPatientData {
  patientDetails: PrescriptionPatientDetail[];
  vitals: PrescriptionVitals;
}

export interface PrescriptionMedication {
  drugName: string;
  dose: string;
  route: string;
  frequency: string;
  duration: string;
  instructions: string;
  saltName: string;
  displayOrder: number | null;
}

export interface PrescriptionNonPharmacologicalAdvice {
  advice: string;
  duration: string;
  notes: string;
  isBold?: boolean;
}

export interface PrescriptionCertificate {
  type: string;
  content: string;
  issuedDate: string;
  fromDate: string;
  toDate: string;
  fitnessStatus: string;
  remarks: string;
  category: string;
}

export interface PrescriptionReferral {
  referredTo: {
    specialty: string;
    doctorName: string;
  };
  clinicalSummary: string;
}

export interface PrescriptionFollowUp {
  followUpOn: string;
  reason: string;
  patientInstructions: string;
  referralEnabled: boolean;
  referral?: PrescriptionReferral;
}

export interface PrescriptionImmunization {
  name: string;
  status: string;
  date: string;
  nextDueDate: string;
  doseNumber: number;
  remarks: string;
}

export interface PrescriptionOrders {
  investigations: string[];
  procedures: string[];
}

export interface GeneratePrescriptionDetailsPayload {
  template: PrescriptionTemplateDescriptor;
  patientData: PrescriptionPatientData;
  chiefComplaint: string;
  history: string;
  comorbidity: string;
  examination: string;
  systemicExamination?: string;
  diagnosis: string;
  orders: PrescriptionOrders;
  medications: PrescriptionMedication[];
  nonPharmacologicalAdvice: PrescriptionNonPharmacologicalAdvice[];
  privateNotes: string;
  certificates: PrescriptionCertificate;
  followUp: PrescriptionFollowUp;
  immunizations: PrescriptionImmunization[];
  customFields?: { key: string; label?: string; value?: string }[];
  validUpto?: number; // Number of days the prescription is valid
  validUptoDate?: string; // Pre-calculated date from server
  // Backend-rendered QR (NexEagle logo centered) encoding the WhatsApp-delivery link -- no
  // client-side QR generation involved, see prescriptionPreviewService.ts.
  qrImageBytes?: ArrayBuffer;
  drawings?: { url: string; label?: string }[];
  /** Doc Board D56: one line for "Admission advised: ...". Client-side only, printed after the sections, never sent to the server. */
  admissionAdvised?: string;
}

export interface GeneratePrescriptionDetailsResponse {
  success: boolean;
  message: string;
  appointmentId: string;
  validUptoDate?: string;
  data: GeneratePrescriptionDetailsPayload;
}

export const generatePrescriptionDetailsService = {
  async fetch(payload: GeneratePrescriptionDetailsRequest): Promise<GeneratePrescriptionDetailsResponse> {
    const response = await apiClient.post<GeneratePrescriptionDetailsResponse>(
      API_ENDPOINTS.PRESCRIPTION.GENERATE_DETAILS,
      payload
    );
    return response;
  },
};
