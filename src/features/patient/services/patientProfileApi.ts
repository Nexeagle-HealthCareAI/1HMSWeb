import { apiClient } from '@/services/axiosClient';
import { API_ENDPOINTS } from '@/app/api';

// The server sends the age with its unit (Y, M or D). The form works in whole years: a baby of 6 months shows as 0.
export const ageInYears = (p: { ageYears?: number | null; age?: number | null; ageUnit?: string | null }): number => {
  if (p.ageYears != null) return p.ageYears;
  if (p.age == null) return 0;
  const unit = (p.ageUnit || 'Y').toUpperCase();
  if (unit.startsWith('M')) return Math.floor(p.age / 12);
  if (unit.startsWith('D')) return 0;
  return p.age;
};

// Patient Profile Types
export interface PatientProfileData {
  registrationId: string;
  hospitalId: string;
  patientId: string;
  fullName: string;
  mobile: string;
  ageYears: number;
  // As saved on the patient: the server sends the age and its unit (Y, M or D). ageYears is worked out from them.
  age?: number | null;
  ageUnit?: string | null;
  sex: string;
  addressLine1: string;
  city: string;
  state: string | null;
  country: string;
  pincode: string;
  insuranceId: string | null;
  paymentMode: string | null;
  registeredAt: string;
  registeredBy: string;
  bloodGroup?: string | null;
  allergies?: string | null;
  email?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
  block?: string | null;
  alternateMobile?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  abhaId?: string | null;
}

export interface UpdatePatientProfileData {
  hospitalId: string;
  patientId: string;
  fullName: string;
  mobile: string;
  ageYears: number;
  // Sent only when the age was changed in the form (the server reads age and ageUnit, not ageYears).
  age?: number;
  ageUnit?: string;
  sex: string;
  addressLine1: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  insuranceId: string;
  paymentMode: string;
  bloodGroup?: string;
  allergies?: string;
  email?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  block?: string;
  alternateMobile?: string;
  guardianName?: string;
  guardianRelation?: string;
  // Set when the server asked for a reason (or an admin's approval) for a correction to name, age or gender.
  patientChangeReason?: string;
  patientChangeIdentityDocumentSeen?: boolean;
}

export interface UpdatePatientProfileResponse {
  success: boolean;
  message: string;
}

// Patient Profile API Service
export const patientProfileApi = {
  /**
   * Get patient profile details
   */
  getPatientProfile: async (hospitalId: string, patientId: string): Promise<PatientProfileData> => {
    const endpoint = API_ENDPOINTS.PATIENTS.GET_PROFILE_DETAILS(hospitalId, patientId);
    const data = await apiClient.get<PatientProfileData>(endpoint);
    return { ...data, ageYears: ageInYears(data) };
  },

  /**
   * Update patient profile details
   */
  updatePatientProfile: async (
    hospitalId: string,
    patientId: string,
    data: UpdatePatientProfileData
  ): Promise<UpdatePatientProfileResponse> => {
    const endpoint = API_ENDPOINTS.PATIENTS.UPDATE_PROFILE_DETAILS(hospitalId, patientId);
    // The server reads age and ageUnit. ageYears is only for the form, so it is not sent.
    const { ageYears: _ageYears, ...body } = data;
    return apiClient.put<UpdatePatientProfileResponse>(endpoint, body);
  },

  /**
   * Get visit summary PDF URL
   */
  getVisitSummary: async (appointmentId: string): Promise<{ success: boolean; message: string; pdfUrl: string | null }> => {
    // Using exact path format requested by user:
    // .../patient/visit-summary/appointmentId=...
    return apiClient.get<{ success: boolean; message: string; pdfUrl: string | null }>(
      `/patient/visit-summary/appointmentId=${appointmentId}`
    );
  },
};
