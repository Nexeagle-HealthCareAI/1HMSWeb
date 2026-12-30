import React, { useEffect, useState } from 'react';
import { PatientProfilePage } from './PatientProfilePage';
import { patientProfileApi, type PatientProfileData } from '../services/patientProfileApi';
import { timelineApi, type TimelineApiResponse, type TimelineEventData } from '../services/timelineApi';
import { voiceRxApi } from '../services/voiceRxApi';
import { generatePrescriptionDetailsService } from '@/components/shared/prescription-preview/services/generatePrescriptionDetailsService';
import { vitalsApi, type PatientVitalsResponse } from '../services/vitalsApi';
import { eprescriptionApi, type EPrescriptionDraftReq, type LookupDetailsResponse } from '../services/eprescriptionApi';
import { prescriptionFieldConfigApi } from '@/features/doctor/services/prescriptionFieldConfigApi';
import {
  prescriptionFieldLayoutApi,
  DEFAULT_PRESCRIPTION_FIELDS,
  type PrescriptionFieldConfigItem,
  type GetFieldLayoutResponse,
  type UpdateFieldLayoutResponse,
} from '@/features/prescription/services/prescriptionFieldLayoutApi';
import { personalizedDataApi, type PersonalizedDataResponse } from '@/features/prescription/services/personalizedDataApi';
import { useAuthStore } from '@/store/authStore';

/**
 * DEV-ONLY preview harness for the "write a prescription" flow (PatientProfilePage, opened when a
 * doctor clicks a UHID/patient ID from Doc Board). Mocks the read endpoints hit on initial mount:
 * patientProfileApi.getPatientProfile, eprescriptionApi.getDraft/getLookupDetails,
 * timelineApi.getEvents, vitalsApi.fetchVitals, prescriptionFieldConfigApi.getFieldPreferences.
 * Also mocks prescriptionFieldLayoutApi.getFieldLayout/updateFieldLayout with an in-memory store so
 * the "Prescription Fields" sheet's Save button actually persists within the session. Other write
 * actions (save/submit draft, personalized-data upsert) are not mocked — this is otherwise a
 * read-only visual check. Routed at /rx-preview?patientId=UHID-1001&appointmentId=apt-1 only under
 * import.meta.env.DEV (see AppRoutes).
 */

const MOCK_PROFILE: PatientProfileData = {
  registrationId: 'reg-1',
  hospitalId: 'PREVIEW-HOSPITAL',
  patientId: 'UHID-1001',
  fullName: 'Rajesh Kumar Sharma',
  mobile: '98200 11223',
  ageYears: 45,
  sex: 'Male',
  addressLine1: '12 MG Road',
  city: 'Pune',
  state: 'Maharashtra',
  country: 'India',
  pincode: '411001',
  insuranceId: null,
  paymentMode: 'CASH',
  registeredAt: new Date().toISOString(),
  registeredBy: 'PREVIEW-USER',
  bloodGroup: 'O+',
  allergies: 'Penicillin, Dust',
  email: 'rajesh.sharma@example.com',
};

patientProfileApi.getPatientProfile = async (): Promise<PatientProfileData> => {
  await new Promise(r => setTimeout(r, 150));
  return MOCK_PROFILE;
};

