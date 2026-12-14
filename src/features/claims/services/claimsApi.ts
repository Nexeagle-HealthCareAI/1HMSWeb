// The NHCX claims desk: the claim list, the policy search and the opening of a case, one case's overview and the
// discovery page. Backed by ClaimsController.cs (claims/...). Every call names the hospital.
import { ipdApiClient } from '@/services/ipdApiClient';

export interface ClaimRow {
  id: string;
  claimNo: string;
  beneficiaryName: string | null;
  memberId: string;
  productName: string | null;
  planName: string | null;
  policyCode: string | null;
  payerName: string | null;
  payerId: string | null;
  stage: string;
  subStage: string;
  status: string;
  createdAt: string;
  preauthTotal: number | null;
}

export interface ClaimList {
  total: number;
  page: number;
  pages: number;
  rows: ClaimRow[];
  tabs: Record<string, number>;
  payers: { code: string; name: string }[];
}

export interface PatientSummary { uhid: string; name: string; age: string | null; gender: string | null; mobile: string | null; abhaNumber: string | null }

export interface Policy {
  memberId: string | null;
  name: string | null;
  policyCode: string | null;
  payerId: string | null;
  processingId: string | null;
  payerName: string | null;
  productId: string | null;
  productName: string | null;
  abhaNumber: string | null;
  mobileNumber: string | null;
  photo: string | null;
  raw: unknown;
}

export interface Beneficiary {
  memberId: string | null;
  name: string | null;
  gender: string | null;
  dob: string | null;
  address: string | null;
  abhaNumber: string | null;
  photo: string | null;
  relationship: string | null;
  policyCode: string | null;
  planName: string | null;
  checked: boolean;
}

export interface NextAction { label: string; tab: string; primary: boolean }

export interface CaseView {
  id: string;
  claimNo: string;
  provisional: boolean;
  status: string;
  purpose: string | null;
  stage: string;
  subStage: string;
  beneficiaryName: string | null;
  memberId: string;
  beneficiaryMemberId: string | null;
  abhaNumber: string | null;
  mobileNumber: string | null;
  gender: string | null;
  dob: string | null;
  address: string | null;
  photo: string | null;
  relationship: string | null;
  foundBy: string | null;
  policyCode: string | null;
  productId: string | null;
  productName: string | null;
  payerId: string | null;
  payerName: string | null;
  planName: string | null;
  planPeriodStart: string | null;
  planPeriodEnd: string | null;
  inforce: boolean | null;
  outcome: string | null;
  disposition: string | null;
  authRequired: boolean | null;
  sumInsured: number | null;
  used: number | null;
  balance: number | null;
  checkedAt: string | null;
  errorMessage: string | null;
  beneficiaries: Beneficiary[];
  mustChooseMember: boolean;
  benefitItems: unknown;
  next: NextAction[];
  openQueries: number;
  patient: PatientSummary | null;
  createdAt: string;
}

export interface PayerPick { code: string; name: string; role: string; kind: 'gov' | 'pvt'; state: string; active: boolean }

export interface DiscoveryRow {
  id: string;
  status: 'waiting' | 'answered' | 'failed';
  payerId: string | null;
  payerName: string | null;
  sentAt: string | null;
  errorMessage: string | null;
  memberId: string | null;
  policyNo: string | null;
  mobile: string | null;
  aadhaarLast4: string | null;
  covers: number;
}

interface Done { success: boolean; message: string; id?: string; sent?: boolean }

const p = (hospitalId: string, extra: Record<string, unknown> = {}) => ({ params: { hospitalId, ...extra } });

