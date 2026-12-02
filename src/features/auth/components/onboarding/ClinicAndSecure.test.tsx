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

const api = vi.hoisted(() => ({ register: vi.fn(), sendOTP: vi.fn(), verifyOTP: vi.fn(), setPassword: vi.fn() }));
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
import { clearRegistrationDraft, loadValidRegistrationDraft, saveRegistrationDraft } from '@/features/auth/services/registrationDraft';
import { emptyQuickHospital, type QuickHospitalData } from '@/features/auth/components/HospitalQuickSetup';
import { useAuthStore } from '@/store/authStore';

vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

const MOBILE = '9876543210';
const onRegister = vi.fn();

const filledClinic: QuickHospitalData = {
  ...emptyQuickHospital(), name: 'City Care Clinic', type: 'Clinic', location: 'Station Road', city: 'Kishanganj', state: 'Bihar',
  pincode: '855107', latitude: 26.0982, longitude: 87.945,
};

/** Opens registration where a reload would: on the clinic screen (3) or the password screen (5). */
const renderAt = (step: 3 | 5, hospital: QuickHospitalData) => {
  useAuthStore.getState().setToken('token');
  useAuthStore.getState().setUserId('u1');
  saveRegistrationDraft({
    step, userType: 'Doctor & Admin', mobile: MOBILE, hospital, fullName: 'Anita Sharma', email: '', accountDone: false, hospitalDone: false,
  });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <Registration onRegister={onRegister} onSwitchToLogin={vi.fn()} />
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
  useAuthStore.getState().clearSession();
  window.history.pushState({}, '', '/login');
  api.setPassword.mockResolvedValue({ success: true, message: 'ok' });
  hospitals.registerHospital.mockResolvedValue({ success: true, message: 'ok' });
  hospitals.getMyHospitals.mockResolvedValue([]);
  // No hospital on the account yet.
  get.mockResolvedValue({ status: 204, data: undefined });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

describe('registration, new Step 2', () => {
  it('offers the agreed types, hides specialty and says what is missing', () => {
    renderAt(3, emptyQuickHospital());

    for (const name of ['Clinic', 'Hospital', 'Super speciality hospital', 'Dental clinic', 'Eye clinic', 'Nursing home', 'Other']) {
      expect(button(name)).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /Diagnostic/ })).toBeNull();
    expect(screen.queryByText('Specialty')).toBeNull();
    expect(button('Continue')).toBeDisabled();
    expect(screen.getByText('Add your clinic name to continue')).toBeInTheDocument();

    type(field('Hospital / clinic name'), 'City Care Clinic');
    expect(screen.getByText('Choose a type to continue')).toBeInTheDocument();
    fireEvent.click(button('Super speciality hospital'));
    expect(button('Super speciality hospital')).toHaveAttribute('aria-pressed', 'true');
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
    await waitFor(() => expect(loadValidRegistrationDraft()?.hospital).toMatchObject({ latitude: 26.0982, longitude: 87.945 }));

    fireEvent.click(button('Continue'));
    expect(screen.getByText('Protect your account')).toBeInTheDocument();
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

  it('saves the account, then the clinic with the verified mobile, and signs in', async () => {
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByText('Your workspace is ready')).toBeInTheDocument();
    expect(api.setPassword.mock.calls[0][0]).toEqual({ userId: 'u1', fullName: 'Anita Sharma', email: 'anita@example.com', password: 'clinic2026' });
    expect(hospitals.registerHospital.mock.calls[0][0]).toMatchObject({
      name: 'City Care Clinic', type: 'Clinic', email: 'anita@example.com', contact: MOBILE, pincode: '855107', latitude: 26.0982, longitude: 87.945,
    });
    await waitFor(() => expect(onRegister).toHaveBeenCalledWith('AdminDoctor'), { timeout: 4000 });
    expect(loadValidRegistrationDraft()).toBeNull();
  });

  it('stays on the step when the clinic is not saved, and "Try again" saves only the clinic (E3)', async () => {
    hospitals.registerHospital.mockResolvedValueOnce({ success: false, message: 'Server is busy.' });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Server is busy.');
    expect(screen.getByText(/Your email and password are saved/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Password', { selector: 'input' })).toBeNull();

    fireEvent.click(button('Try again'));
    expect(await screen.findByText('Your workspace is ready')).toBeInTheDocument();
    expect(api.setPassword).toHaveBeenCalledTimes(1);
    expect(hospitals.registerHospital).toHaveBeenCalledTimes(2);
  });

  it('moves on after a lost reply, without creating a second clinic', async () => {
    api.setPassword.mockResolvedValue({ success: false, message: 'Email cannot be same as the current email.' });
    get.mockResolvedValue({ status: 200, data: { hospitalId: 'h1' } });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByText('Your workspace is ready')).toBeInTheDocument();
    expect(hospitals.registerHospital).not.toHaveBeenCalled();
  });

  it('shows any other refusal and saves nothing more', async () => {
    api.setPassword.mockResolvedValue({ success: false, message: 'Email is already in use by another user.' });
    renderAt(5, filledClinic);
    fillAccount();
    fireEvent.click(button('Start'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already in use by another user.');
    expect(hospitals.registerHospital).not.toHaveBeenCalled();
    expect(field('Email')).toHaveValue('anita@example.com');
  });

  it('says the server cannot be reached and offers "Try again" when offline (SAVE-04)', async () => {
    api.setPassword.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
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
    expect(hospitals.registerHospital).toHaveBeenCalledTimes(1);
  });

  it('applies the code from an invite link, and lets it be removed (R20)', () => {
    window.history.pushState({}, '', '/login?ref=inv-4821');
    useAuthStore.getState().setToken('token');
    useAuthStore.getState().setUserId('u1');
    renderAt(5, { ...filledClinic, referralCode: 'INV-4821' });

    expect(screen.getByText('Invite code INV-4821 applied from your invite link')).toBeInTheDocument();
    fireEvent.click(button('Remove'));
    expect(screen.queryByText(/INV-4821/)).toBeNull();
    expect(button('Have a referral code?')).toBeInTheDocument();
  });
});
