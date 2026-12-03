import axios from 'axios';
import { ipdApiClient } from '@/services/ipdApiClient';
import { useAuthStore } from '@/store/authStore';

const hospitalIdOrThrow = (override?: string) => {
    const id = override ?? useAuthStore.getState().getHospitalId();
    if (!id) throw new Error('Hospital ID is not available on the current user session.');
    return id;
};

const messageFrom = (err: unknown, fallback: string): string =>
    (axios.isAxiosError(err) && (err.response?.data as { message?: string } | undefined)?.message) || fallback;

// ─── Returning-patient fast search (UHID / name / mobile / Aadhaar partial / ABHA) ──
export interface PatientSearchResult {
    patientId: string;
    fullName?: string | null;
    mobile?: string | null;
    sex?: string | null;
    age?: number | null;
    city?: string | null;
}

interface SearchPatientResponse {
    items?: PatientSearchResult[];
}

// ─── Returning-patient detail (demographics for prefill + admission history) ────────
export interface AdmissionPatientDetail {
    patientId: string;
    fullName?: string | null;
    mobile?: string | null;
    ageYears?: number | null;
    /** What the API sends: age in the unit below (Y, M or D). */
    age?: number | null;
    ageUnit?: string | null;
    dateOfBirth?: string | null;
    sex?: string | null;
    bloodGroup?: string | null;
    religion?: string | null;
    nationality?: string | null;
    flatHouse?: string | null;
    street?: string | null;
    addressLine?: string | null;
    block?: string | null;
    city?: string | null;
    district?: string | null;
    state?: string | null;
    pincode?: string | null;
    country?: string | null;
    alternateMobile?: string | null;
    email?: string | null;
    emergencyContactName?: string | null;
    emergencyContactRelation?: string | null;
    emergencyContactPhone?: string | null;
    aadhaarMasked?: string | null;
    panNumber?: string | null;
    abhaId?: string | null;
}

export interface AdmissionHistoryItem {
    admissionId: string;
    admissionNo: string;
    admissionType?: string | null;
    admittedAt: string;
    dischargedAt?: string | null;
    statusCode: string;
    admissionReason?: string | null;
    diagnosis?: string | null;
    dischargeNotesPreview?: string | null;
}

export interface GetPatientAdmissionsResponse {
    success?: boolean;
    message?: string;
    patient?: AdmissionPatientDetail | null;
    admissions: AdmissionHistoryItem[];
}

// ─── Admit (register-or-reuse patient + open admission) ─────────────────────────────
export type AdmissionTypeCode = 'EMERGENCY' | 'ELECTIVE' | 'DAYCARE' | 'LAMA';

export interface AdmitPatientPayload {
    patientId?: string | null;        // present => returning patient (demographics refreshed)
    fullName?: string;
    mobile?: string;
    ageYears?: number | null;
    ageUnit?: 'Y' | 'M' | 'D';
    dateOfBirth?: string | null;
    sex?: string;
    bloodGroup?: string;
    religion?: string;
    nationality?: string;

    flatHouse?: string;
    street?: string;
    addressLine?: string;
    block?: string;
    city?: string;
    district?: string;
    state?: string;
    pincode?: string;
    country?: string;

    alternateMobile?: string;
    email?: string;
    emergencyContactName?: string;
    emergencyContactRelation?: string;
    emergencyContactPhone?: string;

    aadhaarNumber?: string;
    panNumber?: string;
    abhaId?: string;

    admissionType?: AdmissionTypeCode;
    primaryDoctorId?: string;          // admitting consultant
    admittedAt?: string | null;
    expectedDischargeAt?: string | null;
    admissionReason?: string;
    diagnosis?: string;
    admissionToken?: string;
    // Elective only: patient hasn't physically arrived yet — creates a PRE_ADMIT admission instead
    // of a completed one; confirm arrival later via admissionApi.confirmArrival.
    isPreRegistration?: boolean;

