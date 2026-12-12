import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = {
  get: vi.fn(), save: vi.fn(), registry: vi.fn(), registerEndpoint: vi.fn(), keys: vi.fn(), rotate: vi.fn(),
  participants: vi.fn(), refreshParticipants: vi.fn(), payers: vi.fn(), payer: vi.fn(), addPayer: vi.fn(), savePayer: vi.fn(), deletePayer: vi.fn(),
};
vi.mock('../services/claimsSettingsApi', () => ({
  claimsSettingsApi: new Proxy({}, { get: (_t, k: string) => (...a: unknown[]) => (api as Record<string, (...x: unknown[]) => unknown>)[k](...a) }),
  errorMessage: (_e: unknown, f: string) => f,
}));
const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/store', () => ({ useAuthStore: (sel: (s: { hospitalId: string }) => unknown) => sel({ hospitalId: 'h1' }) }));

import { ClaimsSettingsPage } from './ClaimsSettingsPage';
import { PayerConfigPage } from './PayerConfigPage';

const wrap = (ui: React.ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>,
);

// Invented values only.
const settings = {
  hfrId: null, hfrFromAbdm: 'IN1010000001', effectiveHfrId: 'IN1010000001', identifierTypeCode: 'NHRR',
  participantCode: null, gatewayDefaultCode: '1000000001@hcx', effectiveParticipantCode: '1000000001@hcx',
  registrationRequired: true, captureMemberId: true, env: 'sandbox', gatewayOpen: true, gatewayError: null, canEdit: true, payerRows: 1,
};
const behaviour = (o: Record<string, unknown> = {}) => ({
  payerSystem: null, programmeCode: null, programmeDisplay: null, authRequirements: null, coverageBenefits: null, checkPollSeconds: null,
  proofOfPresence: null, preauthDocumentStages: null, recordsAsFhir: null, packageMaster: null, procedureFactors: null, queryMode: null,
  taskCaseInput: null, statusEnquiry: null, claimSearch: null, dischargeStep: null, lamaDamaProcedure: null, communicationReply: null,
  customLines: null, reprocessReasons: null, reprocessMemberType: null, adjudicationDesk: null, workflowIds: null, ...o,
});

describe('Claims settings', () => {
  beforeEach(() => {
    Object.values(api).forEach(f => f.mockReset());
    toast.mockReset();
    api.get.mockResolvedValue(settings);
    api.registry.mockResolvedValue({
      code: '1000000001@hcx', name: 'Test Hospital', status: 'Active', statusWarning: false, roles: ['provider'], rolesWarning: false,
      endpointUrl: 'https://h.example/nhcx/in', publicUrl: 'https://h.example/nhcx/in', endpointVerdict: 'reaches',
      registryFingerprint: 'ab:cd', certVerdict: 'match', error: null, hosted: true, checks: null,
    });
    api.keys.mockResolvedValue({
      slots: [
        { name: 'active', fingerprint: 'ab:cd', certificateValidUntil: '2027-12-10T00:00:00Z', since: null, empty: false },
        { name: 'staged', fingerprint: null, certificateValidUntil: null, since: null, empty: true },
        { name: 'previous', fingerprint: null, certificateValidUntil: null, since: null, empty: true },
      ],
      registryFingerprint: 'ab:cd', registryMatches: 'active', activeKeyInline: false, canRotate: true, reason: null, registryError: null,
    });
    api.participants.mockResolvedValue({
      payers: { active: 2, government: 1, private: 1 }, tpas: { active: 1, government: 0, private: 1 },
      lastRefreshed: '2026-12-11T20:30:00Z', stale: false, windowYears: 10,
      rows: [{ code: '1000000002@hcx', name: 'Test Insurer', role: 'PAYER', kind: 'pvt', state: 'Bihar', active: true }],
    });
  });

  it('shows the HFR ID from ABDM read only, the registry verdicts and the insurer list', async () => {
    wrap(<ClaimsSettingsPage />);
    const hfr = await screen.findByDisplayValue('IN1010000001');
    expect(hfr).toBeDisabled();
    expect(await screen.findByText('Replies reach this server')).toBeInTheDocument();
    expect(screen.getByText("Matches this server's key")).toBeInTheDocument();
    expect(await screen.findByText('Test Insurer')).toBeInTheDocument();
    expect(screen.getByText('1 government · 1 private')).toBeInTheDocument();
  });

  it('saves the participant code and the two switches', async () => {
    api.save.mockResolvedValue({ success: true, message: 'saved' });
    wrap(<ClaimsSettingsPage />);
    fireEvent.change(await screen.findByLabelText('NHCX participant code'), { target: { value: '1000000003@hcx' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Ask for the member ID at the start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith('h1', expect.objectContaining({
      participantCode: '1000000003@hcx', captureMemberId: false, registrationRequired: true, hfrId: undefined,
    })));
  });

  it('opens an insurer row and saves only what was changed, with Use default clearing a field', async () => {
    api.payers.mockResolvedValue([
      { id: 1, kind: 'default', payerCode: null, payerName: 'GOV default', base: 'gov', active: true, changes: 0, authRequirements: 'auto', coverageBenefits: 'manual', updatedAt: null, updatedBy: null },
      { id: 3, kind: 'payer', payerCode: '1000000002@hcx', payerName: 'Test Insurer', base: 'pvt', active: true, changes: 1, authRequirements: 'auto', coverageBenefits: 'manual', updatedAt: null, updatedBy: null },
    ]);
    api.payer.mockResolvedValue({
      id: 3, kind: 'payer', payerCode: '1000000002@hcx', payerName: 'Test Insurer', base: 'pvt', active: true, note: null,
      values: behaviour({ authRequirements: 'auto' }),
      defaults: behaviour({ authRequirements: 'manual', coverageBenefits: 'manual', checkPollSeconds: 15, workflowIds: { claim: '15' } }),
      resolved: behaviour(), overrides: {},
    });
    api.savePayer.mockResolvedValue({ success: true, message: 'saved' });
    wrap(<PayerConfigPage />);
    fireEvent.click(await screen.findByText('Test Insurer'));
    expect(await screen.findAllByText('Default: When staff ask')).not.toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Use default' }));
    fireEvent.change(screen.getByLabelText('Claim'), { target: { value: '15A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.savePayer).toHaveBeenCalledWith('h1', 3, expect.objectContaining({
      values: expect.objectContaining({ authRequirements: null, workflowIds: { claim: '15A' } }),
    })));
  });
});
