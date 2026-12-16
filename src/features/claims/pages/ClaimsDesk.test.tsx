import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Fn = ReturnType<typeof vi.fn<(...a: unknown[]) => unknown>>;
const api: Record<string, Fn> = {
  list: vi.fn(), patient: vi.fn(), policies: vi.fn(), open: vi.fn(), get: vi.fn(), validate: vi.fn(), chooseMember: vi.fn(),
  discover: vi.fn(), useCover: vi.fn(), discoveries: vi.fn(), payers: vi.fn(), inNetwork: vi.fn(),
  fetchPlan: vi.fn(), searchPlan: vi.fn(), preauth: vi.fn(), addLine: vi.fn(), updateLines: vi.fn(), removeLine: vi.fn(),
  authRequirements: vi.fn(), benefitsCheck: vi.fn(), details: vi.fn(), saveDetails: vi.fn(), icd10: vi.fn(), doctors: vi.fn(),
  legForms: vi.fn(), saveForm: vi.fn(), documents: vi.fn(), attach: vi.fn(), dismiss: vi.fn(), removeDocument: vi.fn(), openDocument: vi.fn(),
  sendCard: vi.fn(), submit: vi.fn(), cancelCard: vi.fn(), cancel: vi.fn(), askStatus: vi.fn(),
  communication: vi.fn(), reply: vi.fn(), acknowledge: vi.fn(),
  payments: vi.fn(), acknowledgePayment: vi.fn(), postPayment: vi.fn(),
  claimCard: vi.fn(), linkAdmission: vi.fn(), unlinkAdmission: vi.fn(), saveDischarge: vi.fn(), submitClaim: vi.fn(),
  biometric: vi.fn(), bioInit: vi.fn(), bioCapture: vi.fn(), bioVerify: vi.fn(), bioRefresh: vi.fn(), abhaCertificate: vi.fn(),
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
import { MessagesTab } from '../components/MessagesTab';
import { ClaimTab } from '../components/ClaimTab';
import { PaymentsTab } from '../components/PaymentsTab';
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

  const sendCard = (o: Record<string, unknown> = {}) => ({
    status: null, nextKind: 'preauth', nextLabel: 'Submit to payer', refusal: null, detailsSaved: true, submittedAt: null, settledAt: null,
    errorMessage: null, preauthRef: null, outcome: null, adjudication: null, disposition: null, requestedAmount: null, approvedAmount: null,
    eligibleAmount: null, enhancementNo: null, submissionKind: null, replyText: null, queryNote: null, items: null, payerErrors: [], payerNotes: [],
    letters: null, added: [], acknowledged: false, queryMode: 'resubmit', payerName: 'Test Insurer', linesTotal: 18600, lineCount: 1, ...o,
  });
  const cancelCard = (o: Record<string, unknown> = {}) => ({
    canCancel: false, cancelRefusal: null, canAskStatus: false, statusRefusal: null, cancelReason: null, cancelReasonLabel: null, cancelNote: null,
    cancelRequestedAt: null, withdrawnNumber: null, withdrawnRef: null, automatic: false, autoCancelHours: 72, autoCancelAt: null, enquiries: [],
    reasons: { patientrequest: 'Patient requested cancellation', other: 'Other reason' }, ...o,
  });
  const bioView = (o: Record<string, unknown> = {}) => ({ required: false, stage: 'Preauth', attempts: [], preauth: null, discharge: null, refusal: null, ...o });
  const attempt = (o: Record<string, unknown> = {}) => ({ id: 5, stage: 'Preauth', method: 'fingerprint', status: 'initiated', createdAt: '2026-12-14T08:00:00Z',
    verifiedAt: null, tokenValid: false, refreshable: false, tokenExpiresAt: null, refreshExpiresAt: null, message: null, ...o });
  const withDraft = () => {
    api.sendCard.mockResolvedValue(sendCard());
    api.cancelCard.mockResolvedValue(cancelCard());
    api.biometric.mockResolvedValue(bioView());
    api.details.mockResolvedValue({ admissionDate: null, dischargeDate: null, savedAt: null, estimate: null, today: '2026-12-15', diagnoses: [], team: [] });
    api.doctors.mockResolvedValue([{ id: 'd1', name: 'Dr Test', specialty: 'General Medicine', hprId: null }]);
    api.legForms.mockResolvedValue({ forms: [], rulingAsked: false, proofRequired: false });
    api.documents.mockResolvedValue({ named: [], attached: [], codes: [{ code: 'CD', label: 'Clinical document' }], rulingAsked: false });
  };

  it('answers the insurer\'s question by sending the pre-authorisation again with the reply', async () => {
    withDraft();
    api.sendCard.mockResolvedValue(sendCard({ status: 'queried', nextKind: 'preauth_query_response', nextLabel: 'Answer the query',
      queryNote: 'Upload the X-ray', requestedAmount: 18600, preauthRef: 'PA-1' }));
    api.preauth.mockResolvedValue(desk());
    api.submit.mockResolvedValue({ success: true, message: 'Pre-authorisation submitted to the payer.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('Upload the X-ray')).toBeInTheDocument();
    expect(screen.getByText('Insurer has a question')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /Answer the query/ });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Reply to the insurer/), { target: { value: 'X-ray attached.' } });
    fireEvent.click(button);
    await waitFor(() => expect(api.submit).toHaveBeenCalledWith('h1', 'c1', 'X-ray attached.'));
  });

  it('saves the admission, diagnosis and doctor, then sends once they are saved', async () => {
    withDraft();
    api.preauth.mockResolvedValue(desk());
    api.icd10.mockResolvedValue([{ code: 'A90', name: 'Dengue fever' }]);
    api.saveDetails.mockResolvedValue({ success: true, message: 'Pre-authorisation draft saved.' });
    api.submit.mockResolvedValue({ success: true, message: 'Pre-authorisation submitted to the payer.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    fireEvent.change(await screen.findByLabelText(/Planned admission date/), { target: { value: '2026-12-16' } });
    fireEvent.change(screen.getByLabelText('Diagnosis (ICD-10)'), { target: { value: 'dengue' } });
    fireEvent.click(await screen.findByText('Dengue fever'));
    fireEvent.click(screen.getByRole('button', { name: /Save details/ }));
    await waitFor(() => expect(api.saveDetails).toHaveBeenCalledWith('h1', 'c1', expect.objectContaining({
      admissionDate: '2026-12-16', diagnoses: [{ code: 'A90', type: 'provisional' }],
    })));
    fireEvent.click(screen.getByRole('button', { name: /Submit to payer/ }));
    await waitFor(() => expect(api.submit).toHaveBeenCalledWith('h1', 'c1', undefined));
  });

  it('asks for the package list when none is held, in plain words', async () => {
    withDraft();
    api.preauth.mockResolvedValue(desk({ plan: null }));
    api.fetchPlan.mockResolvedValue({ success: true, message: 'Insurance plan requested from the payer.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    fireEvent.click(await screen.findByRole('button', { name: /Get the package list/ }));
    await waitFor(() => expect(api.fetchPlan).toHaveBeenCalledWith('h1', 'c1', false));
    expect(toast).toHaveBeenCalledWith({ title: 'Insurance plan requested from the payer.' });
    expect(screen.queryByText(/Treatment to quote/)).not.toBeInTheDocument();
  });

  it('quotes from the list: picks a match, shows the ward charge on its line, and adds a suggested tier through its procedure', async () => {
    withDraft();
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
    withDraft();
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

  it('offers the withdrawal and the status question on a sent pre-authorisation, and shows the answers', async () => {
    withDraft();
    api.sendCard.mockResolvedValue(sendCard({ status: 'submitting', nextKind: null, nextLabel: null, requestedAmount: 18600 }));
    api.cancelCard.mockResolvedValue(cancelCard({
      canCancel: true, canAskStatus: true,
      enquiries: [{ id: 1, kind: 'status', stage: 'preauth', status: 'answered', requestedAt: '2026-12-14T08:00:00Z', answeredAt: '2026-12-14T08:01:00Z',
        answer: 'preauth-pending', detail: 'Under review', errorMessage: null }],
    }));
    api.preauth.mockResolvedValue(desk());
    api.askStatus.mockResolvedValue({ success: true, message: 'Status enquiry sent to the payer.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('preauth pending')).toBeInTheDocument();
    expect(screen.getByText('Under review')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ask where it stands/ }));
    await waitFor(() => expect(api.askStatus).toHaveBeenCalledWith('h1', 'c1'));

    fireEvent.click(screen.getByRole('button', { name: /^Withdraw$/ }));
    expect(await screen.findByText('Why is it being withdrawn?', { exact: false })).toBeInTheDocument();
    const go = screen.getAllByRole('button', { name: /^Withdraw$/ }).at(-1)!;
    expect(go).toBeDisabled();
    expect(api.cancel).not.toHaveBeenCalled();
  });

  it('warns before an approval is withdrawn on its own', async () => {
    withDraft();
    api.sendCard.mockResolvedValue(sendCard({ status: 'approved', nextKind: null, nextLabel: null, approvedAmount: 15000 }));
    api.cancelCard.mockResolvedValue(cancelCard({ canCancel: true, autoCancelAt: '2026-12-17T08:00:00Z' }));
    api.preauth.mockResolvedValue(desk());
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText(/withdrawn on its own \(72 hours after the approval\)/)).toBeInTheDocument();
  });

  it('authenticates the beneficiary with a pasted PID block where the insurer requires proof of presence', async () => {
    withDraft();
    api.biometric.mockResolvedValue(bioView({ required: true }));
    api.preauth.mockResolvedValue(desk());
    api.bioInit.mockResolvedValue({ attempt: attempt(), qrUrl: null, captureStatus: null, message: 'Fingerprint: capture on the device, then verify.' });
    api.bioVerify.mockResolvedValue({ attempt: attempt({ status: 'verified' }), qrUrl: null, captureStatus: null, message: 'Beneficiary verified by fingerprint.' });
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('Required by this insurer')).toBeInTheDocument();
    expect(screen.getByText('Not verified: the consent form stands in on the send')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Authenticate the beneficiary' }));
    await waitFor(() => expect(api.bioInit).toHaveBeenCalledWith('h1', 'c1', 'Preauth', 'FINGERPRINT'));
    const box = await screen.findByLabelText(/PID block from the device/);
    const verify = screen.getByRole('button', { name: /Verify/ });
    expect(verify).toBeDisabled();
    fireEvent.change(box, { target: { value: '<PidData/>' } });
    fireEvent.click(verify);
    await waitFor(() => expect(api.bioVerify).toHaveBeenCalledWith('h1', 'c1', 5, { pid: '<PidData/>' }));
  });

  it('shows a live token without the token itself, and keeps the card away where proof is not needed', async () => {
    withDraft();
    api.biometric.mockResolvedValue(bioView({ required: true, preauth: attempt({ status: 'verified', verifiedAt: '2026-12-14T08:00:00Z', tokenValid: true, refreshable: true, tokenExpiresAt: '2026-12-14T08:30:00Z' }),
      attempts: [attempt({ status: 'verified' }), attempt({ id: 4, status: 'failed', message: 'K-547: Invalid PID' })] }));
    api.preauth.mockResolvedValue(desk());
    const { unmount } = wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('Verified, token live')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Refresh token/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Authenticate again' })).toBeInTheDocument();
    unmount();

    api.biometric.mockResolvedValue(bioView());
    wrap(<PreauthTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    await screen.findAllByText(/Pre-authorisation/);
    expect(screen.queryByText('Beneficiary verification')).not.toBeInTheDocument();
  });

  const commView = (o: Record<string, unknown> = {}) => ({
    preauth: [], claim: [], openQueries: 0, documents: [], named: [], preauthItems: [{ sequence: 1, code: 'MG064A', display: 'Dengue fever' }],
    claimItems: [], codes: { CD: 'Clinical document', RAD: 'Radiology / scan reports' }, resubmitMode: true, payerName: 'PMJAY', ...o,
  });
  const message = (o: Record<string, unknown> = {}) => ({
    id: 7, stage: 'preauth', kind: 'query', status: 'open', receivedAt: '2026-12-14T08:00:00Z', senderCode: '1518@hcx', claimRef: 'NM-26-000001',
    reasonCode: 'additionalinfo', reasonWords: 'Additional information request', questions: ['Share the pre-operative X-ray.'], remarks: null,
    replyText: null, replyDocuments: [], replyItems: [], answeredAt: null, acknowledgedAt: null, errorMessage: null, ...o,
  });

  it('says plainly when the insurer has sent nothing', async () => {
    api.communication.mockResolvedValue(commView());
    wrap(<MessagesTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText(/No messages from the insurer yet/)).toBeInTheDocument();
  });

  it('shows an open question unfolded and sends the reply with the case document ticked', async () => {
    api.communication.mockResolvedValue(commView({ openQueries: 1, preauth: [message()],
      documents: [{ id: 3, filename: 'notes.pdf', contentType: 'application/pdf', label: 'Case sheet', code: 'CD', stage: 'preauth', size: 10, uploadedAt: '2026-12-14T07:00:00Z', source: 'upload', sentAt: '2026-12-14T07:10:00Z', sentKind: 'preauth' }] }));
    api.reply.mockResolvedValue({ success: true, message: 'Reply sent to the payer.' });
    wrap(<MessagesTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('Share the pre-operative X-ray.')).toBeInTheDocument();
    expect(screen.getByText('Awaiting our reply')).toBeInTheDocument();
    expect(screen.getByText(/already with the insurer/)).toBeInTheDocument();
    const send = screen.getByRole('button', { name: /Send reply to the insurer/ });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'X-ray attached.' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(send);
    await waitFor(() => expect(api.reply).toHaveBeenCalled());
    const form = api.reply.mock.calls[0][3] as FormData;
    expect([form.get('text'), form.getAll('document_ids')]).toEqual(['X-ray attached.', ['3']]);
  });

  it('shows an acknowledged notice and a failed one with the button to send it again', async () => {
    api.communication.mockResolvedValue(commView({ preauth: [
      message({ id: 8, kind: 'notification', status: 'acknowledged', reasonWords: 'Policy change', acknowledgedAt: '2026-12-14T08:01:00Z' }),
      message({ id: 9, kind: 'notification', status: 'error', reasonWords: 'Grievance', errorMessage: 'NHCX refused it.' }),
    ] }));
    api.acknowledge.mockResolvedValue({ success: true, message: 'Acknowledgement sent to the payer.' });
    wrap(<MessagesTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText(/Policy change .*, acknowledged/)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Grievance .*, not yet acknowledged/));
    fireEvent.click(await screen.findByRole('button', { name: /Send the acknowledgement/ }));
    await waitFor(() => expect(api.acknowledge).toHaveBeenCalledWith('h1', 'c1', 9));
  });

  const claimView = (o: Record<string, unknown> = {}) => ({
    open: true, closed: null,
    admission: { linked: null, candidates: [{ admissionId: 'a1', patientId: 'p1', patientName: 'Test Member', mrn: 'UHID-1', admissionNo: 'IP-0001', admittedAt: '2026-12-14T05:00:00Z', dischargedAt: null, status: 'ADMITTED', doctor: 'Dr Test' }], blocked: null, who: 'Test Member', abha: '91-7034-1237-4240' },
    discharge: { mode: null, stage: null, date: null, surgeryDate: null, death: null }, dischargeMin: '2026-12-14', dischargeMax: '2026-12-16',
    lamaProcedure: 'LM100', collapsed: false, dischargeStep: true, status: null, statusLabel: null, nextKind: 'discharge', nextLabel: 'Submit discharge', refusal: null,
    quote: [{ kind: 'Procedure', code: 'MG064A', display: 'Dengue fever', quantity: 1, amount: 18600 }], quoteTotal: 18600, requestedAmount: null, approvedAmount: null,
    eligibleAmount: null, submittedAmount: null, outcome: null, adjudication: null, disposition: null, queryNote: null, replyText: null, errorMessage: null,
    submittedAt: null, settledAt: null, claimRef: null, sentAs: null, items: null, acknowledged: false, dischargeStatus: null, dischargeDisposition: null,
    dischargeApproved: null, openQueries: 0, ...o,
  });

  it('keeps the claim closed until the pre-authorisation is approved', async () => {
    withDraft();
    api.claimCard.mockResolvedValue(claimView({ open: false, closed: 'A claim goes in against an approved pre-authorisation, once the patient has left.' }));
    wrap(<ClaimTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText(/A claim goes in against an approved pre-authorisation/)).toBeInTheDocument();
  });

  it('links the stay, then sends the discharge first behind a confirm', async () => {
    withDraft();
    api.claimCard.mockResolvedValue(claimView());
    api.linkAdmission.mockResolvedValue({ success: true, message: 'Admission linked to the claim.' });
    api.submitClaim.mockResolvedValue({ success: true, message: 'Discharge submitted to the payer.' });
    wrap(<ClaimTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('Discharge validation first')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Link$/ }));
    await waitFor(() => expect(api.linkAdmission).toHaveBeenCalledWith('h1', 'c1', 'a1'));
    fireEvent.click(screen.getByRole('button', { name: /Submit discharge/ }));
    expect(await screen.findByText('Send the discharge to the insurer?')).toBeInTheDocument();
    expect(api.submitClaim).not.toHaveBeenCalled();
  });

  it('shows the query on a queried claim and answers it with the reply', async () => {
    withDraft();
    api.claimCard.mockResolvedValue(claimView({ status: 'queried', statusLabel: 'Query raised', nextKind: 'claim_query_response', nextLabel: 'Answer the query',
      queryNote: 'Ward stay looks long', requestedAmount: 18600, dischargeStatus: 'approved', admission: { linked: claimView().admission.candidates[0], candidates: [], blocked: null, who: 'Test Member', abha: null } }));
    api.submitClaim.mockResolvedValue({ success: true, message: 'Claim submitted to the payer.' });
    wrap(<ClaimTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('Ward stay looks long')).toBeInTheDocument();
    expect(screen.getByText('Linked admission')).toBeInTheDocument();
    expect(screen.getByText('The insurer validated the discharge. Proceed to the final claim.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Reply to the insurer's query/), { target: { value: 'Two days, as billed.' } });
    fireEvent.click(screen.getByRole('button', { name: /Answer the query/ }));
    await waitFor(() => expect(api.submitClaim).toHaveBeenCalledWith('h1', 'c1', 'Two days, as billed.'));
  });

  const paymentRow = (o: Record<string, unknown> = {}) => ({
    id: 4, title: 'Payment initiated', paymentStatus: 'cleared', initiated: false, amount: 1656, currency: 'INR', paymentDate: '2026-09-08',
    utr: 'UTR-1', claimRef: 'NM-26-000001', receivedAt: '2026-12-16T05:00:00Z', ackStatus: 'sent', acknowledgedAt: '2026-12-16T05:00:01Z', ackError: null,
    billingStatus: 'posted', billingError: null, billingPostedAt: '2026-12-16T05:00:01Z',
    lines: [{ reference: 'R/RF', type: 'RF', date: '2026-09-08', amount: 414 }, { reference: 'R/N', type: 'Payment', date: '2026-09-08', amount: 1656 }], ...o,
  });

  it('says plainly when no payment notice has come', async () => {
    api.payments.mockResolvedValue({ notices: 0, shortfall: null, paidTotal: 0, approved: null, payments: [] });
    wrap(<PaymentsTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText(/No payment notice yet/)).toBeInTheDocument();
  });

  it('shows each notice with its breakdown, and offers to acknowledge a failed one again', async () => {
    api.payments.mockResolvedValue({ notices: 2, shortfall: 430, paidTotal: 1656, approved: 2500, payments: [
      paymentRow(),
      paymentRow({ id: 5, title: 'Payment notice', paymentStatus: 'paid', initiated: true, utr: null, ackStatus: 'error', ackError: 'NHCX refused it.', billingStatus: null, lines: [] }),
    ] });
    api.acknowledgePayment.mockResolvedValue({ success: true, message: 'Payment acknowledged to the payer.' });
    wrap(<PaymentsTab hospitalId="h1" caseId="c1" onChanged={() => {}} />, '/');
    expect(await screen.findByText('Initiated, UTR awaited')).toBeInTheDocument();
    expect(screen.getByText('Posted to the bill')).toBeInTheDocument();
    expect(screen.getByText('NHCX refused it.')).toBeInTheDocument();
    expect(screen.getByText('R/RF')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Acknowledge again/ }));
    await waitFor(() => expect(api.acknowledgePayment).toHaveBeenCalledWith('h1', 'c1', 5));
  });
});
