import { apiClient, axiosInstance } from '@/services/axiosClient';

// ---- Shared shapes -------------------------------------------------------------------

export interface AbdmOtpTxnResponse {
  success: boolean;
  message?: string;
  txnId?: string;
}

export interface AbdmEnrollResponse {
  success: boolean;
  message?: string;
  txnId?: string;
  abhaNumber?: string;
  abhaAddress?: string;
  fullName?: string;
  gender?: string;
  dateOfBirth?: string;
  mobile?: string;
  mobileVerified?: boolean;
  isNew?: boolean;
  abhaAccountId?: string;
  // The rest of the profile, for the registration form (VRFY_ABHA_101, 305).
  email?: string;
  address?: string;
  state?: string;
  district?: string;
  city?: string;
  pincode?: string;
  profilePhoto?: string;
  // One-time proof this ABHA was verified here: registers the patient from it.
  linkToken?: string;
}

export interface AbdmAddressSuggestionsResponse {
  success: boolean;
  message?: string;
  txnId?: string;
  suggestions: string[];
  /** "@sbx" on the sandbox, "@abdm" on live. */
  addressSuffix?: string;
}

export interface AbdmProfileResponse {
  // One-time proof returned by login/verify-otp; accounts/link requires it.
  linkToken?: string;
  success: boolean;
  message?: string;
  // Authenticated session handle from a just-completed OTP verification — pass to the
  // profile-update calls below while it's still live (~20 min).
  txnId?: string;
  abhaNumber?: string;
  abhaAddress?: string;
  fullName?: string;
  gender?: string;
  dateOfBirth?: string;
  mobile?: string;
  email?: string;
  // Base64 JPEG, when ABDM sends one.
  profilePhoto?: string;
  address?: string;
  state?: string;
  district?: string;
  city?: string;
  pincode?: string;
  // false: a non-KYC ABHA, which cannot download a card.
  kycVerified?: boolean;
}

// A patient of this hospital, as the registration step shows it beside the ABHA.
export interface AbhaPatientSummary {
  patientId: string;
  fullName?: string;
  mobile?: string;
  email?: string;
  sex?: string;
  age?: number;
  ageUnit?: string;
  dateOfBirth?: string;
  addressLine?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  abhaId?: string;
  registeredAt?: string;
  matchedOn: string[];
}

export interface MatchAbhaPatientResponse {
  success: boolean;
  message?: string;
  // The patient this ABHA is already on (VRFY_ABHA_308).
  alreadyLinked?: AbhaPatientSummary | null;
  // Patients who may be this person (CRT_ABHA_116), best first.
  candidates: AbhaPatientSummary[];
}

export interface RegisterAbhaPatientRequest {
  hospitalId: string;
  linkToken?: string;
  profileShareId?: string | null;
  // An existing patient to put the ABHA on; empty registers a new one.
  patientId?: string;
  // Editable fields only: name, date of birth and gender are the ABHA's and are not sent.
  mobile?: string;
  email?: string;
  addressLine?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
}

export interface RegisterAbhaPatientResponse {
  success: boolean;
  message?: string;
  patientId?: string;
  created?: boolean;
  abhaAccountId?: string;
  // The ABHA is already on this patient: nothing was saved.
  alreadyLinkedPatientId?: string;
}

export interface SaveAbhaAccountResponse {
  success: boolean;
  message?: string;
  abhaAccountId?: string;
}

export interface AbhaAccountSummary {
  abhaAccountId: string;
  abhaNumber: string;
  abhaAddress?: string;
  fullName?: string;
  gender?: string;
  dateOfBirth?: string;
  mobile?: string;
  email?: string;
  source: string;
  linkedPatientId?: string;
  createdAt: string;
  createdBy?: string;
}

export interface GetAbhaAccountsResponse {
  success: boolean;
  message?: string;
  accounts: AbhaAccountSummary[];
}

export interface AbdmUpdateResponse {
  success: boolean;
  message?: string;
  mobile?: string;
  email?: string;
}