    referralSource?: 'SELF' | 'DOCTOR' | 'HOSPITAL' | 'OTHER' | '';
    referralName?: string;
    // Set when the referrer was picked/created via the Referrer master (DOCTOR/OTHER cases) —
    // the same hospital-wide Referrer entity OPD appointment booking uses.
    referredByReferrerId?: string;
    // Structured "referred/transferred in from an outside facility" — distinct from referralSource/
    // referralName above, which track referral commission, not provenance.
    referringFacilityName?: string;
    referringFacilityType?: 'PHC' | 'NURSING_HOME' | 'HOSPITAL' | 'OTHER' | '';
    referringFacilityContact?: string;

    // ── Payer branch (CASH is fully wired; TPA/SCHEME are capture-only in Phase 1) ──
    payerType?: 'CASH' | 'TPA' | 'SCHEME';
    depositExpected?: number | null;
    enableIpdBilling?: boolean;        // opens an IPD billing encounter; default true server-side
    clientRequestId?: string;         // offline-resync idempotency key
    bedId?: string | null;            // optional bed to assign at admit time

    // Coverage detail — only meaningful when payerType is TPA / SCHEME.
    payerName?: string;
    policyOrBeneficiaryNo?: string;
    preAuthNo?: string;
    packageCode?: string;
    sanctionedAmount?: number | null;
    entitledRoomCategory?: string;     // drives the bed-entitlement warning + TPA-split proration

    // Optional OT Plan picked in the wizard — pre-fills EntitledRoomCategory server-side (when not
    // explicitly supplied) and snapshots ProcedureName/SuggestedIcuLevel onto the admission.
    otPlanId?: string;
    // Free-text plan name when the desired plan isn't in the OT Plan list — stored the same as a
    // real plan's name would be. Ignored server-side if otPlanId is also supplied.
    customOtPlanText?: string;
    // Optional Package Type picked in the wizard, from the hospital's Package Type master (same
    // master used by Advise Admission / OT Plan editor) — snapshotted (name) onto the admission.
    packageTypeId?: string | null;
    // Set when admitting from a Referred Admissions board row — that referral is atomically marked
    // CONVERTED server-side, in the same transaction that creates this admission.
    referralId?: string;
}

export interface AdmitPatientResponse {
    success?: boolean;
    message?: string;
    admissionId?: string;
    admissionNo?: string;
    patientId?: string;
    isNewPatient?: boolean;
    admittedAt?: string;
    wasExisting?: boolean;
    statusCode?: string;    // ADMITTED, or PRE_ADMIT when isPreRegistration was set
    encounterId?: string | null;
    payerType?: string | null;
    bedId?: string | null;
    bedAssignmentId?: string | null;
}

export interface ConfirmArrivalResponse {
    success?: boolean;
    message?: string;
    admissionId?: string;
    admittedAt?: string;
    bedId?: string | null;
    bedAssignmentId?: string | null;
}

export interface HospitalDoctorItem {
    doctorId: string;
    fullName?: string | null;
    departmentName?: string | null;
}

interface GetHospitalDoctorsResponse {
    success?: boolean;
    doctors?: HospitalDoctorItem[];
}

// ─── Active admissions (real data — every currently-open admission for the hospital) ─
export type AdmissionStatusFilter = 'ACTIVE' | 'DISCHARGED' | 'ALL';

export interface ActiveAdmissionItem {
    admissionId: string;
    admissionNo: string;
    admissionToken?: string | null;
    admissionType?: string | null;
    statusCode: string;
    payerType: string;
    admittedAt: string;
    expectedDischargeAt?: string | null;
    admissionReason?: string | null;
    diagnosis?: string | null;
    depositExpected?: number | null;
    primaryDoctorId?: string | null;
    primaryDoctorName?: string | null;
    referralSource?: string | null;
    referralName?: string | null;
    referredByReferrerId?: string | null;
    referringFacilityName?: string | null;
    referringFacilityType?: string | null;
    referringFacilityContact?: string | null;
    patientId?: string | null;
    patientName?: string | null;
    patientAge?: number | null;
    patientSex?: string | null;
    patientAddress?: string | null;
    mobile?: string | null;
    bedCode?: string | null;      // null => no bed assigned yet
    wardName?: string | null;
    encounterId?: string | null;
    payerName?: string | null;
    policyOrBeneficiaryNo?: string | null;
    preAuthNo?: string | null;
    packageCode?: string | null;
    sanctionedAmount?: number | null;
    entitledRoomCategory?: string | null;   // drives the bed-entitlement warning at assign/transfer

