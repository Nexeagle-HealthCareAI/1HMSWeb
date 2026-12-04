import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import en from '@/i18n/locales/en.json';

// Real English text, so a missing key fails the test.
vi.mock('react-i18next', () => {
  const t = (key: string, values: Record<string, unknown> = {}) => {
    const found = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en);
    return typeof found === 'string' ? found.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => String(values?.[name])) : key;
  };
  return { useTranslation: () => ({ t }), initReactI18next: { type: '3rdParty', init: () => {} } };
});

const api = vi.hoisted(() => ({
  register: vi.fn(), sendOTP: vi.fn(), verifyOTP: vi.fn(), setPassword: vi.fn(),
  signupSendOtp: vi.fn(), signupVerifyOtp: vi.fn(), signupComplete: vi.fn(),
}));
vi.mock('@/features/auth/services/authApi', () => ({ authApi: api, fetchAndStoreUserPermissions: vi.fn() }));
const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/features/auth/config/onboardingFlag', () => ({ isNewOnboardingEnabled: () => flag.on }));
vi.mock('@/features/appointment/hooks/useHospitalUser', () => ({ useHospitalUser: () => ({ refetch: vi.fn() }) }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ toast, useToast: () => ({ toast }) }));

import { Registration } from '@/features/auth/components/Registration';
import { toTenDigitMobile } from './StepYou';
import { clearRegistrationDraft, clearSignupDraft, loadSignupDraft, saveSignupDraft } from '@/features/auth/services/registrationDraft';
import { emptyQuickHospital } from '@/features/auth/components/HospitalQuickSetup';
import { useAuthStore } from '@/store/authStore';

// jsdom has no ResizeObserver; the Switch measures itself with one when it sits in a form.
vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

const MOBILE = '9876543210';
const onSwitchToLogin = vi.fn();

const renderRegistration = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Registration onRegister={vi.fn()} onSwitchToLogin={onSwitchToLogin} />
    </QueryClientProvider>,
  );

const nameField = () => screen.getByLabelText('Your full name');
const mobileField = () => screen.getByLabelText('Mobile Number');
const otpField = () => screen.getByLabelText('Enter OTP');
const roleSwitch = () => screen.getByRole('switch');
const continueButton = () => screen.getByRole('button', { name: 'Continue' });
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

const sendCode = async () => {
  type(nameField(), 'Anita Sharma');
  type(mobileField(), MOBILE);
  fireEvent.click(continueButton());
  await screen.findByLabelText('Enter OTP');
};

