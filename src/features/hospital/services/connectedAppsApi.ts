import { apiClient } from '@/services/axiosClient';

// Settings -> Connected apps. 1HMSAPI ConnectedAppsController (/connected-apps, admin_panel only).
// A hospital admin connects NexMarket, ticks what it may do, gets the key once, and can change, pause or revoke it.

export interface OpdScope { on: boolean; contact: boolean; address: boolean; ageSex: boolean; problem: boolean; amount: boolean }
export interface IpdScope { on: boolean; contact: boolean; address: boolean; ageSex: boolean; diagnosis: boolean; bill: boolean; insurance: boolean }

export interface LinkScopes {
  bookOpd: boolean;
  requestAdmission: boolean;
  prescriptions: boolean;
  discharge: boolean;
  opd: OpdScope;
  ipd: IpdScope;
  doctorIds: string[];
  recordsFrom?: string | null;
}

export const emptyScopes = (): LinkScopes => ({
  bookOpd: false,
  requestAdmission: false,
  prescriptions: false,
  discharge: false,
  opd: { on: false, contact: false, address: false, ageSex: false, problem: false, amount: false },
  ipd: { on: false, contact: false, address: false, ageSex: false, diagnosis: false, bill: false, insurance: false },
  doctorIds: [],
  recordsFrom: null,
});

export const PERMISSION_LABELS: Record<string, string> = {
  book_opd: 'Book OPD',
  request_admission: 'Request admissions',
  prescriptions: 'Prescriptions',
  discharge: 'Discharge letters',
  opd_records: 'OPD records',
  ipd_records: 'IPD records',
};

export type AppStatus = 'active' | 'paused' | 'revoked';

export interface ConnectedApp {
  id: string;
  appName: string;
  keyHint: string;
  status: AppStatus;
  scopes: LinkScopes;
  permissions: string[];
  createdAt: string;
  createdBy?: string | null;
  lastUsedAt?: string | null;
  callsToday: number;
}

export interface ActivityRow {
  at: string;
  action: string;
  what: string;
  patient?: string | null;
  records?: number | null;
  result: 'done' | 'refused' | 'failed' | string;
}

export interface DoctorOption { id: string; name: string }

const errorText = (e: unknown, fallback: string) => {
  const m = (e as { response?: { data?: { message?: string; Message?: string } } })?.response?.data;
  return m?.message ?? m?.Message ?? fallback;
};

export const connectedAppsApi = {
  list: async (hospitalId: string): Promise<ConnectedApp[]> =>
    ((await apiClient.get('/connected-apps', { params: { hospitalId } })) as { items?: ConnectedApp[] })?.items ?? [],
  doctors: async (hospitalId: string): Promise<DoctorOption[]> =>
    ((await apiClient.get('/connected-apps/doctors', { params: { hospitalId } })) as { items?: DoctorOption[] })?.items ?? [],
  create: async (hospitalId: string, scopes: LinkScopes, appName = 'NexMarket'): Promise<{ id: string; key: string; keyHint: string; permissions: string[] }> =>
    (await apiClient.post('/connected-apps', { hospitalId, appName, scopes })),
  setScopes: async (hospitalId: string, id: string, scopes: LinkScopes) =>
    (await apiClient.put(`/connected-apps/${id}/scopes`, { hospitalId, scopes })),
  pause: async (hospitalId: string, id: string) => (await apiClient.post(`/connected-apps/${id}/pause`, { hospitalId })),
  resume: async (hospitalId: string, id: string) => (await apiClient.post(`/connected-apps/${id}/resume`, { hospitalId })),
  revoke: async (hospitalId: string, id: string) => (await apiClient.post(`/connected-apps/${id}/revoke`, { hospitalId })),
  activity: async (hospitalId: string, id: string, page = 1): Promise<{ items: ActivityRow[]; more: boolean }> =>
    (await apiClient.get(`/connected-apps/${id}/activity`, { params: { hospitalId, page } })),
  errorText,
};
