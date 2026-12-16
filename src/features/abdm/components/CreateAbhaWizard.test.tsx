import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({
  getConsentText: vi.fn(),
  recordConsent: vi.fn(),
  generateAadhaarOtp: vi.fn(),
  verifyAadhaarOtp: vi.fn(),
  generateMobileOtp: vi.fn(),
  verifyMobileOtp: vi.fn(),
  getAbhaAddressSuggestions: vi.fn(),
  requestUpdateMobileOtp: vi.fn(),
  verifyUpdateMobileOtp: vi.fn(),
  getAbhaCardBlob: vi.fn(),
  downloadBlob: vi.fn(),
}));
vi.mock('../services/abdmApi', () => ({ abdmApi: api }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('./AbhaRegisterPatient', () => ({ AbhaRegisterPatient: () => null }));

import { CreateAbhaWizard } from './CreateAbhaWizard';

// The OTP field measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

// Invented values only. The Aadhaar passes the check digit and belongs to nobody.
const AADHAAR = '234567890124';
const existing = {
  success: true, isNew: false, txnId: 'tx-enrol', mobileVerified: true,
  fullName: 'Asha Kumari', abhaNumber: '91-0000-0000-0001', abhaAddress: 'asha_1@sbx', mobile: '9000000001',
};

const consentText = {
  version: '1.4',
  text: 'Terms and conditions.',
  declarations: ['One', 'Two', 'Three', 'Four', 'Five'],
  workerConfirmation: 'I, Test Worker, confirm that I have duly informed and explained the beneficiary.',
  beneficiaryConfirmationTemplate: 'I, {name}, have been explained about the consent as stated above.',
};

const tick = (id: string) => fireEvent.click(document.getElementById(id)!);

async function agreeAs(name: string) {
  await screen.findByText('Terms and conditions.');
  tick('abha-consent');
  [0, 2, 3, 4].forEach(i => tick(`abha-decl-${i}`));
  tick('abha-worker');
  tick('abha-beneficiary');
  if (name) fireEvent.change(screen.getByLabelText("Beneficiary's name"), { target: { value: name } });
}

describe('CreateAbhaWizard', () => {
  beforeEach(() => {
    Object.values(api).forEach(f => f.mockReset());
    api.getConsentText.mockResolvedValue(consentText);
    api.recordConsent.mockResolvedValue({ success: true, consentId: 'c1' });
    api.generateAadhaarOtp.mockResolvedValue({ success: true, txnId: 'tx-otp', message: 'OTP sent to ******0001' });
    api.verifyAadhaarOtp.mockResolvedValue(existing);
  });

  it('takes the beneficiary name inside the consent statement and needs it before going on', async () => {
    render(<CreateAbhaWizard hospitalId="h1" open onOpenChange={vi.fn()} onDone={vi.fn()} />);
    await agreeAs('');

    const statement = document.getElementById('abha-beneficiary-text')!;
    expect(statement).toHaveTextContent('I, , have been explained about the consent as stated above.');
    expect(statement).toContainElement(screen.getByLabelText("Beneficiary's name"));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Beneficiary's name"), { target: { value: 'Asha Kumari' } });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.recordConsent).toHaveBeenCalled());
    expect(api.recordConsent.mock.calls[0][3]).toBe('Asha Kumari');
  });

  it('shows an existing ABHA in a popup with both choices and changes the communication mobile there', async () => {
    api.requestUpdateMobileOtp.mockResolvedValue({ success: true, txnId: 'tx-change', message: 'OTP sent to ******0002' });
    api.verifyUpdateMobileOtp.mockResolvedValue({ success: true, mobile: '9000000002' });
    api.getAbhaAddressSuggestions.mockResolvedValue({ success: true, suggestions: ['asha_2'], addressSuffix: '@sbx' });

    render(<CreateAbhaWizard hospitalId="h1" open onOpenChange={vi.fn()} onDone={vi.fn()} initialAadhaar={AADHAAR} />);
    await agreeAs('Asha Kumari');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(api.generateAadhaarOtp).toHaveBeenCalled());
    fireEvent.change(await screen.findByPlaceholderText('10-digit mobile number'), { target: { value: '9000000001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(api.verifyAadhaarOtp).not.toHaveBeenCalled());

    // The OTP field: type six digits and verify.
    const otpInput = document.querySelector('input[data-input-otp]') as HTMLInputElement;
    fireEvent.change(otpInput, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

    const popup = await screen.findByRole('dialog', { name: 'ABHA already created' });
    expect(popup).toHaveTextContent('An ABHA has already been created with this Aadhaar.');
    expect(screen.getByRole('button', { name: /Continue with the existing ABHA address asha_1@sbx/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a new ABHA address' })).toBeInTheDocument();
    expect(popup).toHaveTextContent('******0001');

    fireEvent.click(screen.getByRole('button', { name: 'Change the communication mobile' }));
    fireEvent.change(screen.getByLabelText('New communication mobile'), { target: { value: '9000000002' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send OTP' }));
    await waitFor(() => expect(api.requestUpdateMobileOtp).toHaveBeenCalledWith('h1', 'tx-enrol', '9000000002'));

    const changeOtp = (await screen.findAllByRole('textbox')).find(i => i.hasAttribute('data-input-otp')) as HTMLInputElement;
    fireEvent.change(changeOtp, { target: { value: '654321' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Verify' }).at(-1)!);
    await waitFor(() => expect(api.verifyUpdateMobileOtp).toHaveBeenCalledWith('h1', '91-0000-0000-0001', 'tx-enrol', 'tx-change', '654321'));
    await waitFor(() => expect(popup).toHaveTextContent('******0002'));

    fireEvent.click(screen.getByRole('button', { name: 'Create a new ABHA address' }));
    await waitFor(() => expect(api.getAbhaAddressSuggestions).toHaveBeenCalledWith('tx-enrol', 'h1'));
    expect(screen.queryByRole('dialog', { name: 'ABHA already created' })).not.toBeInTheDocument();
  });
});
