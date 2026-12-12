import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import en from '@/i18n/locales/en.json';

// A stand-in Mapbox token, set before the address lookup reads it.
vi.hoisted(() => { vi.stubEnv('VITE_MAPBOX_TOKEN', 'test-token'); });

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
const hospitals = vi.hoisted(() => ({ registerHospital: vi.fn(), getMyHospitals: vi.fn() }));
vi.mock('@/features/hospital/services/hospitalApi', () => ({ hospitalApi: hospitals }));
const get = vi.hoisted(() => vi.fn());
vi.mock('@/services/axiosClient', async importOriginal => ({ ...(await importOriginal<object>()), axiosInstance: { get } }));
vi.mock('@/components/map/MapLocationPicker', () => ({ MapLocationPicker: () => <div data-testid="map" /> }));
vi.mock('@/features/auth/config/onboardingFlag', () => ({ isNewOnboardingEnabled: () => true }));
vi.mock('@/features/appointment/hooks/useHospitalUser', () => ({ useHospitalUser: () => ({ refetch: vi.fn() }) }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ toast, useToast: () => ({ toast }) }));

import { Registration } from '@/features/auth/components/Registration';
import { clearRegistrationDraft, clearSignupDraft, loadSignupDraft, saveSignupDraft } from '@/features/auth/services/registrationDraft';
import { emptyQuickHospital, type QuickHospitalData } from '@/features/auth/components/HospitalQuickSetup';
import { useAuthStore } from '@/store/authStore';
import { fetchAndStoreUserPermissions } from '@/features/auth/services/authApi';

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

const onRegister = vi.fn();
const onSwitchToLogin = vi.fn();

const filledClinic: QuickHospitalData = {
  ...emptyQuickHospital(), name: 'City Care Clinic', type: 'Clinic', location: 'Station Road', city: 'Kishanganj', state: 'Bihar',
  pincode: '855107', latitude: 26.0982, longitude: 87.945,
};

/**
 * Opens registration where a reload would: on the clinic screen (3) or the password screen (5), with the number already verified.
 * There is no session and no account: the proof of the number is the signup token in the same-tab draft.
 */
const renderAt = (step: 3 | 5, hospital: QuickHospitalData) => {
  saveSignupDraft({
    step, userType: 'Doctor & Admin', mobile: MOBILE, hospital, practice: PRACTICE, fullName: 'Anita Sharma', email: '',
    verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 3600 * 1000,
  });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <Registration onRegister={onRegister} onSwitchToLogin={onSwitchToLogin} />
    </QueryClientProvider>,
  );
};

const field = (label: string) => screen.getByLabelText(label, { selector: 'input' });
const button = (name: string) => screen.getByRole('button', { name });
const type = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } });

const setGeolocation = (getCurrentPosition: Geolocation['getCurrentPosition']) =>
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });

const fillAccount = () => {
  type(field('Email'), 'anita@example.com');
  type(field('Password'), 'clinic2026');
  type(field('Confirm password'), 'clinic2026');
};