timelineApi.getEvents = async (): Promise<TimelineApiResponse> => {
  await new Promise(r => setTimeout(r, 100));
  // Two past visits so the consult page's Past visits panel has something to show (step 4).
  const visit = (o: Partial<TimelineEventData>): TimelineEventData => ({
    apptID: '', appDate: '', status: 'Completed', statusJsonHistory: [], vitalsJson: {} as TimelineEventData['vitalsJson'],
    chiefComplaint: '', history: '', comorbidity: '', examination: '', diagnosis: '',
    orders: { investigations: [], procedures: [] } as unknown as TimelineEventData['orders'],
    medications: [], nonPharmacologicalAdvice: [], privateNotes: '',
    certificates: {} as TimelineEventData['certificates'], followUp: {} as TimelineEventData['followUp'],
    immunizations: [], attachments: [], ...o,
  });
  return {
    success: true, message: 'ok', data: [{ patientID: 'UHID-1001', hospitalId: 'PREVIEW-HOSPITAL', doctorId: 'PREVIEW-USER', timelineData: [
      visit({
        apptID: 'apt-old-1', appDate: '2026-11-12T10:30:00', doctorId: 'PREVIEW-USER', doctorName: 'Dr. Preview',
        chiefComplaint: 'Headache, giddiness for 1 week', diagnosis: 'Essential hypertension',
        examination: 'BP 150/96, no focal deficit',
        vitalsJson: { bp: { sys: 150, dia: 96 }, pulse: 84, tempC: 36.7, spo2: 98, heightCm: 170, weightKg: 74, bmi: 25.6 } as unknown as TimelineEventData['vitalsJson'],
        medications: [
          { drugName: 'Amlodipine 5 mg', dose: '1 tab', route: 'Oral', frequency: '1-0-0', duration: '30 days', instructions: 'After food', saltName: 'Amlodipine' },
          { drugName: 'Paracetamol 650 mg', dose: '1 tab', route: 'Oral', frequency: 'SOS(PRN)', duration: '5 days', instructions: '', saltName: 'Paracetamol' },
        ] as unknown as TimelineEventData['medications'],
        privateNotes: 'Check adherence next visit',
      }),
      visit({
        apptID: 'apt-old-2', appDate: '2026-08-03T17:00:00', doctorId: 'OTHER-DOC', doctorName: 'Dr. Mehta',
        chiefComplaint: 'Sore throat', diagnosis: 'Acute pharyngitis',
        medications: [{ drugName: 'Azithromycin 500 mg', dose: '1 tab', route: 'Oral', frequency: '1-0-0', duration: '3 days', instructions: 'Before food', saltName: 'Azithromycin' }] as unknown as TimelineEventData['medications'],
        privateNotes: 'Other doctor note (must not show)',
      }),
    ] }],
  };
};

// Print preview (step 6): a sample saved prescription, shaped like the server's answer, so the
// preview PDF can be checked here. Nothing is sent to the server.
generatePrescriptionDetailsService.fetch = async () => ({
  success: true, message: 'ok', appointmentId: 'apt-1',
  data: {
    template: {
      prescriptionSettingsId: null, hospitalId: 'PREVIEW-HOSPITAL', doctorId: 'PREVIEW-USER', headerHeight: 40, footerHeight: 20,
      contentLeftMargin: 15, contentRightMargin: 15, overFlowPage: true, fontFamily: null, fontSize: 11, fontWeight: null,
      textColour: null, uri: null, useSystemDefaultLetterhead: true, createdBy: null, createdAtUtc: '', updatedAtUtc: '',
    },
    patientData: {
      patientDetails: [{ patientId: 'UHID-1001', name: 'Rajesh Kumar Sharma', age: 45, ageUnit: 'Year', sex: 'Male', address: '', contact: '' }],
      vitals: { bp: { sys: 120, dia: 80 }, pulse: 76, tempC: 36.8, spo2: 98, heightCm: 170, weightKg: 72, bmi: 24.9 },
    },
    chiefComplaint: 'Fever and cough for 3 days; Sore throat', history: '', comorbidity: '',
    examination: 'Throat congested; Chest clear', diagnosis: 'Acute viral upper respiratory infection',
    orders: { investigations: ['CBC'], procedures: [] },
    medications: [
      { drugName: 'Paracetamol 650 mg', dose: '1 tab', route: 'Oral', frequency: '1-1-1', duration: '3 days', instructions: 'After food', saltName: 'Paracetamol', displayOrder: 1 },
      { drugName: 'Cetirizine 10 mg', dose: '1 tab', route: 'Oral', frequency: '0-0-1', duration: '5 days', instructions: 'At bedtime', saltName: 'Cetirizine', displayOrder: 2 },
    ],
    nonPharmacologicalAdvice: [{ advice: 'Warm fluids', duration: '', notes: '' }, { advice: 'Rest', duration: '', notes: '' }],
    privateNotes: 'Private note (must not print)',
    certificates: { type: 'FIT_TO_JOIN', content: '', issuedDate: '', fromDate: '', toDate: '', fitnessStatus: 'Fit', remarks: '', category: 'Fitness' },
    followUp: { followUpOn: '2027-01-04', reason: 'Review', patientInstructions: '', referralEnabled: false },
    immunizations: [{ name: 'Influenza', status: 'given', date: '2026-12-30', nextDueDate: '2027-12-30', doseNumber: 1, remarks: '' }],
  },
});

