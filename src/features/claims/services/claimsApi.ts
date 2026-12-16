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

export interface PreauthDetails {
  admissionDate: string | null; dischargeDate: string | null; savedAt: string | null; estimate: number | null; today: string;
  diagnoses: { icd10Code: string; icd10Display: string | null; snomedCode: string | null; dxType: 'provisional' | 'final' }[];
  team: { doctorId: string; role: string; name: string | null; specialty: string | null }[];
}
export interface DoctorOption { id: string; name: string; specialty: string | null; hprId: string | null }
export interface FormItem { linkId: string | null; type: string | null; text: string; required: boolean; depth: number; options: string[]; initial: string | null }
export interface LegForm { id: number | null; url: string; title: string; kind: string | null; stage: 'pre' | 'post'; missing: boolean; consent: boolean; items: FormItem[]; answers: Record<string, string> }
export interface DocumentRow { id: number; filename: string; contentType: string; label: string | null; code: string | null; stage: string; size: number; uploadedAt: string; source: string; sentAt: string | null; sentKind: string | null }
export interface NamedDocument { code: string; display: string | null; forCode: string | null; stage: string; attached: DocumentRow | null }
/** One beneficiary verification attempt (D31), never with its token. */
export interface BioAttempt {
  id: number; stage: string; method: string; status: string; createdAt: string; verifiedAt: string | null;
  tokenValid: boolean; refreshable: boolean; tokenExpiresAt: string | null; refreshExpiresAt: string | null; message: string | null;
}
export interface BioView { required: boolean; stage: string; attempts: BioAttempt[]; preauth: BioAttempt | null; discharge: BioAttempt | null; refusal: string | null }
export interface BioStep { attempt: BioAttempt; qrUrl: string | null; captureStatus: string | null; message: string }

export interface LineNote { sequence: number; code: string | null; display: string | null; note: string }
export interface LegItem { sequence: number; code: string | null; display: string | null }
/** One message from the insurer outside a verdict (D23): a question, a notification or a note. */
export interface PayerMessage {
  id: number; stage: string; kind: 'query' | 'notification' | 'note'; status: string; receivedAt: string; senderCode: string | null;
  claimRef: string | null; reasonCode: string | null; reasonWords: string | null; questions: string[]; remarks: string | null;
  replyText: string | null; replyDocuments: DocumentRow[]; replyItems: LineNote[]; answeredAt: string | null; acknowledgedAt: string | null;
  errorMessage: string | null;
}
export interface CommunicationView {
  preauth: PayerMessage[]; claim: PayerMessage[]; openQueries: number; documents: DocumentRow[]; named: NamedDocument[];
  preauthItems: LegItem[]; claimItems: LegItem[]; codes: Record<string, string>; resubmitMode: boolean; payerName: string | null;
}

export type Leg = 'preauth' | 'claim';
export interface PaymentRow {
  id: number; title: string; paymentStatus: string | null; initiated: boolean; amount: number | null; currency: string | null; paymentDate: string | null;
  utr: string | null; claimRef: string | null; receivedAt: string; ackStatus: string; acknowledgedAt: string | null; ackError: string | null;
  billingStatus: string | null; billingError: string | null; billingPostedAt: string | null;
  lines: { reference: string | null; type: string | null; date: string | null; amount: number | null }[];
}
/** The Payments tab (S12). */
export interface PaymentsView { notices: number; shortfall: number | null; paidTotal: number; approved: number | null; payments: PaymentRow[] }
export interface StayRow { admissionId: string; patientId: string; patientName: string | null; mrn: string | null; admissionNo: string; admittedAt: string; dischargedAt: string | null; status: string; doctor: string | null }
export interface AdmissionCard { linked: StayRow | null; candidates: StayRow[]; blocked: string | null; who: string | null; abha: string | null }
export interface QuoteLine { kind: string; code: string; display: string | null; quantity: number; amount: number }
/** The Claim tab (S11). */
export interface ClaimView {
  open: boolean; closed: string | null; admission: AdmissionCard;
  discharge: { mode: string | null; stage: string | null; date: string | null; surgeryDate: string | null; death: string | null };
  dischargeMin: string | null; dischargeMax: string; lamaProcedure: string | null; collapsed: boolean; dischargeStep: boolean;
  status: string | null; statusLabel: string | null; nextKind: string | null; nextLabel: string | null; refusal: string | null;
  quote: QuoteLine[]; quoteTotal: number; requestedAmount: number | null; approvedAmount: number | null; eligibleAmount: number | null;
  submittedAmount: number | null; outcome: string | null; adjudication: string | null; disposition: string | null; queryNote: string | null;
  replyText: string | null; errorMessage: string | null; submittedAt: string | null; settledAt: string | null; claimRef: string | null;
  sentAs: string | null; items: PreauthSend['items']; acknowledged: boolean; dischargeStatus: string | null; dischargeDisposition: string | null;
  dischargeApproved: number | null; openQueries: number;
}