beforeEach(() => {
  vi.clearAllMocks();
  clearRegistrationDraft();
  clearSignupDraft();
  useAuthStore.getState().clearSession();
  window.history.pushState({}, '', '/login');
  api.signupPracticeOptions.mockResolvedValue({ departments: DEPARTMENTS });
  api.signupComplete.mockResolvedValue({
    success: true, message: 'ok', alreadyCreated: false, tokenInvalid: false, userId: 'u1', accessToken: 'login-token', referralCodeApplied: false,
  });
  hospitals.getMyHospitals.mockResolvedValue([]);
  // Once signed in, the new account has no hospital mapping to load yet.
  get.mockResolvedValue({ status: 204, data: undefined });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

describe('registration, new Step 2', () => {
  it('offers the agreed types, hides specialty and says what is missing', () => {
    renderAt(3, emptyQuickHospital());

    for (const name of ['Clinic', 'Hospital', 'Multispeciality Hospital', 'Super Speciality Hospital', 'Dental Clinic', 'Eye Clinic', 'Nursing Home', 'Other']) {
      expect(button(name)).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /Diagnostic/ })).toBeNull();
    expect(screen.queryByText('Specialty')).toBeNull();
    expect(button('Continue')).toBeDisabled();
    expect(screen.getByText('Add your clinic name to continue')).toBeInTheDocument();

    type(field('Hospital / clinic name'), 'City Care Clinic');
    expect(screen.getByText('Choose a type to continue')).toBeInTheDocument();
    fireEvent.click(button('Super Speciality Hospital'));
    expect(button('Super Speciality Hospital')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Tap "Use my current location" to continue')).toBeInTheDocument();
  });

  it('fills the address from one tap and keeps latitude and longitude off the screen', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      json: async () => ({
        features: [{
          id: 'address.1', text: 'Station Road', place_name: 'Station Road, Kishanganj, Bihar 855107, India',
          context: [{ id: 'postcode.1', text: '855107' }, { id: 'place.1', text: 'Kishanganj' }, { id: 'region.1', text: 'Bihar' }],
        }],
      }),
    }));
    setGeolocation(success => success({ coords: { latitude: 26.0982, longitude: 87.945 } } as GeolocationPosition));
    renderAt(3, { ...emptyQuickHospital(), name: 'City Care Clinic', type: 'Clinic' });

    fireEvent.click(button('Use my current location'));

    await waitFor(() => expect(field('City')).toHaveValue('Kishanganj'));
    expect(field('Address')).toHaveValue('Station Road, Kishanganj, Bihar 855107, India');
    expect(field('Pincode')).toHaveValue('855107');
    expect(field('State')).toHaveValue('Bihar');
    expect(field('Country')).toHaveValue('India');
    expect(screen.queryByText(/26\.0982/)).toBeNull();
    expect(screen.queryByPlaceholderText('Latitude')).toBeNull();
    await waitFor(() => expect(loadSignupDraft()?.hospital).toMatchObject({ latitude: 26.0982, longitude: 87.945 }));

    fireEvent.click(button('Continue'));
    expect(screen.getByText('Protect your account')).toBeInTheDocument();
  });

  // Mapbox lists the smallest area first. For this spot its real answer had the neighbourhood before the town.
  it.each([
    ['the town, not the neighbourhood listed before it', [['locality', 'Railway Colony'], ['place', 'Kishanganj'], ['district', 'Kishanganj']], 'Kishanganj'],
    ['the district when there is no town', [['locality', 'Some Village'], ['district', 'Purnia']], 'Purnia'],
    ['the neighbourhood when nothing larger is given', [['locality', 'Some Village']], 'Some Village'],
  ])('fills the city with %s', async (_, places, city) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      json: async () => ({
        features: [{
          id: 'address.1', text: 'Hospital Road', place_name: 'Hospital Road, 855107, India',
          context: [...places.map(([kind, text]) => ({ id: `${kind}.1`, text })), { id: 'region.1', text: 'Bihar' }],
        }],
      }),
    }));
    setGeolocation(success => success({ coords: { latitude: 26.0982, longitude: 87.945 } } as GeolocationPosition));
    renderAt(3, { ...emptyQuickHospital(), name: 'City Care Clinic', type: 'Clinic' });

    fireEvent.click(button('Use my current location'));

    await waitFor(() => expect(field('City')).toHaveValue(city));
  });

  it('opens the fields when location fails; a 6-digit pincode is needed and the pin is not (E7)', () => {
    setGeolocation((_, failure) => failure?.({} as GeolocationPositionError));
    renderAt(3, { ...emptyQuickHospital(), name: 'City Care Clinic', type: 'Clinic' });

    fireEvent.click(button('Use my current location'));
    expect(screen.getByText("Couldn't get your location. Enter the address below.")).toBeInTheDocument();

    type(field('Address'), 'Station Road');
    type(field('City'), 'Kishanganj');
    type(field('State'), 'Bihar');
    type(field('Pincode'), '8551');
    fireEvent.blur(field('Pincode'));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a 6-digit pincode');
    expect(button('Continue')).toBeDisabled();

    type(field('Pincode'), '855107');
    expect(button('Continue')).toBeEnabled();
  });
});

