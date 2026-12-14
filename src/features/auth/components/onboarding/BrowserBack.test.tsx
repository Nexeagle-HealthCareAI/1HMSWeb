import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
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
  signupSendOtp: vi.fn(), signupVerifyOtp: vi.fn(), signupComplete: vi.fn(), signupPracticeOptions: vi.fn(),
}));
vi.mock('@/features/auth/services/authApi', () => ({ authApi: api, fetchAndStoreUserPermissions: vi.fn() }));
const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/features/auth/config/onboardingFlag', () => ({ isNewOnboardingEnabled: () => flag.on }));
vi.mock('@/features/appointment/hooks/useHospitalUser', () => ({ useHospitalUser: () => ({ refetch: vi.fn() }) }));
vi.mock('@/features/hospital/services/hospitalApi', () => ({ hospitalApi: { registerHospital: vi.fn(), getMyHospitals: vi.fn().mockResolvedValue([]) } }));
const get = vi.hoisted(() => vi.fn());
vi.mock('@/services/axiosClient', async importOriginal => ({ ...(await importOriginal<object>()), axiosInstance: { get } }));
vi.mock('@/components/map/MapLocationPicker', () => ({ MapLocationPicker: () => <div data-testid="map" /> }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ toast, useToast: () => ({ toast }) }));

import { Registration } from '@/features/auth/components/Registration';
import { clearRegistrationDraft, clearSignupDraft, loadSignupDraft, saveSignupDraft } from '@/features/auth/services/registrationDraft';
import { emptyQuickHospital, type QuickHospitalData } from '@/features/auth/components/HospitalQuickSetup';
import { useAuthStore } from '@/store/authStore';

vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

const MOBILE = '9876543210';
const DEPARTMENTS = [
  { id: 'dep-derm', name: 'Dermatology', specialities: [{ id: 'sp-derm', name: 'Dermatologist' }, { id: 'sp-cosm', name: 'Cosmetic Dermatology' }] },
  { id: 'dep-heart', name: 'Cardiology', specialities: [{ id: 'sp-heart', name: 'Cardiologist' }] },
  { id: 'dep-care', name: 'Critical Care', specialities: [{ id: 'sp-icu', name: 'Intensivist' }] },
  { id: 'dep-open', name: 'Unlisted', specialities: [] },
];
// jsdom lacks what the list uses when it opens.
Element.prototype.hasPointerCapture = () => false;
Element.prototype.releasePointerCapture = () => {};
Element.prototype.scrollIntoView = () => {};

/** Types in a box and waits for its list. */
const search = async (label: string, typed: string) => {
  await waitFor(() => expect(screen.getByLabelText(label)).toBeEnabled());
  fireEvent.change(screen.getByLabelText(label), { target: { value: typed } });
};
/** Types, then clicks a row of the list. */
const choose = async (label: string, typed: string, option: string | RegExp = typed) => {
  await search(label, typed);
  fireEvent.mouseDown(await screen.findByRole('option', { name: option }));
};
/** Types text that is kept as typed, and presses Enter. */
const addTyped = async (label: string, typed: string) => {
  await search(label, typed);
  fireEvent.keyDown(screen.getByLabelText(label), { key: 'Enter' });
};
const fillPractice = async () => {
  await choose('Department', 'derm', 'Dermatology');
  await choose('Speciality', 'dermato', 'Dermatologist');
  fireEvent.change(screen.getByLabelText('Degree'), { target: { value: 'MBBS, MD' } });
  fireEvent.change(screen.getByLabelText('Consultation fee'), { target: { value: '500' } });
};
const PRACTICE = { departmentId: 'dep-derm', departmentName: '', specialities: [{ id: 'sp-derm', name: 'Dermatologist' }], departmentKept: '', degree: 'MBBS, MD', fee: '500' };

const onSwitchToLogin = vi.fn();
const onRegister = vi.fn();

const filledClinic: QuickHospitalData = {
  ...emptyQuickHospital(), name: 'City Care Clinic', type: 'Clinic', location: 'Station Road', city: 'Kishanganj', state: 'Bihar',
  pincode: '855107', latitude: 26.0982, longitude: 87.945,
};

const renderRegistration = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Registration onRegister={onRegister} onSwitchToLogin={onSwitchToLogin} />
    </QueryClientProvider>,
  );