export interface EnquiryRow {
  id: number; kind: string; stage: string | null; status: string; requestedAt: string; answeredAt: string | null;
  answer: string | null; detail: string | null; errorMessage: string | null;
}

/** The withdrawal and "where it stands" part of the pre-authorisation (S9). */
export interface PreauthCancel {
  canCancel: boolean; cancelRefusal: string | null; canAskStatus: boolean; statusRefusal: string | null;
  cancelReason: string | null; cancelReasonLabel: string | null; cancelNote: string | null; cancelRequestedAt: string | null;
  withdrawnNumber: string | null; withdrawnRef: string | null; automatic: boolean; autoCancelHours: number; autoCancelAt: string | null;
  enquiries: EnquiryRow[]; reasons: Record<string, string>;
}

export interface PreauthSend {
  status: string | null; nextKind: string | null; nextLabel: string | null; refusal: string | null; detailsSaved: boolean;
  submittedAt: string | null; settledAt: string | null; errorMessage: string | null; preauthRef: string | null; outcome: string | null;
  adjudication: string | null; disposition: string | null; requestedAmount: number | null; approvedAmount: number | null; eligibleAmount: number | null;
  enhancementNo: number | null; submissionKind: string | null; replyText: string | null; queryNote: string | null;
  items: { sequence?: number; status?: string; reason?: string; eligible?: number; eligpercent?: unknown; deductible?: number; deductibleReason?: string }[] | null;
  payerErrors: string[]; payerNotes: string[]; letters: { title: string; contentType: string | null; url: string | null; data: string | null }[] | null;
  added: { code: string; display: string | null; quantity: number; amount: number }[]; acknowledged: boolean; queryMode: string | null;
  payerName: string | null; linesTotal: number; lineCount: number;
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
  details: (hospitalId: string, id: string) => ipdApiClient.get<PreauthDetails>(`/claims/${id}/preauth/details`, p(hospitalId)),
  saveDetails: (hospitalId: string, id: string, body: { admissionDate: string; dischargeDate?: string; diagnoses: { code: string; type: string }[]; team: { doctorId: string; role: string }[] }) =>
    ipdApiClient.put<Done>(`/claims/${id}/preauth/details`, body, p(hospitalId)),
  icd10: (hospitalId: string, search: string) => ipdApiClient.get<{ code: string; name: string }[]>('/claims/icd10', p(hospitalId, { search })),
  doctors: (hospitalId: string) => ipdApiClient.get<DoctorOption[]>('/claims/doctors', p(hospitalId)),
  legForms: (hospitalId: string, id: string, leg: Leg = 'preauth') =>
    ipdApiClient.get<{ forms: LegForm[]; rulingAsked: boolean; proofRequired: boolean }>(`/claims/${id}/${leg}/forms`, p(hospitalId)),
  saveForm: (hospitalId: string, id: string, data: FormData, leg: Leg = 'preauth') =>
    ipdApiClient.post<Done>(`/claims/${id}/${leg}/forms`, data, { ...p(hospitalId), timeout: 120_000 }),
  documents: (hospitalId: string, id: string, leg: Leg = 'preauth') =>
    ipdApiClient.get<{ named: NamedDocument[]; attached: DocumentRow[]; codes: { code: string; label: string }[]; rulingAsked: boolean }>(`/claims/${id}/${leg}/documents`, p(hospitalId)),
  attach: (hospitalId: string, id: string, data: FormData, leg: Leg = 'preauth') =>
    ipdApiClient.post<Done>(`/claims/${id}/${leg}/documents`, data, { ...p(hospitalId), timeout: 120_000 }),
  dismiss: (hospitalId: string, id: string, code: string, restore = false, leg: Leg = 'preauth') =>
    ipdApiClient.post<Done>(`/claims/${id}/${leg}/documents/dismiss`, { code, restore }, p(hospitalId)),
  payments: (hospitalId: string, id: string) => ipdApiClient.get<PaymentsView>(`/claims/${id}/payments`, p(hospitalId)),
  acknowledgePayment: (hospitalId: string, id: string, paymentId: number) =>
    ipdApiClient.post<Done>(`/claims/${id}/payments/${paymentId}/acknowledge`, {}, { ...p(hospitalId), timeout: 120_000 }),
  postPayment: (hospitalId: string, id: string, paymentId: number) =>
    ipdApiClient.post<Done>(`/claims/${id}/payments/${paymentId}/post`, {}, { ...p(hospitalId), timeout: 120_000 }),
  claimCard: (hospitalId: string, id: string) => ipdApiClient.get<ClaimView>(`/claims/${id}/claim`, p(hospitalId)),
  linkAdmission: (hospitalId: string, id: string, admissionId: string) => ipdApiClient.post<Done>(`/claims/${id}/claim/link`, { admissionId }, p(hospitalId)),
  unlinkAdmission: (hospitalId: string, id: string) => ipdApiClient.post<Done>(`/claims/${id}/claim/unlink`, {}, p(hospitalId)),
  saveDischarge: (hospitalId: string, id: string, body: { mode: string; stage: string; date: string; surgeryDate?: string; death?: string }) =>
    ipdApiClient.put<Done>(`/claims/${id}/claim/discharge`, body, p(hospitalId)),
  submitClaim: (hospitalId: string, id: string, reply?: string) =>
    ipdApiClient.post<Done>(`/claims/${id}/claim/submit`, { reply: reply ?? null }, { ...p(hospitalId), timeout: 180_000 }),
  removeDocument: (hospitalId: string, id: string, docId: number) => ipdApiClient.delete<Done>(`/claims/${id}/documents/${docId}`, p(hospitalId)),
  openDocument: (hospitalId: string, id: string, docId: number) =>
    ipdApiClient.get<Blob>(`/claims/${id}/documents/${docId}`, { ...p(hospitalId), responseType: 'blob' }),
  sendCard: (hospitalId: string, id: string) => ipdApiClient.get<PreauthSend>(`/claims/${id}/preauth/send`, p(hospitalId)),
  submit: (hospitalId: string, id: string, reply?: string) =>
    ipdApiClient.post<Done>(`/claims/${id}/preauth/submit`, { reply }, { ...p(hospitalId), timeout: 120_000 }),
  biometric: (hospitalId: string, id: string, stage: string) => ipdApiClient.get<BioView>(`/claims/${id}/biometric`, p(hospitalId, { stage })),
  bioInit: (hospitalId: string, id: string, stage: string, method: string) =>
    ipdApiClient.post<BioStep>(`/claims/${id}/biometric/init`, { stage, method }, { ...p(hospitalId), timeout: 60_000 }),
  bioCapture: (hospitalId: string, id: string, attemptId: number) =>
    ipdApiClient.post<BioStep>(`/claims/${id}/biometric/${attemptId}/capture`, {}, { ...p(hospitalId), timeout: 60_000 }),
  bioVerify: (hospitalId: string, id: string, attemptId: number, body: { pid?: string; aadhaarEncrypted?: string; mobile?: string }) =>
    ipdApiClient.post<BioStep>(`/claims/${id}/biometric/${attemptId}/verify`, body, { ...p(hospitalId), timeout: 60_000 }),
  bioRefresh: (hospitalId: string, id: string, attemptId: number) =>
    ipdApiClient.post<BioStep>(`/claims/${id}/biometric/${attemptId}/refresh`, {}, { ...p(hospitalId), timeout: 60_000 }),
  abhaCertificate: (hospitalId: string) =>
    ipdApiClient.get<{ publicKey: string; algorithm: string }>('/claims/abha/certificate', p(hospitalId)),
  communication: (hospitalId: string, id: string) => ipdApiClient.get<CommunicationView>(`/claims/${id}/communication`, p(hospitalId)),
  reply: (hospitalId: string, id: string, queryId: number, form: FormData) =>
    ipdApiClient.post<Done>(`/claims/${id}/queries/${queryId}/reply`, form, { ...p(hospitalId), timeout: 180_000 }),
  acknowledge: (hospitalId: string, id: string, queryId: number) =>
    ipdApiClient.post<Done>(`/claims/${id}/queries/${queryId}/acknowledge`, {}, { ...p(hospitalId), timeout: 120_000 }),
  cancelCard: (hospitalId: string, id: string) => ipdApiClient.get<PreauthCancel>(`/claims/${id}/preauth/cancel`, p(hospitalId)),
  cancel: (hospitalId: string, id: string, reason: string, note: string) =>
    ipdApiClient.post<Done>(`/claims/${id}/preauth/cancel`, { reason, note }, { ...p(hospitalId), timeout: 120_000 }),
  askStatus: (hospitalId: string, id: string) =>
    ipdApiClient.post<Done>(`/claims/${id}/preauth/status`, {}, { ...p(hospitalId), timeout: 120_000 }),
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

export const PREAUTH_STATUS: Record<string, [string, Tone]> = {
  submitting: ['Waiting for the insurer', 'info'], approved: ['Approved', 'ok'], partial: ['Partly approved', 'warn'], queried: ['Insurer has a question', 'warn'],
  rejected: ['Rejected', 'bad'], cancelling: ['Withdrawing', 'warn'], cancelled: ['Withdrawn', 'bad'], error: ['Not accepted', 'bad'],
};

export const ROLES: { value: string; label: string }[] = [
  { value: 'treating', label: 'Treating doctor' }, { value: 'admitting', label: 'Admitting physician' }, { value: 'surgeon', label: 'Surgeon' },
  { value: 'anaesthetist', label: 'Anaesthetist' }, { value: 'nurse', label: 'Nursing lead' },
];

export const ANSWER_TYPE: Record<string, string> = {
  attachment: 'File', choice: 'Choice', datetime: 'Date & time', date: 'Date', time: 'Time', string: 'Text', text: 'Long text',
  boolean: 'Yes / no', integer: 'Number', decimal: 'Number', quantity: 'Number', url: 'Link',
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