    // OT Plan picked at admit time, if any — frozen snapshot, not live. Feeds the Surgery Case
    // procedure-name pre-fill and ICU hint.
    otPlanProcedureNameSnapshot?: string | null;
    otPlanSuggestedIcuLevel?: string | null;

    // Package Type picked at admit time, if any — frozen snapshot, not live.
    packageTypeNameSnapshot?: string | null;
}

export interface AdmissionDoctorHistoryItem {
    assignmentId: string;
    doctorId: string;
    doctorName?: string | null;
    assignedAt: string;
    assignedBy?: string | null;
    unassignedAt?: string | null;
    unassignedBy?: string | null;
    statusCode: string;   // ACTIVE | REPLACED
}

interface GetAdmissionDoctorHistoryResponse {
    success?: boolean;
    message?: string;
    items?: AdmissionDoctorHistoryItem[];
}

export interface ChangeAdmittingDoctorResponse {
    success?: boolean;
    message?: string;
    assignmentId?: string;
    doctorId?: string;
    assignedAt?: string;
}

export interface AdmissionReferrerHistoryItem {
    assignmentId: string;
    referralSource: string;   // SELF | DOCTOR | OTHER
    referrerId?: string | null;
    referrerName?: string | null;
    referrerType?: string | null;
    assignedAt: string;
    assignedBy?: string | null;
    unassignedAt?: string | null;
    unassignedBy?: string | null;
    statusCode: string;   // ACTIVE | REPLACED
}

interface GetAdmissionReferrerHistoryResponse {
    success?: boolean;
    message?: string;
    items?: AdmissionReferrerHistoryItem[];
}

export interface ChangeAdmissionReferrerResponse {
    success?: boolean;
    message?: string;
    assignmentId?: string;
    assignedAt?: string;
}

export interface UpdateAdmissionDetailsPayload {
    admissionId: string;
    primaryDoctorId?: string;
    admissionReason?: string;
    diagnosis?: string;
    expectedDischargeAt?: string;
    payerType?: string;
    depositExpected?: number;
    referralSource?: string;
    referralName?: string;
    referredByReferrerId?: string;
    // Snapshotted onto the AdmissionReferrerAssignment history row alongside referralName.
    referrerType?: string;
    referringFacilityName?: string;
    referringFacilityType?: string;
    referringFacilityContact?: string;
}

export interface UpsertAdmissionCoveragePayload {
    admissionId: string;
    payerName?: string;
    policyOrBeneficiaryNo?: string;
    preAuthNo?: string;
    packageCode?: string;
    sanctionedAmount?: number;
    entitledRoomCategory?: string;
}

interface GetActiveAdmissionsResponse {
    success?: boolean;
    message?: string;
    items?: ActiveAdmissionItem[];
}

// ─── Duplicate detection ────────────────────────────────────────────────────────
export type DuplicateConfidence = 'ABHA_VERIFIED' | 'NEAR_CERTAIN' | 'PROBABLE' | 'POSSIBLE';

export interface DuplicateMatch {
    patientId: string;
    fullName?: string | null;
    mobile?: string | null;
    ageYears?: number | null;
    sex?: string | null;
    city?: string | null;
    similarity: number;
    confidence: DuplicateConfidence;
    matchedOn: string[];
}

export interface CheckDuplicatesPayload {
    fullName?: string;
    mobile?: string;
    dateOfBirth?: string | null;
    aadhaarNumber?: string;
    abhaId?: string;
    excludePatientId?: string;
}

interface CheckDuplicatesResponse {
    success?: boolean;
    matches?: DuplicateMatch[];
}