export interface AbdmFindAbhaCandidate {
  index: number;
  abhaNumber: string;
  name?: string;
  gender?: string;
  abhaAddress?: string;
}

export interface AbdmFindAbhaSearchResponse {
  success: boolean;
  message?: string;
  txnId?: string;
  candidates: AbdmFindAbhaCandidate[];
}

// "Scan Health Facility QR": a patient scans the counter QR in their ABHA app and ABDM pushes
// their profile to our callback — these are those received profiles.
export interface AbdmProfileShareItem {
  profileShareId: string;
  counterId?: string;
  abhaNumber?: string;
  abhaAddress?: string;
  fullName?: string;
  gender?: string;
  dateOfBirth?: string;
  mobile?: string;
  address?: string;
  statusCode: 'NEW' | 'HANDLED' | string;
  receivedAt: string;
  // Set when a patient here already carries this ABHA number (a returning patient).
  existingPatientId?: string;
  existingPatientName?: string;
  // The scan registered this patient itself, and the counter token sent back to the ABHA app.
  registeredByScan?: boolean;
  tokenNumber?: string;
  tokenExpiresAt?: string;
}

export interface GetAbdmProfileSharesResponse {
  success: boolean;
  message?: string;
  items: AbdmProfileShareItem[];
}

export interface AbdmFacilityResponse {
  success: boolean;
  hipId?: string;
  // Base of the counter QR's URL; empty when this environment has none configured.
  qrBaseUrl: string;
}

// ---- API -------------------------------------------------------------------------------