describe('registration, new Step 3', () => {
  it('keeps Start disabled, with a reason, until email and password are right', () => {
    renderAt(5, filledClinic);

    expect(button('Start')).toBeDisabled();
    expect(screen.getByText('Enter your email address to continue')).toBeInTheDocument();
    type(field('Email'), 'anita@');
    fireEvent.blur(field('Email'));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address');

    type(field('Email'), 'anita@example.com');
    type(field('Password'), 'short1');
    expect(screen.getByText('Choose a password that meets all 3 rules')).toBeInTheDocument();
    // Eight characters with a letter and a number are enough: no capital or symbol.
    type(field('Password'), 'clinic2026');
    expect(screen.getByText('Type the password again to confirm')).toBeInTheDocument();
    type(field('Confirm password'), 'clinic2027');
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(button('Start')).toBeDisabled();
    type(field('Confirm password'), 'clinic2026');
    expect(button('Start')).toBeEnabled();
  });

  it('creates the account and the clinic in ONE call with the signup token, then signs in', async () => {
    renderAt(5, filledClinic);
    expect(useAuthStore.getState().getToken()).toBeFalsy();
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByText('Your workspace is ready')).toBeInTheDocument();
    expect(api.signupComplete).toHaveBeenCalledTimes(1);
    expect(api.signupComplete.mock.calls[0][0]).toMatchObject({
      departmentId: 'dep-derm', specializationIds: ['sp-derm'], degree: 'MBBS, MD', consultationFee: 500,
      signupToken: 'signup-token', fullName: 'Anita Sharma', role: 'AdminDoctor', email: 'anita@example.com', password: 'clinic2026',
      hospitalName: 'City Care Clinic', hospitalType: 'Clinic', contact: MOBILE, pincode: '855107', latitude: 26.0982, longitude: 87.945,
    });
    // The earlier two-call path is not used at all.
    expect(api.setPassword).not.toHaveBeenCalled();
    expect(hospitals.registerHospital).not.toHaveBeenCalled();
    // A session exists only now.
    expect(useAuthStore.getState().getToken()).toBe('login-token');
    expect(useAuthStore.getState().getUserId()).toBe('u1');
    await waitFor(() => expect(onRegister).toHaveBeenCalledWith('AdminDoctor'), { timeout: 4000 });
    expect(loadSignupDraft()).toBeNull();
  });

  it('loads permissions before marking the user signed in, so "No access assigned" never flashes', async () => {
    let signedInWhileLoading: boolean | undefined;
    vi.mocked(fetchAndStoreUserPermissions).mockImplementationOnce(async () => {
      signedInWhileLoading = useAuthStore.getState().isAuthenticated;
    });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    await waitFor(() => expect(onRegister).toHaveBeenCalled(), { timeout: 4000 });
    expect(fetchAndStoreUserPermissions).toHaveBeenCalledWith('u1', 'login-token');
    expect(signedInWhileLoading).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('sends a standard department with several specialities, and a typed department with its own specialities', async () => {
    saveSignupDraft({
      step: 5, userType: 'Doctor & Admin', mobile: MOBILE, hospital: filledClinic, fullName: 'Anita Sharma', email: '',
      practice: { ...PRACTICE, specialities: [{ id: 'sp-derm', name: 'Dermatologist' }, { id: null, name: 'Hair transplant' }] },
      verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 3600 * 1000,
    });
    const first = render(<QueryClientProvider client={new QueryClient()}><Registration onRegister={onRegister} onSwitchToLogin={onSwitchToLogin} /></QueryClientProvider>);
    fillAccount();
    fireEvent.click(button('Start'));
    await waitFor(() => expect(api.signupComplete).toHaveBeenCalledTimes(1));
    expect(api.signupComplete.mock.calls[0][0]).toMatchObject({
      departmentId: 'dep-derm', specializationIds: ['sp-derm'], customSpecialities: ['Hair transplant'],
    });
    expect(api.signupComplete.mock.calls[0][0].departmentName).toBeUndefined();
    first.unmount();

    api.signupComplete.mockClear();
    clearSignupDraft();
    saveSignupDraft({
      step: 5, userType: 'Doctor & Admin', mobile: MOBILE, hospital: filledClinic, fullName: 'Anita Sharma', email: '',
      practice: { departmentId: '', departmentName: 'Ayurveda', specialities: [{ id: null, name: 'Panchakarma' }], departmentKept: '', degree: 'BAMS', fee: '300' },
      verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 3600 * 1000,
    });
    render(<QueryClientProvider client={new QueryClient()}><Registration onRegister={onRegister} onSwitchToLogin={onSwitchToLogin} /></QueryClientProvider>);
    fillAccount();
    fireEvent.click(button('Start'));
    await waitFor(() => expect(api.signupComplete).toHaveBeenCalledTimes(1));
    const sent = api.signupComplete.mock.calls[0][0];
    expect(sent).toMatchObject({ departmentName: 'Ayurveda', customSpecialities: ['Panchakarma'], degree: 'BAMS', consultationFee: 300 });
    expect(sent.departmentId).toBeUndefined();
    expect(sent.specializationIds).toBeUndefined();
  });

  it('shows the referral result after saving', async () => {
    api.signupComplete.mockResolvedValue({
      success: true, message: 'ok', alreadyCreated: false, tokenInvalid: false, userId: 'u1', accessToken: 'login-token',
      referralCodeApplied: false, referralCodeMessage: 'Referral code not recognized.',
    });
    renderAt(5, { ...filledClinic, referralCode: 'WRONG1' });
    fillAccount();
    fireEvent.click(button('Start'));

    await screen.findByText('Your workspace is ready');
    expect(api.signupComplete.mock.calls[0][0].referralCode).toBe('WRONG1');
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Referral Code Not Applied', variant: 'destructive' }));
  });

  it('stays on the step when the save fails, and "Try again" sends the same details again (E3)', async () => {
    api.signupComplete.mockResolvedValueOnce({ success: false, message: 'Server is busy.', alreadyCreated: false, tokenInvalid: false });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Server is busy.');
    expect(useAuthStore.getState().getToken()).toBeFalsy();
    expect(field('Email')).toHaveValue('anita@example.com');

    fireEvent.click(button('Try again'));
    expect(await screen.findByText('Your workspace is ready')).toBeInTheDocument();
    expect(api.signupComplete).toHaveBeenCalledTimes(2);
    expect(api.signupComplete.mock.calls[1][0]).toEqual(api.signupComplete.mock.calls[0][0]);
  });

  it('after a lost reply, opens the login page with the number filled in and says the account was created', async () => {
    api.signupComplete.mockResolvedValue({
      success: false, message: 'Your account was created. Please sign in.', alreadyCreated: true, tokenInvalid: false, referralCodeApplied: false,
    });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    await waitFor(() => expect(onSwitchToLogin).toHaveBeenCalledWith({ identifier: MOBILE, message: 'Your account was created. Please login.' }));
    // No hidden sign-in: nothing was stored, and the draft is gone.
    expect(useAuthStore.getState().getToken()).toBeFalsy();
    expect(onRegister).not.toHaveBeenCalled();
    expect(loadSignupDraft()).toBeNull();
  });

  it('sends the person back to verify the number when the proof has expired, keeping what was typed', async () => {
    api.signupComplete.mockResolvedValue({
      success: false, message: 'Your mobile number check has expired. Please verify your number again.', alreadyCreated: false, tokenInvalid: true,
      referralCodeApplied: false,
    });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByText('Create your account')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Your mobile number check has expired. Please verify your number again.');
    expect(screen.getByLabelText('Your full name')).toHaveValue('Anita Sharma');
    expect(screen.getByLabelText('Mobile Number')).toHaveValue(MOBILE);
    expect(screen.getByLabelText('Mobile Number')).toBeEnabled();
    expect(screen.queryByLabelText('Enter OTP')).toBeNull();
  });

  it('does not call the server when the proof has already run out, and goes back to Step 1', async () => {
    saveSignupDraft({
      step: 5, userType: 'Doctor & Admin', mobile: MOBILE, hospital: filledClinic, practice: PRACTICE, fullName: 'Anita Sharma', email: '',
      verified: true, signupToken: 'signup-token', tokenExpiresAt: Date.now() + 3600 * 1000,
    });
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <Registration onRegister={onRegister} onSwitchToLogin={onSwitchToLogin} />
      </QueryClientProvider>,
    );
    fillAccount();
    // The hour passes while the person is still typing.
    const realNow = Date.now;
    Date.now = () => realNow() + 2 * 3600 * 1000;
    try {
      fireEvent.click(button('Start'));
      expect(await screen.findByText('Create your account')).toBeInTheDocument();
    } finally {
      Date.now = realNow;
    }
    expect(api.signupComplete).not.toHaveBeenCalled();
    view.unmount();
  });

  it('shows any other refusal and keeps the entries', async () => {
    api.signupComplete.mockResolvedValue({ success: false, message: 'Email is already in use by another user.', alreadyCreated: false, tokenInvalid: false });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already in use by another user.');
    expect(field('Email')).toHaveValue('anita@example.com');
    expect(onSwitchToLogin).not.toHaveBeenCalled();
  });

  it('says the server cannot be reached and offers "Try again" when offline (SAVE-04)', async () => {
    api.signupComplete.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
    renderAt(5, filledClinic);
    fillAccount();
    onlineManager.setOnline(false);
    try {
      fireEvent.click(button('Start'));
      expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server. Check your internet connection, then try again.");
    } finally {
      onlineManager.setOnline(true);
    }
    expect(field('Email')).toHaveValue('anita@example.com');

    fireEvent.click(button('Try again'));
    expect(await screen.findByText('Your workspace is ready')).toBeInTheDocument();
    expect(api.signupComplete).toHaveBeenCalledTimes(2);
  });

  it('applies the code from an invite link, and lets it be removed (R20)', () => {
    window.history.pushState({}, '', '/login?ref=inv-4821');
    renderAt(5, { ...filledClinic, referralCode: 'INV-4821' });

    expect(screen.getByText('Invite code INV-4821 applied from your invite link')).toBeInTheDocument();
    fireEvent.click(button('Remove'));
    expect(screen.queryByText(/INV-4821/)).toBeNull();
    expect(button('Have a referral code?')).toBeInTheDocument();
  });
});