const MOCK_ADMISSIONS_INTERNAL: ActiveAdmissionItem[] = [
    {
        admissionId: '1', admissionNo: 'ADM-2026-0481', admissionType: 'EMERGENCY', statusCode: 'ADMITTED',
        payerType: 'CASH', admittedAt: new Date().toISOString(), patientId: 'UHID-100482', patientName: 'Rajesh Kumar Sharma',
        patientAge: 54, patientSex: 'M', bedCode: 'ICU-04', wardName: 'ICU', payerName: null,
        primaryDoctorId: 'd1', primaryDoctorName: 'Dr. Meera Kulkarni', referralSource: 'DOCTOR', referralName: 'Dr. Kavita Menon (ENT)',
        admissionReason: 'Chest pain, suspected ACS', diagnosis: 'Acute coronary syndrome — under evaluation',
        entitledRoomCategory: 'GENERAL'
    },
    {
        admissionId: '2', admissionNo: 'ADM-2026-0480', admissionType: 'ELECTIVE', statusCode: 'ADMITTED',
        payerType: 'INSURANCE', admittedAt: new Date().toISOString(), patientId: 'UHID-100199', patientName: 'Anita Deshpande',
        patientAge: 41, patientSex: 'F', bedCode: 'GW-12', wardName: 'General Ward', payerName: 'Star Health',
        primaryDoctorId: 'd2', primaryDoctorName: 'Dr. Arjun Rao'
    },
    {
        admissionId: '3', admissionNo: 'ADM-2026-0479', admissionType: 'ELECTIVE', statusCode: 'PRE_ADMIT',
        payerType: 'TPA', admittedAt: new Date().toISOString(), patientId: 'UHID-100777', patientName: 'Mohammed Faiz',
        patientAge: 33, patientSex: 'M', bedCode: null, wardName: null, payerName: 'MediAssist',
    },
    {
        admissionId: '4', admissionNo: 'ADM-2026-0477', admissionType: 'EMERGENCY', statusCode: 'ADMITTED',
        payerType: 'CASH', admittedAt: new Date().toISOString(), patientId: 'UHID-100051', patientName: 'Sunita Rani',
        patientAge: 67, patientSex: 'F', bedCode: null, wardName: null, payerName: null,
    },
    {
        admissionId: '5', admissionNo: 'ADM-2026-0475', admissionType: 'DAYCARE', statusCode: 'ADMITTED',
        payerType: 'CGHS', admittedAt: new Date().toISOString(), patientId: 'UHID-100634', patientName: 'Vikram Singh Rathore',
        patientAge: 48, patientSex: 'M', bedCode: 'PVT-03', wardName: 'Private', payerName: 'CGHS Delhi',
    },
];

const MOCK_DOCTORS_INTERNAL: HospitalDoctorItem[] = [
    { doctorId: 'd1', fullName: 'Dr. Meera Kulkarni', departmentName: 'Cardiology' },
    { doctorId: 'd2', fullName: 'Dr. Arjun Rao', departmentName: 'Orthopedics' },
];

