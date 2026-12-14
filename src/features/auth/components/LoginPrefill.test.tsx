import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PasswordLoginForm } from './PasswordLoginForm';
import { OTPLoginForm } from './OTPLoginForm';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }), initReactI18next: { type: '3rdParty', init: () => {} } }));
vi.mock('@/components/shared', () => ({
  SharedMobileVerification: ({ mobile }: { mobile: string }) => <input aria-label="mobile" readOnly value={mobile} />,
}));

// After sign-up finds the account already created, the login page opens with the number filled in.
describe('login opened after "Your account was created"', () => {
  it('fills the password form with the number', () => {
    render(
      <PasswordLoginForm
        initialUserid="9876543210" onLogin={vi.fn()} onSwitchToOTP={vi.fn()} onForgotPassword={vi.fn()}
        isLoading={false} failedAttempts={0} isLocked={false}
      />,
    );
    expect(screen.getByDisplayValue('9876543210')).toBeInTheDocument();
  });

  it('starts empty as before when nothing is passed', () => {
    render(
      <PasswordLoginForm onLogin={vi.fn()} onSwitchToOTP={vi.fn()} onForgotPassword={vi.fn()} isLoading={false} failedAttempts={0} isLocked={false} />,
    );
    expect(screen.queryByDisplayValue('9876543210')).toBeNull();
  });

  it('fills the OTP form with the number', () => {
    render(<OTPLoginForm initialMobile="9876543210" onSendOTP={vi.fn()} onVerifyOTP={vi.fn()} onSwitchToPassword={vi.fn()} isLoading={false} isLocked={false} />);
    expect(screen.getByLabelText('mobile')).toHaveValue('9876543210');
  });
});