export const abdmApi = {
  getFacility: (hospitalId: string) =>
    apiClient.get<AbdmFacilityResponse>(`/abdm/facility?hospitalId=${encodeURIComponent(hospitalId)}`),

  saveFacility: (hospitalId: string, hipId: string) =>
    apiClient.put<{ success: boolean; message?: string }>('/abdm/facility', { hospitalId, hipId }),

  getProfileShares: (hospitalId: string, opts?: { counterId?: string; status?: 'NEW' | 'HANDLED' }) => {
    const qs = new URLSearchParams({ hospitalId });
    if (opts?.counterId) qs.set('counterId', opts.counterId);
    if (opts?.status) qs.set('status', opts.status);
    return apiClient.get<GetAbdmProfileSharesResponse>(`/abdm/profile-shares?${qs.toString()}`);
  },

  handleProfileShare: (hospitalId: string, profileShareId: string) =>
    apiClient.post<{ success: boolean; message?: string }>(
      `/abdm/profile-shares/${encodeURIComponent(profileShareId)}/handle?hospitalId=${encodeURIComponent(hospitalId)}`, {}),

  // Platform-wide (not per hospital): points ABDM at this API's public callback URL.
  registerBridgeUrl: () =>
    apiClient.post<{ message?: string; abdmResponse?: string }>('/abdm/bridge/register', {}),

  // Links the saved facility ID to this software as HIP and HIU with ABDM's facility registry.
  // Without it ABDM refuses every record-linking call with ABDM-1035 "Invalid HIP ID".
  linkFacilityServices: (hospitalId: string, hipName?: string) =>
    apiClient.post<{ success: boolean; message?: string; facilityId?: string; hipName?: string; abdmResponse?: string }>(
      '/abdm/facility/link-services', { hospitalId, ...(hipName ? { hipName } : {}) }),

  getAccounts: (hospitalId: string) =>
    apiClient.get<GetAbhaAccountsResponse>(`/abdm/accounts?hospitalId=${encodeURIComponent(hospitalId)}`),

  // Removes the local hospital record only — does not deactivate/delete the ABHA number itself.
  removeAccount: (hospitalId: string, abhaAccountId: string) =>
    apiClient.delete<{ success: boolean; message?: string }>(`/abdm/accounts/${encodeURIComponent(abhaAccountId)}?hospitalId=${encodeURIComponent(hospitalId)}`),

  // Create ABHA — Aadhaar OTP
  // The server owns the consent wording and its version; the screen shows exactly what this returns.
  // text is NHA's terms and conditions; declarations are the five ticked one by one (CRT_ABHA_102).
  getConsentText: () =>
    apiClient.get<{
      code: string; version: string; text: string; declarations?: string[];
      workerConfirmation?: string; beneficiaryConfirmationTemplate?: string;
    }>('/abdm/consent/text'),

  // Records that the patient (or guardian) agreed. The returned consentId must accompany the Aadhaar OTP request (valid 30 min, 3 OTPs).
  recordConsent: (
    hospitalId: string, consentVersion: string, givenBy: 'PATIENT' | 'GUARDIAN', subjectName?: string,
    ticks?: { declarations: boolean[]; workerConfirmed: boolean; beneficiaryConfirmed: boolean },
  ) =>
    apiClient.post<{ success: boolean; message?: string; consentId?: string; expiresAt?: string; recordedAt?: string; recordedBy?: string }>(
      '/abdm/consent', { hospitalId, consentVersion, givenBy, subjectName, ...(ticks ?? {}) }),

  // resend: ABDM resends the OTP of the request already open for this consent, instead of starting a new one.
  generateAadhaarOtp: (hospitalId: string, aadhaarNumber: string, consentId: string, resend = false) =>
    apiClient.post<AbdmOtpTxnResponse>('/abdm/aadhaar/generate-otp', { hospitalId, aadhaarNumber, consentId, ...(resend ? { resend: true } : {}) }),

  // mobile is mandatory on ABDM's side even when it matches the Aadhaar-linked number.
  verifyAadhaarOtp: (hospitalId: string, txnId: string, otp: string, mobile: string) =>
    apiClient.post<AbdmEnrollResponse>('/abdm/aadhaar/verify-otp', { hospitalId, txnId, otp, mobile }),

  generateMobileOtp: (hospitalId: string, txnId: string, mobile: string) =>
    apiClient.post<AbdmOtpTxnResponse>('/abdm/mobile/generate-otp', { hospitalId, txnId, mobile }),

  verifyMobileOtp: (hospitalId: string, txnId: string, otp: string) =>
    apiClient.post<AbdmEnrollResponse>('/abdm/mobile/verify-otp', { hospitalId, txnId, otp }),

  // hospitalId only places the call in that hospital's activity log.
  getAbhaAddressSuggestions: (txnId: string, hospitalId?: string) =>
    apiClient.get<AbdmAddressSuggestionsResponse>(
      `/abdm/abha-address/suggestions?txnId=${encodeURIComponent(txnId)}${hospitalId ? `&hospitalId=${encodeURIComponent(hospitalId)}` : ''}`
    ),

  createAbhaAddress: (hospitalId: string, txnId: string, abhaAddress: string) =>
    apiClient.post<AbdmEnrollResponse>('/abdm/abha-address', { hospitalId, txnId, abhaAddress }),

  // Link existing ABHA — Mobile/Aadhaar OTP login
  // otpSystem is where the OTP goes: the ABHA mobile ('abdm') or the Aadhaar mobile ('aadhaar'). An ABHA number or an ABHA
  // address can be verified either way (test cases VRFY_ABHA_101, 102, 201, 202).
  requestLoginOtp: (hospitalId: string, loginId: string, loginHint: 'mobile' | 'aadhaar' | 'abha-number' | 'abha-address', otpSystem: 'abdm' | 'aadhaar') =>
    apiClient.post<AbdmOtpTxnResponse>('/abdm/login/generate-otp', { hospitalId, loginId, loginHint, otpSystem }),

  // loginHint must match what was passed to requestLoginOtp for this txnId — ABDM validates the
  // verify call's scope strictly against it.
  // An ABHA address login also sends back the address and where its OTP went.
  verifyLoginOtp: (
    hospitalId: string, txnId: string, otp: string, loginHint: 'mobile' | 'aadhaar' | 'abha-number' | 'abha-address',
    address?: { loginId: string; otpSystem: 'abdm' | 'aadhaar' },
  ) =>
    apiClient.post<AbdmProfileResponse>('/abdm/login/verify-otp', { hospitalId, txnId, otp, loginHint, ...(address ?? {}) }),

  // Linking is server-verified: the API stores the profile ABDM returned for this one-time linkToken (from verifyLoginOtp), never the
  // demographics a client sends. The token is single-use and expires after 15 minutes.
  // A profile the patient shared by scanning the counter QR has no OTP and no linkToken: the API then saves from its own
  // record of that share (profileShareId), which ABDM delivered.
  saveLinkedAccount: (hospitalId: string, profile: AbdmProfileResponse, profileShareId?: string | null) =>
    apiClient.post<SaveAbhaAccountResponse>('/abdm/accounts/link', {
      hospitalId, linkToken: profile.linkToken, ...(profileShareId && !profile.linkToken ? { profileShareId } : {}),
    }),

  // Registering a patient from a verified ABHA. match reads the proof without using it; register uses it.
  matchAbhaPatient: (hospitalId: string, linkToken?: string, profileShareId?: string | null) =>
    apiClient.post<MatchAbhaPatientResponse>('/abdm/patients/match', {
      hospitalId, linkToken, ...(profileShareId && !linkToken ? { profileShareId } : {}),
    }),

  registerAbhaPatient: (request: RegisterAbhaPatientRequest) =>
    apiClient.post<RegisterAbhaPatientResponse>('/abdm/patients/register', {
      ...request, ...(request.profileShareId && !request.linkToken ? {} : { profileShareId: undefined }),
    }),

  // Edit profile — re-verify via OTP (requestLoginOtp/verifyLoginOtp above) to get a live
  // sessionTxnId, then update mobile (OTP-gated) or email (direct) using it.
  requestUpdateMobileOtp: (hospitalId: string, sessionTxnId: string, newMobile: string) =>
    apiClient.post<AbdmOtpTxnResponse>('/abdm/profile/mobile/generate-otp', { hospitalId, sessionTxnId, newMobile }),

  verifyUpdateMobileOtp: (hospitalId: string, abhaNumber: string, sessionTxnId: string, updateTxnId: string, otp: string) =>
    apiClient.post<AbdmUpdateResponse>('/abdm/profile/mobile/verify-otp', { hospitalId, abhaNumber, sessionTxnId, updateTxnId, otp }),

  updateEmail: (hospitalId: string, abhaNumber: string, sessionTxnId: string, newEmail: string) =>
    apiClient.post<AbdmUpdateResponse>('/abdm/profile/email', { hospitalId, abhaNumber, sessionTxnId, newEmail }),

  // Read-only ABDM-side artifacts — same live sessionTxnId as the profile-update calls above.
  getProfile: (hospitalId: string, sessionTxnId: string) =>
    apiClient.get<AbdmProfileResponse>(`/abdm/profile?hospitalId=${encodeURIComponent(hospitalId)}&sessionTxnId=${encodeURIComponent(sessionTxnId)}`),

  // QR code / ABHA card are binary (image or PDF) — fetched as a blob rather than through the
  // JSON-only apiClient wrapper, with the object URL left for the caller to revoke.
  getQrCodeBlobUrl: async (hospitalId: string, sessionTxnId: string): Promise<string> => {
    const response = await axiosInstance.get(
      `/abdm/profile/qr-code?hospitalId=${encodeURIComponent(hospitalId)}&sessionTxnId=${encodeURIComponent(sessionTxnId)}`,
      { responseType: 'blob' }
    );
    return URL.createObjectURL(response.data as Blob);
  },

  // Fetches the raw card blob so the caller can preview it before deciding to download —
  // downloadBlob below does the actual save-to-disk from an already-fetched blob.
  getAbhaCardBlob: async (hospitalId: string, sessionTxnId: string): Promise<Blob> => {
    const response = await axiosInstance.get(
      `/abdm/profile/abha-card?hospitalId=${encodeURIComponent(hospitalId)}&sessionTxnId=${encodeURIComponent(sessionTxnId)}`,
      { responseType: 'blob' }
    );
    return response.data as Blob;
  },

  downloadBlob: (blob: Blob, filenameBase: string): void => {
    const extension = blob.type === 'application/pdf' ? 'pdf' : blob.type.startsWith('image/') ? blob.type.split('/')[1] : 'bin';
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenameBase}.${extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  // §7.6 Find ABHA — for a holder who has a mobile/Aadhaar but doesn't remember their ABHA
  // number/address. Step 3 (verify) reuses verifyLoginOtp above — same endpoint/response shape.
  findAbhaSearch: (hospitalId: string, value: string, searchBy: 'mobile' | 'aadhaar') =>
    apiClient.post<AbdmFindAbhaSearchResponse>('/abdm/find/search', { hospitalId, value, searchBy }),

  findAbhaGenerateOtp: (hospitalId: string, txnId: string, index: number, searchBy: 'mobile' | 'aadhaar') =>
    apiClient.post<AbdmOtpTxnResponse>('/abdm/find/generate-otp', { hospitalId, txnId, index, searchBy }),

  // §8.4/§8.5 Deactivate / Re-activate ABHA
  requestDeactivateOtp: (hospitalId: string, sessionTxnId: string, abhaNumber: string, otpSystem: 'abdm' | 'aadhaar') =>
    apiClient.post<AbdmOtpTxnResponse>('/abdm/profile/deactivate/generate-otp', { hospitalId, sessionTxnId, abhaNumber, otpSystem }),

  verifyDeactivateOtp: (hospitalId: string, sessionTxnId: string, deactivateTxnId: string, otp: string, reason: string) =>
    apiClient.post<AbdmUpdateResponse>('/abdm/profile/deactivate/verify-otp', { hospitalId, sessionTxnId, deactivateTxnId, otp, reason }),

  requestReactivateOtp: (hospitalId: string, abhaNumber: string) =>
    apiClient.post<AbdmOtpTxnResponse>('/abdm/profile/reactivate/generate-otp', { hospitalId, abhaNumber }),

  verifyReactivateOtp: (hospitalId: string, txnId: string, otp: string) =>
    apiClient.post<AbdmProfileResponse>('/abdm/profile/reactivate/verify-otp', { hospitalId, txnId, otp }),

  // ---- M2: link visits (care contexts) to the patient's ABHA ----------------------------
  // Starts linking and returns at once; linkStatus says where it has got to, and later reads of
  // getCareContexts show it move on as ABDM's callbacks arrive.
  linkCareContext: (hospitalId: string, sourceType: AbdmCareContextSource, sourceId: string) =>
    apiClient.post<AbdmCareContextResponse>('/abdm/care-contexts/link', { hospitalId, sourceType, sourceId }),

  getCareContexts: (hospitalId: string, patientId?: string) =>
    apiClient.get<AbdmCareContextListResponse>(
      `/abdm/care-contexts?hospitalId=${encodeURIComponent(hospitalId)}${patientId ? `&patientId=${encodeURIComponent(patientId)}` : ''}`),

  getM2Readiness: (hospitalId: string) =>
    apiClient.get<AbdmM2Readiness>(`/abdm/m2/readiness?hospitalId=${encodeURIComponent(hospitalId)}`),

  getExchanges: (hospitalId: string, take = 100) =>
    apiClient.get<AbdmExchangeListResponse>(`/abdm/exchanges?hospitalId=${encodeURIComponent(hospitalId)}&take=${take}`),

  getInboundRequests: (hospitalId: string, take = 100) =>
    apiClient.get<AbdmInboundListResponse>(`/abdm/inbound-requests?hospitalId=${encodeURIComponent(hospitalId)}&take=${take}`),
};

// ---- M2 shapes ---------------------------------------------------------------------------

export type AbdmCareContextSource = 'OPD' | 'IPD';
export type AbdmLinkStatus = 'NOT_LINKED' | 'TOKEN_REQUESTED' | 'LINK_REQUESTED' | 'LINKED' | 'FAILED';

export interface AbdmCareContext {
  careContextId: string;
  patientId: string;
  sourceType: AbdmCareContextSource;
  sourceId: string;
  referenceNumber: string;
  display: string;
  hiTypes: string[];
  abhaAddress?: string | null;
  linkStatus: AbdmLinkStatus;
  lastErrorCode?: string | null;
  lastErrorMessage?: string | null;
  linkedAt?: string | null;
  updatedAt: string;
}

export interface AbdmCareContextResponse {
  success: boolean;
  message?: string;
  careContext?: AbdmCareContext;
}

export interface AbdmCareContextListResponse {
  success: boolean;
  message?: string;
  careContexts: AbdmCareContext[];
}

export interface AbdmReadinessIssue {
  level: 'blocker' | 'warning';
  text: string;
}

export interface AbdmM2Readiness {
  success: boolean;
  message?: string;
  hipId?: string | null;
  bridgeSettingsPresent: boolean;
  lastCallbackAt?: string | null;
  issues: AbdmReadinessIssue[];
}

export type AbdmExchangeStatus = 'SENT' | 'ACCEPTED' | 'DONE' | 'REFUSED' | 'ANSWERED' | 'NO_ANSWER';

export interface AbdmExchange {
  requestId: string;
  kind: string;
  subjectRef?: string | null;
  status: AbdmExchangeStatus;
  httpStatus?: number | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  sentAt: string;
  acceptedAt?: string | null;
  answeredAt?: string | null;
  waitMs?: number | null;
  callbackPath?: string | null;
  callbackHeaders?: string | null;
}

export interface AbdmExchangeListResponse {
  success: boolean;
  message?: string;
  callbackWindowSeconds: number;
  exchanges: AbdmExchange[];
}

export interface AbdmInboundRequest {
  path: string;
  verdict: string;
  facilityId?: string | null;
  headerNames: string;
  receivedAt: string;
  processedAt?: string | null;
  processError?: string | null;
  unanswered: boolean;
}

export interface AbdmInboundListResponse {
  success: boolean;
  message?: string;
  requests: AbdmInboundRequest[];
}

/** Backend DateTime values are naive UTC — read them as UTC, not local time. */
export const abdmUtc = (iso: string) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);

