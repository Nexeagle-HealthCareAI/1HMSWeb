import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Fn = ReturnType<typeof vi.fn<(...a: unknown[]) => unknown>>;
const api: Record<string, Fn> = {
  list: vi.fn(), patient: vi.fn(), policies: vi.fn(), open: vi.fn(), get: vi.fn(), validate: vi.fn(), chooseMember: vi.fn(),
  discover: vi.fn(), useCover: vi.fn(), discoveries: vi.fn(), payers: vi.fn(), inNetwork: vi.fn(),
  fetchPlan: vi.fn(), searchPlan: vi.fn(), preauth: vi.fn(), addLine: vi.fn(), updateLines: vi.fn(), removeLine: vi.fn(),
  authRequirements: vi.fn(), benefitsCheck: vi.fn(),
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
import { PreauthTab } from '../components/PreauthTab';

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

  // ---------------- the Pre-authorisation tab (phase 5)

  const plan = (o: Record<string, unknown> = {}) => ({
    status: 'ready', requestedAt: '2026-12-14T08:00:00Z', fetchedAt: '2026-12-14T08:01:00Z', errorMessage: null, planIdentifier: 'PL-1',
    planTitle: 'Test Health Plan', planType: 'Group', sumInsured: 500000, policyDocuments: [], details: null, packages: 3, quotable: 3,
    hasPackageMaster: true, categories: [{ code: 'MG', display: 'General Medicine', count: 3, quotable: 3 }], forms: 0, proofOfPresence: false, ...o,
  });
  const desk = (o: Record<string, unknown> = {}) => ({
    inForce: true, readOnly: false, plan: plan(), modes: { customLines: false, authRequirements: 'manual', coverageBenefits: 'manual', checkPollSeconds: 15 },
    lines: [], total: 0, implants: [], tiers: [],
    benefits: { asked: false, status: null, checkedAt: null, outcome: null, disposition: null, errorMessage: null, items: null, stale: false },
    ruling: null, responsePollSeconds: 60, ...o,
  });

  it('asks for the package list when none is held, in plain words', async () => {
    api.preauth.mockResolvedValue(desk({ plan: null }));
    api.fetchPlan.mockResolvedValue({ success: true, message: 'Insurance plan requested from the payer.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    fireEvent.click(await screen.findByRole('button', { name: /Get the package list/ }));
    await waitFor(() => expect(api.fetchPlan).toHaveBeenCalledWith('h1', 'c1', false));
    expect(toast).toHaveBeenCalledWith({ title: 'Insurance plan requested from the payer.' });
    expect(screen.queryByText(/Treatment to quote/)).not.toBeInTheDocument();
  });

  it('quotes from the list: picks a match, shows the ward charge on its line, and adds a suggested tier through its procedure', async () => {
    api.preauth.mockResolvedValue(desk({
      lines: [{ id: 7, seq: 1, kind: 'Procedure', code: 'MG004A', display: 'Dengue fever', categoryCode: 'MG', categoryDisplay: 'General Medicine',
        unitPrice: 0, quantity: 1, amount: 0, parentCode: null, cycle: 1, custom: false, open: false,
        tiers: [{ id: 8, code: 'STRAT006c', display: 'ICU - Without Ventilator', amount: 3600 }] }],
      total: 3600,
      tiers: [{ code: 'STRAT006a', label: 'Routine Ward', rate: 1800, forCode: 'MG004A', forDisplay: 'Dengue fever', categoryCode: 'MG' }],
      ruling: { status: 'ready', requestedAt: null, settledAt: '2026-12-14T08:05:00Z', errorMessage: null, outcome: 'complete', disposition: 'In force',
        inforce: true, stale: true, items: [], now: [{ id: 1, kind: 'form', code: '100003', display: 'Approver Checklist', formUrl: 'u', stage: 'pre', forCode: 'MG004A', atPreauth: true }], later: [] },
    }));
    api.searchPlan.mockResolvedValue([{ id: 3, code: 'MG072C', display: 'Acute Haemodialysis', categoryCode: 'MG', categoryDisplay: 'General Medicine',
      kind: 'Procedure', rate: 1500, currency: 'INR', tiers: 0, highestWithTier: null, open: false }]);
    api.addLine.mockResolvedValue({ success: true, message: 'MG072C added.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');

    expect(await screen.findByText('Dengue fever')).toBeInTheDocument();
    expect(screen.getByText('ICU - Without Ventilator · STRAT006c')).toBeInTheDocument();
    expect(screen.getByText('Total ₹3,600')).toBeInTheDocument();
    expect(screen.queryByLabelText('Rate of MG004A')).not.toBeInTheDocument();
    expect(screen.getByText('The lines have changed since this answer')).toBeInTheDocument();
    expect(screen.getByText('Approver Checklist')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Package code or name'), { target: { value: 'haemo' } });
    fireEvent.click(await screen.findByText('Acute Haemodialysis'));
    await waitFor(() => expect(api.addLine).toHaveBeenCalledWith('h1', 'c1', { kind: 'Procedure', code: 'MG072C', categoryCode: 'MG' }));

    fireEvent.click(screen.getAllByRole('button', { name: /^Add$/ })[0]);
    await waitFor(() => expect(api.addLine).toHaveBeenLastCalledWith('h1', 'c1', { kind: 'Stratification', code: 'STRAT006a', parentCode: 'MG004A' }));
  });

  it('removes a line only after the desk confirms', async () => {
    api.preauth.mockResolvedValue(desk({
      modes: { customLines: true, authRequirements: 'off', coverageBenefits: 'manual', checkPollSeconds: 15 },
      lines: [{ id: 9, seq: 1, kind: 'Procedure', code: 'H1', display: 'Dressing', categoryCode: null, categoryDisplay: null,
        unitPrice: 250, quantity: 1, amount: 250, parentCode: null, cycle: 1, custom: true, open: true, tiers: [] }],
      total: 250,
    }));
    api.removeLine.mockResolvedValue({ success: true, message: 'Line removed.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByLabelText('Rate of H1')).toBeInTheDocument();
    expect(screen.queryByText(/Approval and documents needed/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(api.removeLine).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' , hidden: false }));
    await waitFor(() => expect(api.removeLine).toHaveBeenCalledWith('h1', 'c1', 9));
  });
});