export const claimsApi = {
  list: (hospitalId: string, f: { tab?: string; status?: string; payer?: string; search?: string; page?: number; patient?: string }) =>
    ipdApiClient.get<ClaimList>('/claims', p(hospitalId, f)),
  patient: (hospitalId: string, uhid: string) => ipdApiClient.get<PatientSummary>('/claims/patient', p(hospitalId, { uhid })),
  policies: (hospitalId: string, idType: string, idValue: string) =>
    ipdApiClient.get<Policy[]>('/claims/policies', { ...p(hospitalId, { idType, idValue }), timeout: 60_000 }),
  open: (hospitalId: string, body: { idType: string; idValue: string; patient?: string; policy: Policy }) =>
    ipdApiClient.post<Done>('/claims', body, { ...p(hospitalId), timeout: 60_000 }),
  get: (hospitalId: string, id: string) => ipdApiClient.get<CaseView>(`/claims/${id}`, p(hospitalId)),
  validate: (hospitalId: string, id: string) => ipdApiClient.post<Done>(`/claims/${id}/validate`, {}, { ...p(hospitalId), timeout: 60_000 }),
  chooseMember: (hospitalId: string, id: string, memberId: string) =>
    ipdApiClient.post<Done>(`/claims/${id}/member`, { memberId }, p(hospitalId)),
  discover: (hospitalId: string, body: { patient?: string; payerCode: string; policyNo?: string; memberId?: string; aadhaar?: string; mobile?: string; abha?: string; caseId?: string }) =>
    ipdApiClient.post<Done>('/claims/discover', body, { ...p(hospitalId), timeout: 60_000 }),
  useCover: (hospitalId: string, id: string, memberId: string | null) =>
    ipdApiClient.post<Done>(`/claims/${id}/cover`, { memberId }, { ...p(hospitalId), timeout: 60_000 }),
  discoveries: (hospitalId: string, patient: string) => ipdApiClient.get<DiscoveryRow[]>('/claims/discoveries', p(hospitalId, { patient })),
  payers: (hospitalId: string, search: string) => ipdApiClient.get<PayerPick[]>('/claims/payers', p(hospitalId, { search })),
  inNetwork: (hospitalId: string, code: string) =>
    ipdApiClient.get<{ onNetwork: boolean; planFetchedAt: string | null }>('/claims/payers/check', p(hospitalId, { code })),
};

// ---------------------------------------------------------------- labels (S5)

export const STAGE_LABEL: Record<string, string> = {
  eligibility: 'Draft', preauth: 'Pre-auth', enhancement: 'Pre-auth (enhancement)', discharge: 'Discharge', claim: 'Claim', payment: 'Payment',
};

type Tone = 'ok' | 'warn' | 'bad' | 'neutral' | 'info';
export const SUB_STAGE: Record<string, [string, Tone]> = {
  draft: ['Not sent', 'warn'], checking: ['Checking', 'info'], eligible: ['Policy active', 'ok'], 'not-eligible': ['Not covered', 'bad'],
  requested: ['Submitted', 'info'], resubmitted: ['Resubmitted', 'info'], answered: ['Query answered', 'info'], queried: ['Queried', 'warn'],
  approved: ['Approved', 'ok'], partial: ['Partly approved', 'warn'], rejected: ['Rejected', 'bad'], cancelling: ['Withdrawing', 'warn'],
  cancelled: ['Withdrawn', 'bad'], refused: ['Refused by NHCX', 'bad'], noticed: ['Payment started', 'info'], paid: ['Paid', 'ok'],
};

export const STATUS: Record<string, [string, Tone]> = {
  draft: ['Not checked', 'warn'], checking: ['Waiting for the insurer', 'info'], eligible: ['Policy active', 'ok'],
  'not-eligible': ['Not covered', 'bad'], error: ['Error', 'bad'],
};

export const ID_TYPES: { value: 'AbhaNumber' | 'MobileNo' | 'MemberId'; label: string; help: string }[] = [
  { value: 'AbhaNumber', label: 'ABHA number', help: '14 digits, with or without spaces or hyphens.' },
  { value: 'MobileNo', label: 'Mobile number', help: '10 digits, without the country code.' },
  { value: 'MemberId', label: 'Card or member number', help: 'As printed on the patient\'s insurance card.' },
];

/** The same checks the server makes, so a mistake shows before any call. */
export const checkIdentifier = (type: string, value: string): string | null => {
  const v = value.trim();
  if (!v) return 'Enter an identifier value to search for.';
  if (type === 'AbhaNumber' && !/^\d{14}$/.test(v.replace(/[\s-]/g, ''))) return 'An ABHA number has 14 digits.';
  if (type === 'MobileNo' && !/^\d{10}$/.test(v.replace(/[\s-]/g, '').replace(/^\+91/, ''))) return 'A mobile number has 10 digits.';
  return null;
};

export const rupees = (n: number | null | undefined) =>
  n === null || n === undefined ? '-' : '₹' + Math.round(n).toLocaleString('en-IN');

export const initials = (name?: string | null) =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?';

export const photoSrc = (photo?: string | null) =>
  !photo ? null : /^(https?:|data:)/.test(photo) ? photo : photo.startsWith('iVBORw0') ? `data:image/png;base64,${photo}` : `data:image/jpeg;base64,${photo}`;
