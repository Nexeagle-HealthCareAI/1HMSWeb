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
  plan: PlanRow | null;
  inForce: boolean;
  responsePollSeconds: number;
}

/** The insurance plan row at the foot of the policy check (S7). */
export interface PlanRow { status: PlanStatus; requestedAt: string | null; fetchedAt: string | null; errorMessage: string | null }

export type PlanStatus = 'fetching' | 'ready' | 'empty' | 'error';

export interface Requirement { category: string | null; categoryDisplay: string | null; code: string | null; display: string | null; form: string | null; stage: 'pre' | 'post' }

export interface PlanSummary {
  status: PlanStatus;
  requestedAt: string | null;
  fetchedAt: string | null;
  errorMessage: string | null;
  planIdentifier: string | null;
  planTitle: string | null;
  planType: string | null;
  sumInsured: number | null;
  policyDocuments: Requirement[];
  details: { period?: { start?: string; end?: string }; exclusions?: { code?: string; display?: string; statement?: string }[] } | null;
  packages: number;
  quotable: number;
  hasPackageMaster: boolean;
  categories: { code: string | null; display: string | null; count: number; quotable: number }[];
  forms: number;
  proofOfPresence: boolean;
}

export interface BenefitMatch {
  id: number; code: string; display: string | null; categoryCode: string | null; categoryDisplay: string | null;
  kind: 'Procedure' | 'Implant' | 'Benefit' | null; rate: number | null; currency: string | null; tiers: number; highestWithTier: number | null; open: boolean;
}

export interface TierView { id: number; code: string; display: string | null; amount: number }

export interface LineView {
  id: number; seq: number; kind: 'Procedure' | 'Implant' | 'Stratification'; code: string; display: string | null;
  categoryCode: string | null; categoryDisplay: string | null; unitPrice: number; quantity: number; amount: number;
  parentCode: string | null; cycle: number; custom: boolean; open: boolean; tiers: TierView[];
}

export interface RulingItem { id: number; code: string; display: string | null; categoryCode: string | null; authRequired: boolean | null; excluded: boolean | null; benefitType: string | null; allowedAmount: number | null }
export interface RulingRequirement { id: number; kind: 'document' | 'form'; code: string | null; display: string | null; formUrl: string | null; stage: string | null; forCode: string | null; atPreauth: boolean }

export interface PreauthDesk {
  inForce: boolean;
  readOnly: boolean;
  plan: PlanSummary | null;
  modes: { customLines: boolean; authRequirements: 'auto' | 'manual' | 'off'; coverageBenefits: 'auto' | 'manual' | 'off'; checkPollSeconds: number };
  lines: LineView[];
  total: number;
  implants: { code: string; display: string | null; rate: number | null; categoryCode: string | null; forCode: string }[];
  tiers: { code: string; label: string | null; rate: number | null; forCode: string; forDisplay: string | null; categoryCode: string | null }[];
  benefits: { asked: boolean; status: string | null; checkedAt: string | null; outcome: string | null; disposition: string | null; errorMessage: string | null; items: unknown; stale: boolean };
  ruling: {
    status: 'checking' | 'ready' | 'error'; requestedAt: string | null; settledAt: string | null; errorMessage: string | null;
    outcome: string | null; disposition: string | null; inforce: boolean | null; stale: boolean;
    items: RulingItem[]; now: RulingRequirement[]; later: RulingRequirement[];
  } | null;
  responsePollSeconds: number;
}

export interface LineInput { kind?: string; code?: string; categoryCode?: string | null; parentCode?: string; benefitId?: number; custom?: boolean; display?: string; unitPrice?: string }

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

  // insurance plan (S7) and line items (S8)
  fetchPlan: (hospitalId: string, id: string, refresh: boolean) =>
    ipdApiClient.post<Done>(`/claims/${id}/plan/fetch`, { refresh }, { ...p(hospitalId), timeout: 60_000 }),
  searchPlan: (hospitalId: string, id: string, f: { search?: string; category?: string; kind?: string }) =>
    ipdApiClient.get<BenefitMatch[]>(`/claims/${id}/plan/benefits`, p(hospitalId, f)),
  preauth: (hospitalId: string, id: string) => ipdApiClient.get<PreauthDesk>(`/claims/${id}/preauth`, p(hospitalId)),
  addLine: (hospitalId: string, id: string, body: LineInput) =>
    ipdApiClient.post<Done>(`/claims/${id}/lines`, body, { ...p(hospitalId), timeout: 60_000 }),
  updateLines: (hospitalId: string, id: string, lines: { id: number; quantity?: string; unitPrice?: string }[]) =>
    ipdApiClient.put<Done>(`/claims/${id}/lines`, { lines }, { ...p(hospitalId), timeout: 60_000 }),
  removeLine: (hospitalId: string, id: string, lineId: number) =>
    ipdApiClient.delete<Done>(`/claims/${id}/lines/${lineId}`, { ...p(hospitalId), timeout: 60_000 }),
  authRequirements: (hospitalId: string, id: string) =>
    ipdApiClient.post<Done>(`/claims/${id}/auth-requirements`, {}, { ...p(hospitalId), timeout: 60_000 }),
  benefitsCheck: (hospitalId: string, id: string) =>
    ipdApiClient.post<Done>(`/claims/${id}/benefits-check`, {}, { ...p(hospitalId), timeout: 60_000 }),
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

export const PLAN_STATUS: Record<PlanStatus, [string, Tone]> = {
  fetching: ['Waiting for the insurer', 'info'], ready: ['Ready', 'ok'], empty: ['No list returned', 'warn'], error: ['Error', 'bad'],
};

export const RULING_STATUS: Record<string, [string, Tone]> = {
  checking: ['Waiting for the insurer', 'info'], ready: ['Answered', 'ok'], error: ['Error', 'bad'],
};

export const LINE_KIND: Record<string, [string, Tone]> = {
  Procedure: ['Procedure', 'info'], Implant: ['Implant', 'warn'], Stratification: ['Ward / ICU', 'neutral'], Benefit: ['Cover', 'neutral'],
};

export const STAGE_CHIP: Record<string, string> = { pre: 'Pre-auth', post: 'With the claim' };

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