// Voice (step 5): a sample answer from the voice API, nothing sent to the server.
voiceRxApi.parse = async () => {
  await new Promise(r => setTimeout(r, 1200));
  return {
    success: true, message: 'ok',
    transcript: 'Speaker 0: Teen din se bukhar aur khansi, gale mein dard.\nSpeaker 0: Throat congested, chest clear.\nSpeaker 0: Cetirizine 10, raat ko ek, paanch din. Azithromycin 500, din mein ek baar.\nSpeaker 0: CBC karwa lijiye. Garam paani, aaram. Paanch din baad dikhaiye.',
    fields: {
      chiefComplaint: 'Sore throat', examination: 'Throat congested, chest clear',
      investigations: ['CBC'],
      medications: [
        { name: 'Cetirizine 10 mg', dose: '1 tab', frequency: '0-0-1', duration: '5 days', instructions: 'At bedtime' },
        { name: 'Azithromycin 500 mg', dose: '1 tab', frequency: '1-0-0' },
      ],
      advice: [{ advice: 'Warm fluids' }, { advice: 'Rest' }],
      followUp: { followUpOn: '5 days' },
    },
  };
};

vitalsApi.fetchVitals = async (): Promise<PatientVitalsResponse> => {
  await new Promise(r => setTimeout(r, 100));
  return { bp: { sys: 120, dia: 80 }, pulse: 76, tempC: 36.8, spo2: 98, heightCm: 170, weightKg: 72, bmi: 24.9, respiratoryRate: 16 };
};

const MOCK_DRAFT: EPrescriptionDraftReq = {
  prescriptionId: null,
  appointmentId: 'apt-1',
  patientId: 'UHID-1001',
  doctorId: 'PREVIEW-USER',
  hospitalId: 'PREVIEW-HOSPITAL',
  chiefComplaint: 'Fever and cough for 3 days',
  diagnosis: 'Acute viral upper respiratory infection',
  medications: [
    { drugName: 'Paracetamol', dose: '650mg', route: 'Oral', frequency: 'TID', duration: '3 days', instructions: 'After food', saltName: 'Paracetamol', displayOrder: 0 },
  ],
  immunizations: [
    { name: 'Influenza', status: 'given', date: new Date().toISOString().slice(0, 10), nextDueDate: '', doseNumber: 1, remarks: '' },
  ],
  certificates: [{ type: 'FITNESS', content: '', issuedDate: new Date().toISOString().slice(0, 10) }],
  loggedInUserName: 'Dr. Preview',
};

eprescriptionApi.getDraft = async () => {
  await new Promise(r => setTimeout(r, 150));
  return { success: true, message: 'ok', data: MOCK_DRAFT };
};

eprescriptionApi.getLookupDetails = async (): Promise<LookupDetailsResponse> => {
  await new Promise(r => setTimeout(r, 100));
  return { hospitalId: 'PREVIEW-HOSPITAL', doctorId: 'PREVIEW-USER', lookupType: 'all', totalTypes: 0, items: [], success: true, message: 'ok' };
};