/** What each link status means to a receptionist: the step, not a spinner. */
export const abdmLinkStatusText = (c: Pick<AbdmCareContext, 'linkStatus' | 'lastErrorCode' | 'lastErrorMessage'>): string => {
  switch (c.linkStatus) {
    case 'TOKEN_REQUESTED': return 'Asking ABDM for a link token';
    case 'LINK_REQUESTED': return 'Linking this visit with ABDM';
    case 'LINKED': return 'Linked to the patient\'s ABHA';
    case 'FAILED':
      return c.lastErrorCode === 'ABDM-1092'
        ? 'ABDM still remembers an earlier refused request for this patient. That first refusal names the cause; wait a few minutes before trying again.'
        : `Link failed${c.lastErrorCode ? ` (${c.lastErrorCode})` : ''}: ${c.lastErrorMessage ?? 'no reason given'}`;
    default: return 'Not linked to ABHA';
  }
};

/** ABDM keeps a refused link-token request for at least ~69 s and answers a repeat with
 * ABDM-1092, so a retry inside that window cannot work. */
export const abdmCanRetry = (c: Pick<AbdmCareContext, 'linkStatus' | 'lastErrorCode' | 'updatedAt'>): boolean =>
  c.linkStatus === 'NOT_LINKED'
  || (c.linkStatus === 'FAILED' && (c.lastErrorCode !== 'ABDM-1092' || Date.now() - abdmUtc(c.updatedAt).getTime() > 3 * 60_000));