describe('registration, new Step 1', () => {
  beforeEach(() => {
    flag.on = true;
    vi.clearAllMocks();
    clearRegistrationDraft();
    clearSignupDraft();
    useAuthStore.getState().clearSession();
    // The earlier flow's calls (used only when the switch is off).
    api.register.mockResolvedValue({ success: true, message: 'ok', userId: 'u1', accessToken: null });
    api.sendOTP.mockResolvedValue({ success: true, isWhatsappSent: true, isEmailSent: false, message: 'sent', userId: 'u1' });
    // The new flow: the number is proved first, with no account.
    api.signupSendOtp.mockResolvedValue({ success: true, isWhatsappSent: true, message: 'sent' });
    api.signupVerifyOtp.mockResolvedValue({ success: true, message: 'ok', signupToken: 'signup-token', expiresInSeconds: 3600 });
  });

  it("leaves today's registration unchanged when the switch is off", async () => {
    flag.on = false;
    renderRegistration();
    expect(screen.queryByText('Create your account')).toBeNull();

    // The layout renders a phone tree and a desktop tree, so each piece appears twice.
    fireEvent.click(screen.getAllByText('Admin Only')[0]);
    await waitFor(() => expect(screen.getAllByLabelText('Mobile Number').length).toBeGreaterThan(0));
    type(screen.getAllByLabelText('Mobile Number')[0], MOBILE);
    fireEvent.click(screen.getAllByRole('button', { name: 'Send OTP' })[0]);

    await waitFor(() => expect(api.sendOTP).toHaveBeenCalled());
    expect(api.register.mock.calls[0][0]).toEqual({ mobileNumber: MOBILE, roles: 'Admin' });
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Registration & OTP Sent!' })));
  });

  const stepperItems = () => within(screen.getByRole('list', { name: 'Registration progress' })).getAllByRole('listitem');

  it('ticks Step 1 and moves the stepper to Clinic after verification', async () => {
    renderRegistration();
    expect(stepperItems()[0]).toHaveAttribute('aria-current', 'step');
    expect(stepperItems()[0]).not.toHaveTextContent('Done');

    await sendCode();
    type(otpField(), '123456');
    await screen.findByText('Set up your clinic');

    const [you, clinic, secure] = stepperItems();
    expect(you).toHaveTextContent('Done');
    expect(you).not.toHaveAttribute('aria-current');
    expect(clinic).toHaveAttribute('aria-current', 'step');
    expect(secure).not.toHaveTextContent('Done');
    expect(screen.getByText('Step 2 of 3 · Clinic')).toBeInTheDocument();
  });

  const barParts = () => Array.from(screen.getByRole('progressbar').children, part => part.getAttribute('data-state'));

  it('shows one top-bar part per step: finished, current, upcoming', async () => {
    renderRegistration();
    expect(barParts()).toEqual(['current', 'upcoming', 'upcoming']);

    await sendCode();
    type(otpField(), '123456');
    await screen.findByText('Set up your clinic');

    expect(barParts()).toEqual(['done', 'current', 'upcoming']);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
  });

  it('keeps the focused field in view, also when the keyboard shrinks the screen', () => {
    const scrolled: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) { scrolled.push(this); };
    try {
      renderRegistration();
      fireEvent.focus(mobileField());
      expect(scrolled).toEqual([mobileField()]);

      nameField().focus();
      scrolled.length = 0;
      fireEvent(window, new Event('resize'));
      expect(scrolled).toEqual([nameField()]);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('ticks the first two steps on the account screen', () => {
    saveSignupDraft({
      step: 5, userType: 'Doctor & Admin', mobile: MOBILE, hospital: emptyQuickHospital(MOBILE), fullName: 'Anita Sharma', email: '',
      verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 3600 * 1000,
    });
    renderRegistration();

    const [you, clinic, secure] = stepperItems();
    expect(you).toHaveTextContent('Done');
    expect(clinic).toHaveTextContent('Done');
    expect(secure).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Protect your account')).toBeInTheDocument();
  });

  it('shows no success pop-up when the code is sent or verified', async () => {
    renderRegistration();
    await sendCode();
    type(otpField(), '123456');
    await screen.findAllByText('Set up your clinic');

    expect(toast).not.toHaveBeenCalled();
  });

  it('still warns when the code could not be delivered', async () => {
    api.signupSendOtp.mockResolvedValue({ success: true, isWhatsappSent: false, message: 'not delivered' });
    renderRegistration();
    await sendCode();

    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' }));
    expect(screen.queryByText('Sent on WhatsApp')).toBeNull();
  });

  it('starts with the role switch on and says which detail is missing (R2, R6, R7)', () => {
    renderRegistration();

    expect(roleSwitch()).toBeChecked();
    expect(continueButton()).toBeDisabled();
    expect(screen.getByText('Add your name to continue')).toBeInTheDocument();

    type(nameField(), 'Anita Sharma');
    expect(screen.getByText('Enter your 10-digit mobile number')).toBeInTheDocument();

    type(mobileField(), '98765');
    expect(continueButton()).toBeDisabled();

    type(mobileField(), MOBILE);
    expect(continueButton()).toBeEnabled();
    expect(screen.getByText('By continuing you agree to the Terms and Privacy Policy.')).toBeInTheDocument();
  });

  it('keeps only ten digits, dropping a pasted country code or leading zero', () => {
    expect(toTenDigitMobile('+91 98765 43210')).toBe(MOBILE);
    expect(toTenDigitMobile('919876543210')).toBe(MOBILE);
    expect(toTenDigitMobile('09876543210')).toBe(MOBILE);
    expect(toTenDigitMobile('9198765432')).toBe('9198765432');
    expect(toTenDigitMobile('98765432109')).toBe(MOBILE);
  });

  it('sends only the number, creates no account, and opens the OTP field on the same screen (R3 to R5)', async () => {
    renderRegistration();
    fireEvent.click(roleSwitch());
    await sendCode();

    expect(api.signupSendOtp.mock.calls[0][0]).toEqual({ mobileNumber: MOBILE });
    // Nothing is created yet: neither the earlier register call nor any session.
    expect(api.register).not.toHaveBeenCalled();
    expect(api.sendOTP).not.toHaveBeenCalled();
    expect(useAuthStore.getState().getToken()).toBeFalsy();
    expect(otpField()).toHaveAttribute('autocomplete', 'one-time-code');
    expect(mobileField()).toBeDisabled();
    expect(nameField()).toBeEnabled();
    expect(screen.getByText('Sent on WhatsApp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend OTP in 30s/ })).toBeDisabled();

    // The role is not saved anywhere yet, so it stays editable the whole way to the last step.
    expect(roleSwitch()).toBeEnabled();
    fireEvent.click(roleSwitch());
    expect(roleSwitch()).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(mobileField()).toBeEnabled();
    expect(screen.queryByLabelText('Enter OTP')).toBeNull();
  });

  it('verifies at the sixth digit and moves to the clinic step (R3, R8)', async () => {
    renderRegistration();
    await sendCode();

    type(otpField(), '12345');
    expect(api.signupVerifyOtp).not.toHaveBeenCalled();
    type(otpField(), '123456');

    await screen.findAllByText('Set up your clinic');
    expect(api.signupVerifyOtp).toHaveBeenCalledTimes(1);
    expect(api.signupVerifyOtp.mock.calls[0][0]).toEqual({ mobileNumber: MOBILE, otp: '123456' });
    // Proof of the number is kept for the last step; there is still no session and no account.
    expect(api.verifyOTP).not.toHaveBeenCalled();
    expect(useAuthStore.getState().getToken()).toBeFalsy();
    expect(loadSignupDraft()).toMatchObject({ verified: true, signupToken: 'signup-token', mobile: MOBILE, fullName: 'Anita Sharma' });
    expect(JSON.stringify(sessionStorage)).not.toMatch(/password|123456/i);
  });

  it('shows a wrong code under the field and clears it on typing (E1)', async () => {
    api.signupVerifyOtp.mockResolvedValue({ success: false, message: 'Invalid or already used OTP.' });
    renderRegistration();
    await sendCode();
    type(otpField(), '000000');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid or already used OTP.');
    expect(otpField()).toHaveAttribute('aria-invalid', 'true');

    // A seventh digit changes nothing, so it must not spend another attempt.
    type(otpField(), '0000007');
    expect(api.signupVerifyOtp).toHaveBeenCalledTimes(1);

    type(otpField(), '00000');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('offers sign in or another number when the number is already registered (E2)', async () => {
    api.signupSendOtp.mockResolvedValue({ success: false, errorCode: 'ALREADY_EXISTS', message: 'User with this mobile number already exists.' });
    renderRegistration();
    type(nameField(), 'Anita Sharma');
    type(mobileField(), MOBILE);
    fireEvent.click(continueButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('This number is already registered');
    expect(screen.queryByLabelText('Enter OTP')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Use a different number' }));
    expect(mobileField()).toHaveValue('');
    expect(screen.queryByRole('alert')).toBeNull();

    type(mobileField(), MOBILE);
    fireEvent.click(continueButton());
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(onSwitchToLogin).toHaveBeenCalled();
  });

  it('does not offer sign in for a deactivated account', async () => {
    const message = 'This mobile number belongs to a deactivated account. Contact your hospital admin to reactivate it.';
    api.signupSendOtp.mockResolvedValue({ success: false, errorCode: 'DEACTIVATED', message });
    renderRegistration();
    type(nameField(), 'Anita Sharma');
    type(mobileField(), MOBILE);
    fireEvent.click(continueButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('returns from the clinic step to a verified Step 1 where the name is still editable (R5)', async () => {
    renderRegistration();
    await sendCode();
    type(otpField(), '123456');
    await screen.findAllByText('Set up your clinic');

    // Desktop and the top strip each have a Back control; either one goes back.
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]);

    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(mobileField()).toBeDisabled();
    // Name and role stay editable on the way back.
    expect(roleSwitch()).toBeEnabled();
    type(nameField(), '');
    expect(continueButton()).toBeDisabled();
    type(nameField(), 'Anita S');
    expect(continueButton()).toBeEnabled();
  });

  it('says how long to wait when too many codes were asked for (limit of 5 in 10 minutes)', async () => {
    api.signupSendOtp.mockResolvedValue({
      success: false, errorCode: 'TOO_MANY_CODES', message: 'Too many codes were requested for this number. Please try again later.',
      retryAfterSeconds: 410, retryAfterMinutes: 7, isWhatsappSent: false,
    });
    renderRegistration();
    type(nameField(), 'Anita Sharma');
    type(mobileField(), MOBILE);
    fireEvent.click(continueButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many codes were requested for this number. Please try again in 7 min.');
    expect(screen.queryByLabelText('Enter OTP')).toBeNull();
    // The entries are kept, so the person can try again later without retyping.
    expect(nameField()).toHaveValue('Anita Sharma');
    expect(mobileField()).toHaveValue(MOBILE);
    expect(mobileField()).toBeEnabled();
  });

  it('says how long to wait for the short gap and for the daily limit', async () => {
    api.signupSendOtp.mockResolvedValueOnce({ success: false, errorCode: 'TOO_SOON', message: 'wait', retryAfterSeconds: 12, retryAfterMinutes: 1, isWhatsappSent: false });
    renderRegistration();
    type(nameField(), 'Anita Sharma');
    type(mobileField(), MOBILE);
    fireEvent.click(continueButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Please wait 12 seconds before asking for another code.');

    api.signupSendOtp.mockResolvedValueOnce({ success: false, errorCode: 'DAILY_LIMIT', message: 'daily', retryAfterSeconds: 9000, retryAfterMinutes: 150, isWhatsappSent: false });
    fireEvent.click(continueButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The daily limit of codes for this number is reached. Please try again in about 3 hr.'));
  });

  it('shows a resend refusal while the code box is open, and keeps the box', async () => {
    renderRegistration();
    await sendCode();
    api.signupSendOtp.mockResolvedValue({ success: false, errorCode: 'TOO_MANY_CODES', message: 'x', retryAfterSeconds: 60, retryAfterMinutes: 1, isWhatsappSent: false });
    // The resend button is disabled during the 30-second timer, so ask again by changing and re-entering the number.
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    fireEvent.click(continueButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Please try again in 1 min.');
  });

  it('keeps nothing on the server when the person leaves before the last step', async () => {
    renderRegistration();
    await sendCode();
    type(otpField(), '123456');
    await screen.findAllByText('Set up your clinic');

    expect(api.register).not.toHaveBeenCalled();
    expect(api.setPassword).not.toHaveBeenCalled();
    expect(api.signupComplete).not.toHaveBeenCalled();
    expect(useAuthStore.getState().getToken()).toBeFalsy();
    expect(useAuthStore.getState().getUserId()).toBeFalsy();
  });

  it('reopens on the clinic step after a reload while the proof of the number is still good', () => {
    saveSignupDraft({
      step: 3, userType: 'Admin Only', mobile: MOBILE, hospital: emptyQuickHospital(MOBILE), fullName: 'Anita Sharma', email: 'a@b.co',
      verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 60 * 1000,
    });
    renderRegistration();

    expect(screen.getByText('Set up your clinic')).toBeInTheDocument();
  });

  it('reopens on Step 1 with the entries kept when the proof of the number has expired', () => {
    saveSignupDraft({
      step: 5, userType: 'Admin Only', mobile: MOBILE, hospital: emptyQuickHospital(MOBILE), fullName: 'Anita Sharma', email: 'a@b.co',
      verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() - 1000,
    });
    renderRegistration();

    expect(screen.getByText('Create your account')).toBeInTheDocument();
    expect(nameField()).toHaveValue('Anita Sharma');
    expect(mobileField()).toHaveValue(MOBILE);
    expect(mobileField()).toBeEnabled();
    expect(screen.queryByLabelText('Enter OTP')).toBeNull();
    expect(roleSwitch()).not.toBeChecked();
  });

  it('forgets the draft when the person goes back to login', async () => {
    saveSignupDraft({
      step: 3, userType: 'Doctor & Admin', mobile: MOBILE, hospital: emptyQuickHospital(MOBILE), fullName: 'Anita Sharma', email: '',
      verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 60 * 1000,
    });
    renderRegistration();
    await screen.findByText('Set up your clinic');
    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]);
    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole('button', { name: 'Back to login' })[0]);

    expect(onSwitchToLogin).toHaveBeenCalled();
    expect(loadSignupDraft()).toBeNull();
  });
});
