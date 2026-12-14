import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api: Record<string, ReturnType<typeof vi.fn>> = {
  list: vi.fn(), patient: vi.fn(), policies: vi.fn(), open: vi.fn(), get: vi.fn(), validate: vi.fn(), chooseMember: vi.fn(),
  discover: vi.fn(), useCover: vi.fn(), discoveries: vi.fn(), payers: vi.fn(), inNetwork: vi.fn(),
};
vi.mock('../services/claimsApi', async () => {
  const real = await vi.importActual<typeof import('../services/claimsApi')>('../services/claimsApi');
  return { ...real, claimsApi: new Proxy({}, { get: (_t, k: string) => (...a: unknown[]) => api[k](...a) }) };
});
vi.mock('../services/claimsSettingsApi', () => ({ errorMessage: (_e: unknown, f: string) => f }));
const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/store', () => ({ useAuthStore: (sel: (s: { hospitalId: string }) => unknown) => sel({ hospitalId: 'h1' }) }));
vi.mock('@/features/billing/services/patientService', () => ({ patientService: { searchPatients: vi.fn().mockResolvedValue([]) } }));

import { ClaimsListPage } from './ClaimsListPage';
import { NewClaimPage } from './NewClaimPage';
import { ValidatingPage } from './ValidatingPage';

const wrap = (ui: React.ReactNode, path: string, route = '*') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={route} element={ui} />
        <Route path="/claims/:id/validating" element={<div>validating page</div>} />
        <Route path="/claims/:id" element={<div>case page</div>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

// Invented values only.
const person = (n: number) => ({
  memberId: `M${n}`, name: `Person ${n}`, gender: 'female', dob: '1980-01-01', address: null, abhaNumber: null, photo: null,
  relationship: n === 1 ? 'self' : 'child', policyCode: 'P1', planName: 'Plan', checked: n === 1,
});
const caseView = (o: Record<string, unknown> = {}) => ({
  id: 'c1', claimNo: 'NM-26-0SE000001', provisional: true, status: 'checking', purpose: 'validation', stage: 'eligibility', subStage: 'checking',
  beneficiaryName: null, memberId: 'M1', beneficiaryMemberId: null, abhaNumber: null, mobileNumber: null, gender: null, dob: null, address: null,
  photo: null, relationship: null, foundBy: 'Member ID · M1', policyCode: 'P1', productId: null, productName: 'Test Plan', payerId: '1000000002@hcx',
  payerName: 'Test Insurer', planName: null, planPeriodStart: null, planPeriodEnd: null, inforce: null, outcome: null, disposition: null,
  authRequired: null, sumInsured: null, used: null, balance: null, checkedAt: null, errorMessage: null, beneficiaries: [], mustChooseMember: false,
  benefitItems: null, next: [], openQueries: 0, patient: null, createdAt: '2026-12-14T08:00:00Z', ...o,
});

describe('Claims desk', () => {
  beforeEach(() => { Object.values(api).forEach(f => f.mockReset()); toast.mockReset(); });

  it('lists claims with their tabs and opens one', async () => {
    api.list.mockResolvedValue({
      total: 1, page: 1, pages: 1, tabs: { all: 1, draft: 1 }, payers: [{ code: '1000000002', name: 'Test Insurer' }],
      rows: [{ id: 'c1', claimNo: 'NM-26-0SE000001', beneficiaryName: 'Person 1', memberId: 'M1', productName: 'Test Plan', planName: null,
        policyCode: 'P1', payerName: 'Test Insurer', payerId: '1000000002@hcx', stage: 'eligibility', subStage: 'eligible', status: 'eligible',
        createdAt: '2026-12-14T08:00:00Z', preauthTotal: null }],
    });
    wrap(<ClaimsListPage />, '/claims');
    expect(await screen.findByText('Person 1')).toBeInTheDocument();
    expect(screen.getByText('1 claim')).toBeInTheDocument();
    expect(screen.getByText('Policy active')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Pre-auth/ }));
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith('h1', expect.objectContaining({ tab: 'preauth' })));
  });

  it('checks the identifier before searching, then opens the chosen policy behind the policy check', async () => {
    api.patient.mockResolvedValue({ uhid: 'U1', name: 'Person 1', age: '40 years', gender: 'Female', mobile: '9876543210', abhaNumber: '91703412374240' });
    api.policies.mockResolvedValue([{ memberId: 'M1', name: null, policyCode: 'P1', payerId: '1000000002@hcx', processingId: '1000000002@hcx',
      payerName: 'Test Insurer', productId: 'P1', productName: 'Test Plan', abhaNumber: null, mobileNumber: null, photo: null, raw: {} }]);
    api.open.mockResolvedValue({ success: true, id: 'c1', sent: true, message: 'Validating the policy with the payer.' });
    wrap(<NewClaimPage />, '/claims/new?patient=U1', '/claims/new');

    const box = await screen.findByDisplayValue('91703412374240');
    fireEvent.change(box, { target: { value: '123' } });
    expect(screen.getByText('Changed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Find insurance/ }));
    expect(await screen.findByText('An ABHA number has 14 digits.')).toBeInTheDocument();
    expect(api.policies).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Use the patient's value/ }));
    fireEvent.click(screen.getByRole('button', { name: /Find insurance/ }));
    expect(await screen.findByText('1 policy found. Choose the one for this treatment.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use this policy' }));
    await waitFor(() => expect(api.open).toHaveBeenCalledWith('h1', expect.objectContaining({ idType: 'AbhaNumber', idValue: '91703412374240', patient: 'U1' })));
    expect(await screen.findByText('validating page')).toBeInTheDocument();
  });

  it('asks the desk to choose the patient on a family card, then opens the case', async () => {
    api.get.mockResolvedValueOnce(caseView({ status: 'eligible', beneficiaries: [person(1), person(2), person(3)] }));
    api.chooseMember.mockResolvedValue({ success: true, message: 'Person 2 is the patient on this case.' });
    api.get.mockResolvedValueOnce(caseView({ status: 'eligible', provisional: false }));
    wrap(<ValidatingPage />, '/claims/c1/watch', '/claims/:id/watch');

    expect(await screen.findByText('Policy active: choose the patient')).toBeInTheDocument();
    const go = screen.getByRole('button', { name: 'Continue' });
    expect(go).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: /Person 2/ }));
    fireEvent.click(go);
    await waitFor(() => expect(api.chooseMember).toHaveBeenCalledWith('h1', 'c1', 'M2'));
    expect(await screen.findByText('case page')).toBeInTheDocument();
  });

  it('says plainly when the policy is not active, and offers to check again', async () => {
    api.get.mockResolvedValue(caseView({ status: 'not-eligible', disposition: 'Policy lapsed' }));
    wrap(<ValidatingPage />, '/claims/c1/watch', '/claims/:id/watch');
    expect(await screen.findByText('The insurer did not confirm this policy as active')).toBeInTheDocument();
    expect(screen.getByText('Policy lapsed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check again' })).toBeInTheDocument();
  });
});