export const admissionApi = {
    /** District, state and post office of an Indian pincode, from India Post's directory in the API; null when unknown. */
    lookupPincode: async (pincode: string): Promise<{ district: string; state: string; locality: string } | null> => {
        const r = await ipdApiClient.get<{ success: boolean; data?: { district: string; state: string; locality: string } }>(`/locations/pincode/${encodeURIComponent(pincode)}`);
        return r?.success && r.data ? r.data : null;
    },
    searchPatients: (searchText: string, hospitalId?: string): Promise<PatientSearchResult[]> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            const q = searchText.toLowerCase();
            return Promise.resolve(
                MOCK_ADMISSIONS_INTERNAL
                    .filter(a => (a.patientName ?? '').toLowerCase().includes(q) || (a.patientId ?? '').toLowerCase().includes(q))
                    .map(a => ({ patientId: a.patientId!, fullName: a.patientName, mobile: a.mobile, sex: a.patientSex, age: a.patientAge }))
            );
        }
        return ipdApiClient
            .get<SearchPatientResponse>('/patient/search', {
                params: { searchText, hospitalId: id },
            })
            .then(r => r.items ?? []);
    },

    getPatientAdmissions: (patientId: string, hospitalId?: string): Promise<GetPatientAdmissionsResponse> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            const match = MOCK_ADMISSIONS_INTERNAL.find(a => a.patientId === patientId);
            return Promise.resolve({
                success: true,
                patient: match ? {
                    patientId: match.patientId!,
                    fullName: match.patientName,
                    sex: match.patientSex,
                    ageYears: match.patientAge,
                } : null,
                admissions: match ? [{
                    admissionId: match.admissionId,
                    admissionNo: match.admissionNo,
                    admissionType: match.admissionType,
                    admittedAt: match.admittedAt,
                    statusCode: match.statusCode,
                    admissionReason: match.admissionReason,
                    diagnosis: match.diagnosis,
                }] : [],
            });
        }
        return ipdApiClient.get<GetPatientAdmissionsResponse>('/admission/patient', {
            params: { hospitalId: id, patientId },
        });
    },

    getActiveAdmissions: (statusFilter?: AdmissionStatusFilter, hospitalId?: string): Promise<ActiveAdmissionItem[]> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            if (statusFilter === 'DISCHARGED') return Promise.resolve(MOCK_ADMISSIONS_INTERNAL.filter(m => m.statusCode === 'DISCHARGED'));
            if (statusFilter === 'ACTIVE') return Promise.resolve(MOCK_ADMISSIONS_INTERNAL.filter(m => m.statusCode !== 'DISCHARGED'));
            return Promise.resolve(MOCK_ADMISSIONS_INTERNAL);
        }
        return ipdApiClient
            .get<GetActiveAdmissionsResponse>('/admission/active', { params: { hospitalId: id, statusFilter } })
            .then(r => r.items ?? []);
    },

    admit: (payload: AdmitPatientPayload, hospitalId?: string): Promise<AdmitPatientResponse> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            const admissionId = Math.random().toString();
            return Promise.resolve({
                success: true,
                admissionId,
                admissionNo: 'ADM-PREVIEW-' + Math.floor(Math.random() * 1000),
                patientId: payload.patientId || 'UHID-PREVIEW-' + Math.floor(Math.random() * 1000),
                admittedAt: new Date().toISOString(),
                statusCode: payload.isPreRegistration ? 'PRE_ADMIT' : 'ADMITTED',
            });
        }
        return ipdApiClient.post<AdmitPatientResponse>('/admission', {
            ...payload,
            hospitalId: id,
        });
    },

    confirmArrival: (admissionId: string, bedId?: string, hospitalId?: string): Promise<ConfirmArrivalResponse> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            return Promise.resolve({
                success: true,
                admissionId,
                admittedAt: new Date().toISOString(),
                bedId,
            });
        }
        return ipdApiClient.post<ConfirmArrivalResponse>('/admission/confirm-arrival', {
            hospitalId: id, admissionId, bedId: bedId || undefined,
        });
    },

    getHospitalDoctors: (hospitalId?: string): Promise<HospitalDoctorItem[]> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            return Promise.resolve(MOCK_DOCTORS_INTERNAL);
        }
        return ipdApiClient
            .get<GetHospitalDoctorsResponse>('/doctors/hospital', { params: { hospitalId: id } })
            .then(r => r.doctors ?? []);
    },

    updateDetails: async (payload: UpdateAdmissionDetailsPayload, hospitalId?: string) => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            const match = MOCK_ADMISSIONS_INTERNAL.find(a => a.admissionId === payload.admissionId);
            if (match) {
                if (payload.primaryDoctorId) {
                    const doc = MOCK_DOCTORS_INTERNAL.find(d => d.doctorId === payload.primaryDoctorId);
                    if (doc) {
                        match.primaryDoctorId = doc.doctorId;
                        match.primaryDoctorName = doc.fullName;
                    }
                }
                if (payload.admissionReason) match.admissionReason = payload.admissionReason;
                if (payload.diagnosis) match.diagnosis = payload.diagnosis;
                if (payload.payerType) match.payerType = payload.payerType;
            }
            return Promise.resolve({ success: true });
        }
        try {
            return await ipdApiClient.put('/admission/details', { ...payload, hospitalId: id });
        } catch (err) {
            throw new Error(messageFrom(err, 'Could not update admission details.'));
        }
    },

    upsertCoverage: async (payload: UpsertAdmissionCoveragePayload, hospitalId?: string) => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            return Promise.resolve({ success: true });
        }
        try {
            return await ipdApiClient.put('/admission/coverage', { ...payload, hospitalId: id });
        } catch (err) {
            throw new Error(messageFrom(err, 'Could not update coverage details.'));
        }
    },

    checkDuplicates: (payload: CheckDuplicatesPayload, hospitalId?: string): Promise<DuplicateMatch[]> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            return Promise.resolve([]);
        }
        return ipdApiClient
            .post<CheckDuplicatesResponse>('/patient/check-duplicates', {
                ...payload,
                hospitalId: id,
            })
            .then(r => r.matches ?? [])
            .catch(() => []);
    },

    updateStatus: async (admissionId: string, toStatus: string, hospitalId?: string) => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            const match = MOCK_ADMISSIONS_INTERNAL.find(a => a.admissionId === admissionId);
            if (match) match.statusCode = toStatus;
            return Promise.resolve({ success: true });
        }
        try {
            return await ipdApiClient.post('/admission/status', {
                hospitalId: id,
                admissionId,
                toStatus,
            });
        } catch (err) {
            throw new Error(messageFrom(err, 'Could not update admission status.'));
        }
    },

    changeDoctor: async (admissionId: string, doctorId: string, hospitalId?: string): Promise<ChangeAdmittingDoctorResponse> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            const match = MOCK_ADMISSIONS_INTERNAL.find(a => a.admissionId === admissionId);
            const doc = MOCK_DOCTORS_INTERNAL.find(d => d.doctorId === doctorId);
            if (match && doc) {
                match.primaryDoctorId = doc.doctorId;
                match.primaryDoctorName = doc.fullName;
            }
            return Promise.resolve({ success: true, assignmentId: 'new-da', doctorId, assignedAt: new Date().toISOString() });
        }
        try {
            return await ipdApiClient.post('/admission/doctor', { hospitalId: id, admissionId, doctorId });
        } catch (err) {
            throw new Error(messageFrom(err, 'Could not change the admitting doctor.'));
        }
    },

    getDoctorHistory: (admissionId: string, hospitalId?: string): Promise<AdmissionDoctorHistoryItem[]> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            return Promise.resolve([]);
        }
        return ipdApiClient
            .get<GetAdmissionDoctorHistoryResponse>('/admission/doctor/history', { params: { hospitalId: id, admissionId } })
            .then(r => r.items ?? []);
    },

    changeReferrer: async (
        admissionId: string,
        referral: { referralSource: 'SELF' | 'DOCTOR' | 'OTHER'; referrerId?: string | null; referrerName?: string | null; referrerType?: string | null },
        hospitalId?: string,
    ): Promise<ChangeAdmissionReferrerResponse> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            const match = MOCK_ADMISSIONS_INTERNAL.find(a => a.admissionId === admissionId);
            if (match) {
                match.referralSource = referral.referralSource;
                match.referralName = referral.referrerName;
                match.referredByReferrerId = referral.referrerId;
            }
            return Promise.resolve({ success: true, assignmentId: 'new-ra', assignedAt: new Date().toISOString() });
        }
        try {
            return await ipdApiClient.post('/admission/referrer', { hospitalId: id, admissionId, ...referral });
        } catch (err) {
            throw new Error(messageFrom(err, 'Could not change the referrer.'));
        }
    },

    getReferrerHistory: (admissionId: string, hospitalId?: string): Promise<AdmissionReferrerHistoryItem[]> => {
        const id = hospitalIdOrThrow(hospitalId);
        if (id === 'PREVIEW-HOSPITAL') {
            return Promise.resolve([]);
        }
        return ipdApiClient
            .get<GetAdmissionReferrerHistoryResponse>('/admission/referrer/history', { params: { hospitalId: id, admissionId } })
            .then(r => r.items ?? []);
    },
};
