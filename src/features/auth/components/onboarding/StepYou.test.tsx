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
  signupSendOtp: vi.fn(), signupVerifyOtp: vi.fn(), signupComplete: vi.fn(), signupPracticeOptions: vi.fn(),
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

// jsdom has no ResizeObserver; the Select measures itself with one.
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

const renderRegistration = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Registration onRegister={vi.fn()} onSwitchToLogin={onSwitchToLogin} />
    </QueryClientProvider>,
  );

const nameField = () => screen.getByLabelText('Your full name');
const mobileField = () => screen.getByLabelText('Mobile Number');
const otpField = () => screen.getByLabelText('Enter OTP');
const doctorRole = () => screen.getByRole('button', { name: /Admin \+ Doctor/ });
const adminRole = () => screen.getByRole('button', { name: /I only manage the clinic/ });
const continueButton = () => screen.getByRole('button', { name: 'Continue' });
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

/** Everything "Admin + Doctor" asks for before a code can be sent. */
const fillDetails = async () => {
  type(nameField(), 'Anita Sharma');
  type(mobileField(), MOBILE);
  await fillPractice();
};

const sendCode = async () => {
  await fillDetails();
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
    api.signupPracticeOptions.mockResolvedValue({ departments: DEPARTMENTS });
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

  it('starts as Admin + Doctor and names each missing detail in turn', async () => {
    renderRegistration();

    expect(doctorRole()).toHaveAttribute('aria-pressed', 'true');
    expect(continueButton()).toBeDisabled();
    expect(screen.getByText('Add your name to continue')).toBeInTheDocument();

    type(nameField(), 'Anita Sharma');
    expect(screen.getByText('Enter your 10-digit mobile number')).toBeInTheDocument();
    type(mobileField(), '98765');
    expect(continueButton()).toBeDisabled();
    type(mobileField(), MOBILE);

    expect(screen.getByText('Choose your department to continue')).toBeInTheDocument();
    expect(screen.getByLabelText('Speciality')).toBeDisabled();
    await choose('Department', 'derm', 'Dermatology');
    expect(screen.getByText('Choose your speciality to continue')).toBeInTheDocument();
    await choose('Speciality', 'dermato', 'Dermatologist');
    expect(screen.getByText('Add your degree to continue')).toBeInTheDocument();
    type(screen.getByLabelText('Degree'), 'MBBS');
    expect(screen.getByText('Add your consultation fee to continue')).toBeInTheDocument();
    type(screen.getByLabelText('Consultation fee'), '0');
    expect(continueButton()).toBeDisabled();
    type(screen.getByLabelText('Consultation fee'), '5a00000');
    expect(screen.getByLabelText('Consultation fee')).toHaveValue('50000');

    expect(continueButton()).toBeEnabled();
    expect(screen.getByText(`We will send an OTP to +91 ${MOBILE}`)).toBeInTheDocument();
    expect(screen.getByText('By continuing you agree to the Terms and Privacy Policy.')).toBeInTheDocument();
  });

  it('hides the practice fields for Admin, changes the name hint and keeps what was typed', async () => {
    renderRegistration();
    await fillDetails();
    expect(nameField()).toHaveAttribute('placeholder', 'e.g. Dr. Anita Sharma');

    fireEvent.click(adminRole());
    expect(screen.queryByLabelText('Department')).toBeNull();
    expect(nameField()).toHaveAttribute('placeholder', 'e.g. Rahul Verma');
    expect(screen.getByText('Shown to your team inside 1HMS')).toBeInTheDocument();
    expect(continueButton()).toBeEnabled();

    fireEvent.click(doctorRole());
    expect(screen.getByLabelText('Degree')).toHaveValue('MBBS, MD');
    expect(screen.getByLabelText('Consultation fee')).toHaveValue('500');
    expect(screen.getByLabelText('Department')).toHaveValue('Dermatology');
  });

  it('clears the specialities when the department changes', async () => {
    renderRegistration();
    await fillDetails();
    expect(screen.getByText('Dermatologist')).toBeInTheDocument();

    await choose('Department', 'cardio', 'Cardiology');

    expect(screen.queryByText('Dermatologist')).toBeNull();
    expect(screen.getByLabelText('Speciality')).toHaveAttribute('placeholder', 'Type or pick a speciality');
    expect(screen.getByLabelText('Department')).toHaveValue('Cardiology');
    expect(continueButton()).toBeDisabled();
  });

  it('finds a department as you type: "car" shows Cardiology and Critical Care, not Dermatology', async () => {
    renderRegistration();
    await search('Department', 'car');

    expect(await screen.findByRole('option', { name: 'Cardiology' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Critical Care' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Dermatology' })).toBeNull();
    // Names that start with the text come first.
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Cardiology');
    // One box only: no second search field and no "Add" row.
    expect(screen.queryByPlaceholderText(/^Search /)).toBeNull();
    expect(screen.queryByRole('option', { name: /^Add / })).toBeNull();
  });

  it('keeps a department that is not in the list as typed, for the clinic only, with its own specialities', async () => {
    renderRegistration();
    type(nameField(), 'Anita Sharma');
    type(mobileField(), MOBILE);
    await search('Department', 'Ayurveda');

    expect(screen.getByLabelText('Department')).toHaveValue('Ayurveda');
    // Typing says what Enter will do; Enter accepts it and moves on to the specialities.
    expect(screen.getByText('Press Enter to add "Ayurveda" as your clinic\'s own department.')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText('Department'), { key: 'Enter' });
    expect(screen.getByText('"Ayurveda" will be added as your clinic\'s own department.')).toBeInTheDocument();
    expect(screen.queryByText(/Press Enter to add "Ayurveda"/)).toBeNull();
    await waitFor(() => expect(screen.getByLabelText('Speciality')).toHaveFocus());

    // It has no list of its own, so the specialities are typed. Enter adds one.
    await search('Speciality', 'Panchakarma');
    expect(screen.getByText('Press Enter to add "Panchakarma" as your own speciality.')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByLabelText('Speciality'), { key: 'Enter' });
    await addTyped('Speciality', 'Kerala  massage');
    const chips = screen.getByRole('list', { name: 'Chosen specialities' });
    expect(chips).toHaveTextContent('Panchakarma');
    expect(chips).toHaveTextContent('Kerala massage');
    expect(chips).toHaveTextContent('your own');
    expect(screen.getByLabelText('Speciality')).toHaveValue('');

    // Typing on in the department box keeps what was added under it.
    await search('Department', 'Ayurveda clinic');
    expect(screen.getByRole('list', { name: 'Chosen specialities' })).toHaveTextContent('Panchakarma');

    fireEvent.change(screen.getByLabelText('Degree'), { target: { value: 'BAMS' } });
    fireEvent.change(screen.getByLabelText('Consultation fee'), { target: { value: '300' } });
    expect(continueButton()).toBeEnabled();
  });

  it('keeps several specialities as removable chips and does not offer a chosen one again', async () => {
    renderRegistration();
    await fillDetails();
    await choose('Speciality', 'cosm', 'Cosmetic Dermatology');

    const chips = screen.getByRole('list', { name: 'Chosen specialities' });
    expect(chips).toHaveTextContent('Dermatologist');
    expect(chips).toHaveTextContent('Cosmetic Dermatology');
    expect(chips).not.toHaveTextContent('your own');
    await search('Speciality', 'derm');
    expect(screen.queryByRole('option', { name: 'Dermatologist' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Dermatologist' }));
    expect(screen.getByRole('list', { name: 'Chosen specialities' })).not.toHaveTextContent('Dermatologist');
    expect(continueButton()).toBeEnabled();
  });

  it('uses the standard entry when the typed text is the same name, ignoring capitals', async () => {
    renderRegistration();
    await search('Department', 'DERMATOLOGY');
    expect(screen.getByLabelText('Department')).toHaveValue('Dermatology');
    expect(screen.queryByText(/clinic's own department/)).toBeNull();

    await addTyped('Speciality', 'dermatologist');
    const chips = screen.getByRole('list', { name: 'Chosen specialities' });
    expect(chips).toHaveTextContent('Dermatologist');
    expect(chips).not.toHaveTextContent('your own');
  });

  it('offers "Did you mean Cardiology?" for a spelling slip, but keeps a different name as the clinic\'s own', async () => {
    renderRegistration();
    await fillDetails();
    await search('Department', 'Cardiolgy');
    // A yes / no question, and the person cannot continue until it is answered.
    expect(screen.getByText('Did you mean "Cardiology"?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yes, use it' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No, keep "Cardiolgy"' })).toBeInTheDocument();
    expect(screen.queryByText(/will be added as your clinic/)).toBeNull();
    expect(continueButton()).toBeDisabled();
    expect(screen.getByText('Choose your department to continue')).toBeInTheDocument();

    // Yes: the listed department is used.
    fireEvent.click(screen.getByRole('button', { name: 'Yes, use it' }));
    expect(screen.getByLabelText('Department')).toHaveValue('Cardiology');
    expect(screen.queryByText(/Did you mean/)).toBeNull();

    // No: a real department that is just close to a listed one is kept as the clinic's own, and the question is not asked again.
    await search('Department', 'Cardiolgy');
    fireEvent.click(screen.getByRole('button', { name: 'No, keep "Cardiolgy"' }));
    expect(screen.getByText('"Cardiolgy" will be added as your clinic\'s own department.')).toBeInTheDocument();
    expect(screen.queryByText(/Did you mean/)).toBeNull();
    await addTyped('Speciality', 'Heart care');
    expect(continueButton()).toBeEnabled();
    // Editing the text asks again.
    await search('Department', 'Cardiolgyy');
    expect(screen.getByText('Did you mean "Cardiology"?')).toBeInTheDocument();

    await search('Department', 'Ayurveda');
    expect(screen.queryByRole('button', { name: /Did you mean/ })).toBeNull();
    expect(screen.getByText(`Press Enter to add "Ayurveda" as your clinic's own department.`)).toBeInTheDocument();
  });

  it('offers the listed speciality for a spelling slip, and adds a different name as the doctor\'s own', async () => {
    renderRegistration();
    await choose('Department', 'derm', 'Dermatology');
    await search('Speciality', 'Cosmetic Dermatolgy');
    // Enter does not add the misspelling: the question is answered first.
    fireEvent.keyDown(screen.getByLabelText('Speciality'), { key: 'Enter' });
    expect(screen.queryByRole('list', { name: 'Chosen specialities' })).toBeNull();
    expect(screen.getByText('Did you mean "Cosmetic Dermatology"?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, use it' }));
    expect(screen.getByRole('list', { name: 'Chosen specialities' })).toHaveTextContent('Cosmetic Dermatology');
    expect(screen.getByRole('list', { name: 'Chosen specialities' })).not.toHaveTextContent('your own');

    // "No" keeps a close name as the doctor's own.
    await search('Speciality', 'Dermatologst');
    fireEvent.click(screen.getByRole('button', { name: 'No, keep "Dermatologst"' }));
    expect(screen.getByRole('list', { name: 'Chosen specialities' })).toHaveTextContent('Dermatologst');
    await addTyped('Speciality', 'Hair transplant');
    expect(screen.queryByText(/Did you mean/)).toBeNull();
    expect(screen.getByRole('list', { name: 'Chosen specialities' })).toHaveTextContent('Hair transplant');
    expect(screen.getByRole('list', { name: 'Chosen specialities' })).toHaveTextContent('your own');
  });

  it('empties the specialities when the department is cleared, and picks again with the keyboard', async () => {
    renderRegistration();
    await fillDetails();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByLabelText('Department')).toHaveValue('');
    expect(screen.queryByText('Dermatologist')).toBeNull();

    const box = screen.getByLabelText('Department');
    await search('Department', 'derm');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(box).toHaveValue('Dermatology');
  });

  it('offers to try again when the department list cannot be loaded, without blocking Admin', async () => {
    api.signupPracticeOptions.mockRejectedValue(new Error('down'));
    renderRegistration();
    type(nameField(), 'Anita Sharma');
    type(mobileField(), MOBILE);

    expect(await screen.findByText("Couldn't load the department list.", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(continueButton()).toBeDisabled();
    api.signupPracticeOptions.mockResolvedValue({ departments: DEPARTMENTS });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByLabelText('Department')).toBeEnabled());

    fireEvent.click(adminRole());
    expect(continueButton()).toBeEnabled();
  });

  it('keeps only ten digits, dropping a pasted country code or leading zero', () => {
    expect(toTenDigitMobile('+91 98765 43210')).toBe(MOBILE);
    expect(toTenDigitMobile('919876543210')).toBe(MOBILE);
    expect(toTenDigitMobile('09876543210')).toBe(MOBILE);
    expect(toTenDigitMobile('9198765432')).toBe('9198765432');
    expect(toTenDigitMobile('98765432109')).toBe(MOBILE);
  });

  it('sends only the number, creates no account, and opens the OTP view in the same card', async () => {
    renderRegistration();
    await sendCode();

    expect(api.signupSendOtp.mock.calls[0][0]).toEqual({ mobileNumber: MOBILE });
    // Nothing is created yet: neither the earlier register call nor any session.
    expect(api.register).not.toHaveBeenCalled();
    expect(api.sendOTP).not.toHaveBeenCalled();
    expect(useAuthStore.getState().getToken()).toBeFalsy();
    expect(screen.getByText('Verify your mobile')).toBeInTheDocument();
    expect(screen.getByText('Signing up as')).toBeInTheDocument();
    expect(screen.getByText('Admin + Doctor')).toBeInTheDocument();
    expect(otpField()).toHaveAttribute('autocomplete', 'one-time-code');
    expect(screen.getByRole('button', { name: 'Verify and continue' })).toBeDisabled();
    expect(screen.getByText('Sent on WhatsApp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resend OTP in 30s/ })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Change number' }));
    expect(mobileField()).toBeEnabled();
    expect(mobileField()).toHaveFocus();
    expect(nameField()).toHaveValue('Anita Sharma');
    expect(screen.queryByLabelText('Enter OTP')).toBeNull();
  });

  it('edits details without using up another code', async () => {
    renderRegistration();
    await sendCode();

    fireEvent.click(screen.getByRole('button', { name: 'Edit details' }));
    expect(nameField()).toHaveValue('Anita Sharma');
    expect(mobileField()).toBeDisabled();
    // The role is not saved anywhere yet, so it stays editable.
    fireEvent.click(adminRole());
    fireEvent.click(continueButton());

    expect(otpField()).toBeInTheDocument();
    expect(screen.getByText('Admin')).toBeInTheDocument();
    expect(api.signupSendOtp).toHaveBeenCalledTimes(1);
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
    expect(loadSignupDraft()).toMatchObject({ verified: true, signupToken: 'signup-token', mobile: MOBILE, fullName: 'Anita Sharma', practice: PRACTICE });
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
    await fillDetails();
    fireEvent.click(continueButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('This number is already registered');
    expect(screen.queryByLabelText('Enter OTP')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Use a different number' }));
    expect(mobileField()).toHaveValue('');
    expect(screen.queryByRole('alert')).toBeNull();

    type(mobileField(), MOBILE);
    fireEvent.click(continueButton());
    fireEvent.click(await screen.findByRole('button', { name: 'Login' }));
    expect(onSwitchToLogin).toHaveBeenCalled();
  });

  it('does not offer sign in for a deactivated account', async () => {
    const message = 'This mobile number belongs to a deactivated account. Contact your hospital admin to reactivate it.';
    api.signupSendOtp.mockResolvedValue({ success: false, errorCode: 'DEACTIVATED', message });
    renderRegistration();
    await fillDetails();
    fireEvent.click(continueButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('button', { name: 'Login' })).toBeNull();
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
    // Name, role and practice stay editable on the way back.
    expect(adminRole()).toBeEnabled();
    expect(screen.getByLabelText('Degree')).toHaveValue('MBBS, MD');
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
    await fillDetails();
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
    await fillDetails();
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
    fireEvent.click(screen.getByRole('button', { name: 'Change number' }));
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
    expect(adminRole()).toHaveAttribute('aria-pressed', 'true');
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