prescriptionFieldConfigApi.getFieldPreferences = async () => {
  await new Promise(r => setTimeout(r, 100));
  return {
    success: true,
    message: 'ok',
    preference: {
      doctorId: 'PREVIEW-USER',
      vitals: true,
      chiefComplaint: true,
      history: true,
      comorbidity: true,
      examination: true,
      diagnosis: true,
      investigations: true,
      procedures: true,
      medications: true,
      privateNotes: true,
      certificatesAndNotes: true,
      immunizations: true,
      followUpAndReferral: true,
      nonPharmacologicalAdvice: true,
      attachments: true,
    },
  };
};

// In-memory store so Settings → Fields "Save" (opened via the "Prescription Fields" sheet from
// within the pad) actually persists across re-fetches within the preview session, and the pad's
// own field order/labels (also read via usePrescriptionFieldLayout) update reactively through the
// shared react-query cache — proves the update round-trip works end to end in the preview.
let mockFieldLayout: PrescriptionFieldConfigItem[] = DEFAULT_PRESCRIPTION_FIELDS.map(f => ({ ...f }));

prescriptionFieldLayoutApi.getFieldLayout = async (): Promise<GetFieldLayoutResponse> => {
  await new Promise(r => setTimeout(r, 150));
  return { success: true, message: 'ok', fields: mockFieldLayout.map(f => ({ ...f })) };
};

prescriptionFieldLayoutApi.updateFieldLayout = async (_doctorId: string, fields: PrescriptionFieldConfigItem[]): Promise<UpdateFieldLayoutResponse> => {
  await new Promise(r => setTimeout(r, 150));
  mockFieldLayout = fields.map(f => ({ ...f }));
  return { success: true, message: 'Saved' };
};

// The "Prescription Fields" sheet mounts the same PrescriptionCustomizePanel used for the
// Library/personalized tab, which fetches personalizedDataApi.list on mount regardless of which
// sub-tab is active — mock it too so the sheet doesn't show a "Load failed" toast.
const mockPersonalizedData: Record<string, PersonalizedDataResponse[]> = {};

personalizedDataApi.list = async (_doctorId: string, _hospitalId: string, lookupType: string) => {
  await new Promise(r => setTimeout(r, 100));
  return mockPersonalizedData[lookupType] || [];
};

personalizedDataApi.upsert = async (_doctorId: string, _hospitalId: string, lookupType: string, payload: any) => {
  await new Promise(r => setTimeout(r, 100));
  const list = mockPersonalizedData[lookupType] || [];
  const id = payload.personalId || `personal-${Date.now().toString(36)}`;
  const next = { id, personalId: id, name: payload.name, code: payload.code, shortDesc: payload.shortDesc, synonyms: payload.synonyms, usageCount: 0 };
  mockPersonalizedData[lookupType] = payload.personalId
    ? list.map(item => (item.personalId === payload.personalId ? next : item))
    : [...list, next];
  return { success: true, message: 'ok' };
};

personalizedDataApi.remove = async (_doctorId: string, _hospitalId: string, personalId: string) => {
  await new Promise(r => setTimeout(r, 100));
  Object.keys(mockPersonalizedData).forEach(key => {
    mockPersonalizedData[key] = mockPersonalizedData[key].filter(item => item.personalId !== personalId);
  });
  return { success: true, message: 'ok' };
};

const PatientProfilePagePreview: React.FC = () => {
  const [, setTick] = useState(0);
  useEffect(() => {
    useAuthStore.setState({ hospitalId: 'PREVIEW-HOSPITAL', userId: 'PREVIEW-USER', doctorId: 'PREVIEW-USER', userRole: 'Doctor' });
    if (!window.location.search.includes('patientId')) {
      const url = new URL(window.location.href);
      url.searchParams.set('patientId', 'UHID-1001');
      url.searchParams.set('appointmentId', 'apt-1');
      window.history.replaceState({}, '', url.toString());
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    setTick(t => t + 1);
  }, []);

  return <PatientProfilePage />;
};

export default PatientProfilePagePreview;