/** Opens registration where a reload would, with the number already verified. The history entries are added the way they are at a real reload. */
const renderAt = (step: 3 | 5, hospital: QuickHospitalData = filledClinic) => {
  saveSignupDraft({
    step, userType: 'Doctor & Admin', mobile: MOBILE, hospital, practice: PRACTICE, fullName: 'Anita Sharma', email: 'anita@example.com',
    verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 3600 * 1000,
  });
  return renderRegistration();
};

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const field = (label: string) => screen.getByLabelText(label, { selector: 'input' });
const button = (name: string) => screen.getByRole('button', { name });
const back = () => act(() => { window.history.back(); });
const forward = () => act(() => { window.history.forward(); });
const stepOfEntry = () => (window.history.state as Record<string, unknown> | null)?.nxSignupStep;

/** Name, mobile, code: ends on the clinic step with the number verified. */
const verifyNumber = async () => {
  type(screen.getByLabelText('Your full name'), 'Anita Sharma');
  type(screen.getByLabelText('Mobile Number'), MOBILE);
  await fillPractice();
  fireEvent.click(button('Continue'));
  type(await screen.findByLabelText('Enter OTP'), '123456');
  await screen.findAllByText('Set up your clinic');
};

describe('browser Back and Forward in the new sign-up', () => {
  beforeEach(() => {
    flag.on = true;
    vi.clearAllMocks();
    clearRegistrationDraft();
    clearSignupDraft();
    useAuthStore.getState().clearSession();
    // A clean entry for the login screen under the sign-up entries.
    window.history.pushState(null, '', '/login');
    api.signupSendOtp.mockResolvedValue({ success: true, isWhatsappSent: true, message: 'sent' });
    api.signupVerifyOtp.mockResolvedValue({ success: true, message: 'ok', signupToken: 'signup-token', expiresInSeconds: 3600 });
    api.signupPracticeOptions.mockResolvedValue({ departments: DEPARTMENTS });
    api.signupComplete.mockResolvedValue({
      success: true, message: 'ok', alreadyCreated: false, tokenInvalid: false, userId: 'u1', accessToken: 'login-token', referralCodeApplied: false,
    });
    get.mockResolvedValue({ status: 204, data: undefined });
  });

  it('adds one history entry per step', async () => {
    renderRegistration();
    expect(stepOfEntry()).toBe(1);
    await verifyNumber();
    expect(stepOfEntry()).toBe(3);
  });

  it('goes from the clinic step back to a verified Step 1 and keeps what was typed', async () => {
    renderRegistration();
    await verifyNumber();

    back();

    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());
    expect(screen.getByLabelText('Your full name')).toHaveValue('Anita Sharma');
    expect(screen.getByLabelText('Mobile Number')).toBeDisabled();
    expect(screen.getByRole('button', { name: /I only manage the clinic/ })).toBeEnabled();
    expect(stepOfEntry()).toBe(1);
    expect(onSwitchToLogin).not.toHaveBeenCalled();
    // Still nothing on the server.
    expect(api.signupComplete).not.toHaveBeenCalled();
  });

  it('goes forward again to the clinic step, with the clinic entries still there', async () => {
    renderAt(3);
    await screen.findByText('Set up your clinic');
    back();
    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());

    forward();

    await waitFor(() => expect(screen.getByText('Set up your clinic')).toBeInTheDocument());
    expect(field('Hospital / clinic name')).toHaveValue('City Care Clinic');
  });

  it('goes from the password step back to the clinic step: email kept, password cleared', async () => {
    renderAt(5);
    await screen.findByText('Protect your account');
    type(field('Password'), 'clinic2026');
    type(field('Confirm password'), 'clinic2026');

    back();

    await waitFor(() => expect(screen.getByText('Set up your clinic')).toBeInTheDocument());
    forward();
    await waitFor(() => expect(screen.getByText('Protect your account')).toBeInTheDocument());
    expect(field('Email')).toHaveValue('anita@example.com');
    expect(field('Password')).toHaveValue('');
    expect(field('Confirm password')).toHaveValue('');
  });

  it('opens the login screen and forgets the entries when Back is pressed on Step 1', async () => {
    renderRegistration();
    await verifyNumber();
    back();
    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());
    expect(loadSignupDraft()).not.toBeNull();

    back();

    await waitFor(() => expect(onSwitchToLogin).toHaveBeenCalledTimes(1));
    expect(loadSignupDraft()).toBeNull();
  });

  it('"Back to login" does the same and leaves no sign-up entries behind', async () => {
    renderRegistration();
    await verifyNumber();
    back();
    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());

    fireEvent.click(screen.getAllByRole('button', { name: 'Back to login' })[0]);

    expect(onSwitchToLogin).toHaveBeenCalledTimes(1);
    expect(loadSignupDraft()).toBeNull();
    // The entries this sign-up added are undone, so the browser is back on the login screen's own entry.
    await waitFor(() => expect(stepOfEntry()).toBeUndefined());
  });

  it('the on-screen Back button moves back through the history like the browser button', async () => {
    renderAt(3);
    await screen.findByText('Set up your clinic');

    fireEvent.click(screen.getAllByRole('button', { name: 'Back' })[0]);

    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());
    expect(stepOfEntry()).toBe(1);
  });

  it('ignores Back while the account is being saved, then replaces the entry after success', async () => {
    let finish: (value: unknown) => void = () => {};
    api.signupComplete.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    renderAt(5);
    await screen.findByText('Protect your account');
    type(field('Password'), 'clinic2026');
    type(field('Confirm password'), 'clinic2026');
    fireEvent.click(button('Start'));
    await waitFor(() => expect(api.signupComplete).toHaveBeenCalledTimes(1));

    back();
    await new Promise(resolve => setTimeout(resolve, 150));
    // Still on the password step, with the same entry.
    expect(screen.queryByText('Set up your clinic')).toBeNull();
    expect(stepOfEntry()).toBe(5);
    expect(onSwitchToLogin).not.toHaveBeenCalled();

    await act(async () => {
      finish({ success: true, message: 'ok', alreadyCreated: false, tokenInvalid: false, userId: 'u1', accessToken: 'login-token', referralCodeApplied: false });
    });
    expect(await screen.findByText('Your workspace is ready')).toBeInTheDocument();
    // After success the entry is no longer a step, so Back cannot return into the steps.
    expect(stepOfEntry()).toBeUndefined();
  });

  it('ignores Forward to a step that is not open: the number was unverified by changing it', async () => {
    renderAt(3);
    await screen.findByText('Set up your clinic');
    back();
    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());
    // Changing the number drops the proof, so the later steps are closed.
    fireEvent.click(button('Change'));
    expect(screen.getByLabelText('Mobile Number')).toBeEnabled();

    forward();
    await new Promise(resolve => setTimeout(resolve, 150));

    expect(screen.queryByText('Set up your clinic')).toBeNull();
    expect(screen.getByLabelText('Mobile Number')).toBeEnabled();
    expect(stepOfEntry()).toBe(1);
  });

  it('does not let the number be changed without a new code', async () => {
    renderAt(3);
    await screen.findByText('Set up your clinic');
    back();
    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());

    fireEvent.click(button('Change'));
    type(screen.getByLabelText('Mobile Number'), '9000000002');

    // The earlier proof is gone: Continue sends a code instead of moving on.
    fireEvent.click(button('Continue'));
    await screen.findByLabelText('Enter OTP');
    expect(api.signupSendOtp.mock.calls[0][0]).toEqual({ mobileNumber: '9000000002' });
    expect(screen.queryByText('Set up your clinic')).toBeNull();
    expect(loadSignupDraft()?.verified ?? false).toBe(false);
  });

  it('after "Continue" from a verified Step 1, a new clinic entry is added (no stale Forward)', async () => {
    renderAt(3);
    await screen.findByText('Set up your clinic');
    back();
    await waitFor(() => expect(screen.getByText('Your mobile number is verified.')).toBeInTheDocument());

    fireEvent.click(button('Continue'));

    await screen.findByText('Set up your clinic');
    expect(stepOfEntry()).toBe(3);
  });

  it('does not touch the browser history when the switch is off (today\'s registration)', () => {
    flag.on = false;
    const before = window.history.length;
    renderRegistration();
    expect(window.history.length).toBe(before);
    expect(stepOfEntry()).toBeUndefined();
  });
});
