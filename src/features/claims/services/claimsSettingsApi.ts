// Claims settings (NHCX): the hospital's NHCX identity, the participant registry, the encryption keys, the payers on the
// exchange and the payer configuration. Backed by ClaimsSettingsController.cs (claims/settings/...). Every call names
// the hospital; changes need the admin_panel permission on the server.
import { ipdApiClient } from '@/services/ipdApiClient';

export interface FacilitySettings {
  hfrId: string | null;
  hfrFromAbdm: string | null;
  effectiveHfrId: string;
  identifierTypeCode: string;
  participantCode: string | null;
  gatewayDefaultCode: string | null;
  effectiveParticipantCode: string | null;
  registrationRequired: boolean;
  captureMemberId: boolean;
  env: string;
  gatewayOpen: boolean;
  gatewayError: string | null;
  canEdit: boolean;
  payerRows: number;
}

export interface FacilitySettingsInput {
  hfrId?: string;
  identifierTypeCode?: string;
  participantCode?: string;
  registrationRequired?: boolean;
  captureMemberId?: boolean;
}

export interface SetupCheck { name: string; ok: boolean; detail: string }

export interface RegistryView {
  code: string | null;
  name: string | null;
  status: string | null;
  statusWarning: boolean;
  roles: string[];
  rolesWarning: boolean;
  endpointUrl: string | null;
  publicUrl: string | null;
  /** reaches, elsewhere, no-public-url, unknown */
  endpointVerdict: string;
  registryFingerprint: string | null;
  /** match, mismatch, missing, not-hosted, unknown */
  certVerdict: string;
  error: string | null;
  hosted: boolean;
  checks: SetupCheck[] | null;
}

export interface KeySlot {
  name: 'active' | 'staged' | 'previous';
  fingerprint: string | null;
  certificateValidUntil: string | null;
  since: string | null;
  empty: boolean;
}

export interface KeysView {
  slots: KeySlot[];
  registryFingerprint: string | null;
  /** active, staged, previous, neither, unknown */
  registryMatches: string;
  activeKeyInline: boolean;
  canRotate: boolean;
  reason: string | null;
  registryError: string | null;
}

export interface ParticipantCounts { active: number; government: number; private: number }
export interface ParticipantRow { code: string; name: string; role: string; kind: 'gov' | 'pvt'; state: string; active: boolean }
export interface ParticipantSummary {
  payers: ParticipantCounts;
  tpas: ParticipantCounts;
  lastRefreshed: string | null;
  stale: boolean;
  windowYears: number;
  rows: ParticipantRow[];
}

export interface PayerBehaviour {
  payerSystem: string | null;
  programmeCode: string | null;
  programmeDisplay: string | null;
  authRequirements: string | null;
  coverageBenefits: string | null;
  checkPollSeconds: number | null;
  proofOfPresence: string | null;
  preauthDocumentStages: string | null;
  recordsAsFhir: boolean | null;
  packageMaster: boolean | null;
  procedureFactors: string | null;
  queryMode: string | null;
  taskCaseInput: string | null;
  statusEnquiry: boolean | null;
  claimSearch: boolean | null;
  dischargeStep: boolean | null;
  lamaDamaProcedure: string | null;
  communicationReply: string | null;
  customLines: boolean | null;
  reprocessReasons: string | null;
  reprocessMemberType: string | null;
  adjudicationDesk: string | null;
  workflowIds: Record<string, string> | null;
}

export interface PayerRow {
  id: number;
  kind: 'default' | 'payer';
  payerCode: string | null;
  payerName: string;
  base: 'gov' | 'pvt';
  active: boolean;
  changes: number;
  authRequirements: string;
  coverageBenefits: string;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface PayerDetail {
  id: number;
  kind: 'default' | 'payer';
  payerCode: string | null;
  payerName: string;
  base: 'gov' | 'pvt';
  active: boolean;
  note: string | null;
  values: PayerBehaviour;
  defaults: PayerBehaviour;
  resolved: PayerBehaviour;
  overrides: Record<string, string>;
}

interface Done { success: boolean; message: string; id?: number }

const p = (hospitalId: string) => ({ params: { hospitalId } });

/** The server's own words for a refusal, for the red toast. */
export const errorMessage = (e: unknown, fallback: string): string => {
  const data = (e as { response?: { data?: { message?: string; Message?: string } } })?.response?.data;
  return data?.message ?? data?.Message ?? fallback;
};

export const claimsSettingsApi = {
  get: (hospitalId: string) => ipdApiClient.get<FacilitySettings>('/claims/settings', p(hospitalId)),
  save: (hospitalId: string, input: FacilitySettingsInput) => ipdApiClient.post<Done>('/claims/settings', input, p(hospitalId)),
  registry: (hospitalId: string, recheck = false) => ipdApiClient.get<RegistryView>('/claims/settings/registry', { params: { hospitalId, recheck }, timeout: 180_000 }),
  registerEndpoint: (hospitalId: string, endpointUrl: string) => ipdApiClient.post<Done>('/claims/settings/endpoint', { endpointUrl }, p(hospitalId)),
  keys: (hospitalId: string) => ipdApiClient.get<KeysView>('/claims/settings/keys', p(hospitalId)),
  rotate: (hospitalId: string, action: 'stage' | 'register' | 'activate' | 'retire', privateKey?: string, certificate?: string) => ipdApiClient.post<Done>('/claims/settings/keys', { action, privateKey, certificate }, p(hospitalId)),
  participants: (hospitalId: string, role: 'PAYER' | 'TPA', search: string) => ipdApiClient.get<ParticipantSummary>('/claims/settings/participants', { params: { hospitalId, role, search } }),
  refreshParticipants: (hospitalId: string) => ipdApiClient.post<Done>('/claims/settings/participants/refresh', {}, { ...p(hospitalId), timeout: 120_000 }),
  payers: (hospitalId: string) => ipdApiClient.get<PayerRow[]>('/claims/settings/payers', p(hospitalId)),
  payer: (hospitalId: string, id: number) => ipdApiClient.get<PayerDetail>(`/claims/settings/payers/${id}`, p(hospitalId)),
  addPayer: (hospitalId: string, payerCode: string, base: 'gov' | 'pvt') => ipdApiClient.post<Done>('/claims/settings/payers', { payerCode, base }, p(hospitalId)),
  savePayer: (hospitalId: string, id: number, input: { base?: string; active?: boolean; note?: string | null; values: PayerBehaviour }) => ipdApiClient.put<Done>(`/claims/settings/payers/${id}`, input, p(hospitalId)),
  deletePayer: (hospitalId: string, id: number) => ipdApiClient.delete<Done>(`/claims/settings/payers/${id}`, p(hospitalId)),
};
